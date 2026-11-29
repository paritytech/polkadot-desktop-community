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
  it('sticks the header at the top of the scrolling column', () => {
    const { container } = renderSettingsList(
      <SettingsList title="Title">
        <p>Row</p>
      </SettingsList>,
    );

    const header = container.querySelector('[data-slot="surface-header"]');

    expect(header).toHaveClass('sticky');
    expect(header?.parentElement?.firstElementChild).toBe(header);
    expect(header?.closest('.overflow-y-auto')).toHaveClass('scroll-pt-12');

    const column = header?.parentElement;
    const scroller = header?.closest('.overflow-y-auto');
    let node = column?.parentElement;
    while (node && node !== scroller) {
      expect(node.childElementCount).toBe(1);
      node = node.parentElement;
    }
    expect(node).toBe(scroller);
  });

  it('pads the scroll by the taller bar when the header has a description', () => {
    const { container } = renderSettingsList(
      <SettingsList title="Title" description="Description">
        <p>Row</p>
      </SettingsList>,
    );

    const scroller = container.querySelector('[data-slot="surface-header"]')?.closest('.overflow-y-auto');

    expect(scroller).toHaveClass('scroll-pt-16');
    expect(scroller).not.toHaveClass('scroll-pt-12');
  });
});
