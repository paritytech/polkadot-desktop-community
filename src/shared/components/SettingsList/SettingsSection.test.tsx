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
});
