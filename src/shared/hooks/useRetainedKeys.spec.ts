// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';

import { useRetainedKeys } from './useRetainedKeys';

type Props = { keys: string[]; scope: string };

function renderRetainedKeys(keys: string[]) {
  return renderHook(({ keys, scope }: Props) => useRetainedKeys(keys, scope), { initialProps: { keys, scope: 'one' } });
}

describe('useRetainedKeys', () => {
  it('returns the keys it is given', () => {
    const { result } = renderRetainedKeys(['a', 'b']);

    expect(result.current).toEqual(['a', 'b']);
  });

  it('keeps a key the input drops', () => {
    const { result, rerender } = renderRetainedKeys(['a', 'b']);

    rerender({ keys: ['b'], scope: 'one' });

    expect(result.current).toEqual(['a', 'b']);
  });

  it('de-duplicates keys on the first render and after a scope change', () => {
    const { result, rerender } = renderRetainedKeys(['a', 'a', 'b']);

    expect(result.current).toEqual(['a', 'b']);

    rerender({ keys: ['c', 'c'], scope: 'two' });

    expect(result.current).toEqual(['c']);
  });

  it('appends a new key in the order first seen', () => {
    const { result, rerender } = renderRetainedKeys(['a', 'b']);

    rerender({ keys: ['c', 'a'], scope: 'one' });

    expect(result.current).toEqual(['a', 'b', 'c']);
  });

  it('keeps its identity while nothing is added', () => {
    const { result, rerender } = renderRetainedKeys(['a']);
    const first = result.current;

    rerender({ keys: ['a'], scope: 'one' });

    expect(result.current).toBe(first);
  });

  it('starts afresh when the scope changes', () => {
    const { result, rerender } = renderRetainedKeys(['a', 'b']);

    rerender({ keys: ['x'], scope: 'two' });

    expect(result.current).toEqual(['x']);
  });

  it('holds under StrictMode', () => {
    const { result, rerender } = renderHook(({ keys, scope }: Props) => useRetainedKeys(keys, scope), {
      initialProps: { keys: ['a'], scope: 'one' },
      wrapper: StrictMode,
    });

    rerender({ keys: ['b'], scope: 'one' });

    expect(result.current).toEqual(['a', 'b']);
  });
});
