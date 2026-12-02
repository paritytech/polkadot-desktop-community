// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SettingsSection } from './SettingsSection';

describe('SettingsSection', () => {
  it('shows the meta at the end of the label row', () => {
    render(
      <SettingsSection title="Apps" meta="3 apps">
        x
      </SettingsSection>,
    );

    expect(screen.getByRole('heading', { name: 'Apps' })).toBeInTheDocument();
    expect(screen.getByText('3 apps')).toBeInTheDocument();
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('gives a list well no padding and clips its rows', () => {
    render(
      <SettingsSection layout="list" title="Apps">
        <span>row</span>
      </SettingsSection>,
    );

    const well = screen.getByText('row').parentElement;
    expect(well).toHaveClass('overflow-hidden');
    expect(well).not.toHaveClass('p-1');
    expect(well).not.toHaveClass('p-3');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('pads a plain well', () => {
    render(
      <SettingsSection layout="plain" title="Apps">
        <span>row</span>
      </SettingsSection>,
    );

    expect(screen.getByText('row').parentElement).toHaveClass('p-3');
  });
});
