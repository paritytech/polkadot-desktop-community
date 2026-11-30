// @vitest-environment happy-dom

import { render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { TranslationProvider } from '@/shared/translation';

import { SettingsList } from './SettingsList';

function renderSettingsList(children: ReactNode) {
  return render(children, { wrapper: TranslationProvider });
}

describe('SettingsList', () => {
  it('sticks the header as the first child of the scroller', () => {
    const { container } = renderSettingsList(
      <SettingsList title="Title">
        <p>Row</p>
      </SettingsList>,
    );

    const header = container.querySelector('[data-slot="surface-header"]');

    expect(header).toHaveClass('sticky');
    expect(header?.closest('.overflow-y-auto')?.firstElementChild).toBe(header);
    expect(header?.closest('.overflow-y-auto')).toHaveClass('scroll-below-header-12');
    expect((header as HTMLElement).style.getPropertyValue('--surface-header-width')).toBe('37.5rem');
  });

  it('offsets the content by the taller bar when the header has a description', () => {
    const { container } = renderSettingsList(
      <SettingsList title="Title" description="Description">
        <p>Row</p>
      </SettingsList>,
    );

    const scroller = container.querySelector('[data-slot="surface-header"]')?.closest('.overflow-y-auto');

    expect(scroller).toHaveClass('scroll-below-header-16');
    expect(scroller).not.toHaveClass('scroll-below-header-12');
  });
});
