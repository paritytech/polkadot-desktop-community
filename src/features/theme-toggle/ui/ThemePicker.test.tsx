// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { themeResource } from '@/domains/application';

import { ThemePicker } from './ThemePicker';

const renderPicker = () =>
  render(
    <TranslationProvider>
      <ThemePicker />
    </TranslationProvider>,
  );

describe('ThemePicker', () => {
  it('shows the check on the selected palette only', async () => {
    themeResource.instead(() => of({ preference: 'dark', variant: 'dark', name: 'lisbon' }));
    renderPicker();

    const selected = await screen.findByRole('radio', { checked: true });
    expect(selected.querySelector('svg')).not.toBeNull();
    for (const radio of screen.getAllByRole('radio', { checked: false })) {
      expect(radio.querySelector('svg')).toBeNull();
    }
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
  });
});
