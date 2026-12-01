// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useOnboardingSteps } from './useOnboardingSteps';

const render = (startsWithIntro: boolean) => {
  const onIntroCompleted = vi.fn();
  const hook = renderHook(() => useOnboardingSteps({ startsWithIntro, onIntroCompleted }));

  return { ...hook, onIntroCompleted };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useOnboardingSteps', () => {
  it('starts at welcome on a first visit', () => {
    const { result } = render(true);

    expect(result.current.step).toBe('welcome');
    expect(result.current.index).toBe(0);
    expect(result.current.canBack).toBe(false);
    expect(result.current.canContinue).toBe(true);
  });

  it('starts at sign-in when returning', () => {
    const { result, onIntroCompleted } = render(false);

    expect(result.current.step).toBe('signIn');
    expect(result.current.canBack).toBe(false);
    expect(result.current.canContinue).toBe(false);
    expect(onIntroCompleted).not.toHaveBeenCalled();
  });

  it('moves after the leave', () => {
    const { result } = render(true);

    act(() => result.current.next());
    expect(result.current.leaving).toBe(true);
    expect(result.current.step).toBe('welcome');

    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('modalities');
    expect(result.current.leaving).toBe(false);
  });

  it('ignores a second click while leaving', () => {
    const { result } = render(true);

    act(() => result.current.next());
    act(() => result.current.next());

    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('modalities');

    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('modalities');
  });

  it('clears the pending step on unmount', () => {
    const { result, unmount } = render(true);

    act(() => result.current.next());
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('goes back', () => {
    const { result } = render(true);

    act(() => result.current.next());
    act(() => vi.advanceTimersByTime(200));
    act(() => result.current.back());
    act(() => vi.advanceTimersByTime(200));

    expect(result.current.step).toBe('welcome');
  });

  it('records the intro on reaching sign-in, once', () => {
    const { result, onIntroCompleted } = render(true);

    for (let i = 0; i < 5; i++) {
      act(() => result.current.next());
      act(() => vi.advanceTimersByTime(200));
    }

    expect(result.current.step).toBe('signIn');
    expect(result.current.canBack).toBe(true);
    expect(result.current.canContinue).toBe(false);
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);

    act(() => result.current.back());
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('appearance');

    act(() => result.current.next());
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('signIn');
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);
  });
});
