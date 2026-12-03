// @vitest-environment happy-dom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ConfirmationProvider, useConfirmation } from './Confirmation';

type Confirm = ReturnType<typeof useConfirmation>;
type ConfirmHandle = { current: Nullable<Confirm> };

const Caller = ({ handle }: { handle: ConfirmHandle }) => {
  const confirm = useConfirmation();

  useEffect(() => {
    handle.current = confirm;
  }, [confirm, handle]);

  return null;
};

const Counter = ({ label }: { label: string }) => {
  const [count, setCount] = useState(0);

  return <button onClick={() => setCount(value => value + 1)}>{`${label}: ${count}`}</button>;
};

const Harness = ({ handle, withCaller }: { handle: ConfirmHandle; withCaller: boolean }) => (
  <ConfirmationProvider>{withCaller ? <Caller handle={handle} /> : null}</ConfirmationProvider>
);

function setup() {
  const handle: ConfirmHandle = { current: null };
  const view = render(<Harness handle={handle} withCaller />);

  function open(id: string, renderContent: (controls: { resolve: VoidFunction }) => ReactNode): Promise<void> {
    const confirm = handle.current;
    if (!confirm) throw new Error('useConfirmation is not mounted');

    const result: { promise?: Promise<void> } = {};
    act(() => {
      result.promise = confirm(id, renderContent);
    });
    if (!result.promise) throw new Error('confirm did not return a promise');
    // Marks a rejection as handled, so a case that never settles the call leaves no unhandled rejection.
    result.promise.catch(() => undefined);

    return result.promise;
  }

  return { handle, view, open };
}

function content(text: string) {
  return (): ReactNode => <p>{text}</p>;
}

describe('ConfirmationProvider', () => {
  it('renders the confirmation and removes it once resolved', async () => {
    const { open } = setup();

    const promise = open('x', ({ resolve }) => <button onClick={() => resolve()}>first</button>);
    fireEvent.click(await screen.findByText('first'));

    await act(async () => {
      await expect(promise).resolves.toBeUndefined();
    });
    expect(screen.queryByText('first')).not.toBeInTheDocument();
  });

  it('keeps the confirmation that replaced another under the same id', async () => {
    const { open } = setup();

    const first = open('x', content('first'));
    open('x', content('second'));

    await act(async () => {
      await expect(first).rejects.toThrow('Confirmation "x" was replaced');
    });

    expect(screen.queryByText('first')).not.toBeInTheDocument();
    expect(screen.getAllByText('second')).toHaveLength(1);
  });

  it('keeps the replacing confirmation when the replaced one resolves late', async () => {
    const { open } = setup();

    let resolveFirst: Nullable<VoidFunction> = null;
    const first = open('x', ({ resolve }) => {
      resolveFirst = () => resolve();
      return <p>first</p>;
    });
    await screen.findByText('first');
    open('x', content('second'));

    await act(async () => {
      await expect(first).rejects.toThrow('Confirmation "x" was replaced');
    });
    act(() => resolveFirst?.());

    expect(screen.getByText('second')).toBeInTheDocument();
  });

  it('mounts the replacing confirmation as a fresh instance', async () => {
    const { open } = setup();

    const first = open('x', () => <Counter label="first" />);
    fireEvent.click(await screen.findByText('first: 0'));
    expect(screen.getByText('first: 1')).toBeInTheDocument();

    open('x', () => <Counter label="second" />);
    expect(screen.getByText('second: 0')).toBeInTheDocument();

    await act(async () => {
      await expect(first).rejects.toThrow('Confirmation "x" was replaced');
    });
    expect(screen.getByText('second: 0')).toBeInTheDocument();
  });

  it('disposes the replacing confirmation when its caller unmounts', async () => {
    const { handle, view, open } = setup();

    const first = open('x', content('first'));
    const second = open('x', content('second'));
    await act(async () => {
      await expect(first).rejects.toThrow('Confirmation "x" was replaced');
    });

    view.rerender(<Harness handle={handle} withCaller={false} />);

    await act(async () => {
      await expect(second).rejects.toThrow('Confirmation "x" was disposed');
    });
    expect(screen.queryByText('second')).not.toBeInTheDocument();
  });
});
