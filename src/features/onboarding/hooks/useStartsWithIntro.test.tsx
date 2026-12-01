// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useStartsWithIntro } from './useStartsWithIntro';

const render = (introCompleted: Nullable<boolean>) =>
  renderHook(({ completed }: { completed: Nullable<boolean> }) => useStartsWithIntro(completed), {
    initialProps: { completed: introCompleted },
  });

describe('useStartsWithIntro', () => {
  it('waits for the stored flag', () => {
    const { result } = render(null);

    expect(result.current).toBeNull();
  });

  it('starts with the intro when it was never completed', () => {
    const { result, rerender } = render(null);

    rerender({ completed: false });

    expect(result.current).toBe(true);
  });

  it('keeps the flow once fixed', () => {
    const { result, rerender } = render(false);

    expect(result.current).toBe(true);

    rerender({ completed: true });
    expect(result.current).toBe(true);

    rerender({ completed: null });
    expect(result.current).toBe(true);
  });

  it('starts at sign-in when completed', () => {
    const { result } = render(true);

    expect(result.current).toBe(false);
  });
});
