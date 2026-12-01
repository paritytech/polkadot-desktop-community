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
  });

  it('starts at sign-in when returning', () => {
    const { result, onIntroCompleted } = render(false);

    expect(result.current.step).toBe('signIn');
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

  it('records the intro on reaching sign-in, once', () => {
    const { result, onIntroCompleted } = render(true);

    for (let i = 0; i < 5; i++) {
      act(() => result.current.next());
      act(() => vi.advanceTimersByTime(200));
    }

    expect(result.current.step).toBe('signIn');
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);
  });

  it('skips straight to sign-in', () => {
    const { result, onIntroCompleted } = render(true);

    act(() => result.current.skip());
    act(() => vi.advanceTimersByTime(200));

    expect(result.current.step).toBe('signIn');
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);
  });

  it('skips from a middle step', () => {
    const { result, onIntroCompleted } = render(true);

    act(() => result.current.next());
    act(() => vi.advanceTimersByTime(200));
    act(() => result.current.next());
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.step).toBe('chat');

    act(() => result.current.skip());
    act(() => vi.advanceTimersByTime(200));

    expect(result.current.step).toBe('signIn');
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);
  });

  it('ignores a skip while leaving', () => {
    const { result } = render(true);

    act(() => result.current.next());
    act(() => result.current.skip());
    act(() => vi.advanceTimersByTime(200));

    expect(result.current.step).toBe('modalities');
  });

  it('does nothing on sign-in', () => {
    const { result } = render(false);

    act(() => result.current.skip());
    expect(result.current.leaving).toBe(false);

    act(() => result.current.next());
    expect(result.current.leaving).toBe(false);
  });
});
