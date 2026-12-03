// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';

import { useWidgetAddedToast } from './useWidgetAddedToast';

const wrapper = ({ children }: PropsWithChildren) => <TranslationProvider locale="en">{children}</TranslationProvider>;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useWidgetAddedToast', () => {
  it('offers View, which calls onViewDashboard', () => {
    const success = vi.spyOn(toast, 'success').mockImplementation(() => undefined);
    const onViewDashboard = vi.fn();
    const { result } = renderHook(() => useWidgetAddedToast(onViewDashboard), { wrapper });

    result.current('Added');

    expect(success).toHaveBeenCalledTimes(1);
    const content = success.mock.calls[0]?.[0];
    expect(content?.title).toBe('Added');
    expect(content?.action?.label).toBeTruthy();
    expect(onViewDashboard).not.toHaveBeenCalled();

    content?.action?.onClick();

    expect(onViewDashboard).toHaveBeenCalledTimes(1);
  });
});
