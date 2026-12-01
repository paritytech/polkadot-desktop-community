// @vitest-environment happy-dom

import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useRxState } from './hooks';
import { createState } from './state';

describe('useRxState', () => {
  it('returns the whole state without a selector', async () => {
    const state = createState(1);
    const { result } = renderHook(() => useRxState(state));

    act(() => {
      state.set(2);
    });

    await waitFor(() => expect(result.current[0]).toBe(2));
  });

  it('re-renders only when the selected entry changes', () => {
    const state = createState<Record<string, number>>({ a: 1, b: 1 });
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useRxState(state, value => value['a']);
    });
    const initialRenders = renders;

    act(() => {
      state.set(prev => ({ ...prev, b: 2 }));
    });
    expect(renders).toBe(initialRenders);
    expect(result.current[0]).toBe(1);

    act(() => {
      state.set(prev => ({ ...prev, a: 2 }));
    });
    expect(result.current[0]).toBe(2);
    expect(renders).toBe(initialRenders + 1);
  });

  it("never renders the previous key's entry after the key changes", () => {
    const state = createState<Record<string, number>>({ a: 1, b: 2, c: 3 });
    const rendered: [string, number | undefined][] = [];
    const { rerender } = renderHook(
      ({ key }: { key: string }) => {
        const [selected] = useRxState(state, value => value[key]);
        rendered.push([key, selected]);
        return selected;
      },
      { initialProps: { key: 'a' } },
    );

    act(() => {
      state.set(prev => ({ ...prev, a: 10 }));
    });
    rerender({ key: 'c' });

    const forC = rendered.filter(([key]) => key === 'c');
    expect(forC.length).toBeGreaterThan(0);
    for (const [, selected] of forC) {
      expect(selected).toBe(3);
    }
  });

  it("returns the state's set", () => {
    const state = createState(1);
    const { result } = renderHook(() => useRxState(state));

    expect(result.current[1]).toBe(state.set);
  });
});
