// @vitest-environment happy-dom

import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useElementSize } from './useElementSize';

const observe = vi.fn();
const disconnect = vi.fn();

let resizeCallback: VoidFunction | undefined;

const Probe = () => {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  return <div ref={ref} data-width={width} data-height={height} />;
};

describe('useElementSize', () => {
  beforeEach(() => {
    observe.mockClear();
    disconnect.mockClear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: VoidFunction) {
          resizeCallback = callback;
        }
        observe = observe;
        unobserve = vi.fn();
        disconnect = disconnect;
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to zero height before layout', () => {
    const { container } = render(<Probe />);

    const probe = container.firstElementChild;
    expect(probe?.getAttribute('data-height')).toBe('0');
  });

  it('observes the element and disconnects on unmount', () => {
    const { unmount } = render(<Probe />);

    expect(observe).toHaveBeenCalledTimes(1);

    unmount();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  describe('with a laid-out element', () => {
    const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
    const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');

    const setClientSize = (width: number, height: number) => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
    };

    afterEach(() => {
      for (const [key, original] of [
        ['clientWidth', originalWidth],
        ['clientHeight', originalHeight],
      ] as const) {
        if (original) Object.defineProperty(HTMLElement.prototype, key, original);
        else Reflect.deleteProperty(HTMLElement.prototype, key);
      }
    });

    it('reports the measured width and height', () => {
      setClientSize(640, 200);
      const { container } = render(<Probe />);
      const probe = container.firstElementChild;

      expect(probe?.getAttribute('data-width')).toBe('640');
      expect(probe?.getAttribute('data-height')).toBe('200');

      setClientSize(320, 200);
      act(() => resizeCallback?.());

      expect(probe?.getAttribute('data-width')).toBe('320');
    });
  });
});
