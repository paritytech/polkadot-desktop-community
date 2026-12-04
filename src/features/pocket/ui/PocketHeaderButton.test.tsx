// @vitest-environment happy-dom

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';

import { PocketHeaderButton } from './PocketHeaderButton';

describe('PocketHeaderButton', () => {
  it('opens the Pocket popover', async () => {
    render(
      <TranslationProvider locale="en">
        <PocketHeaderButton />
      </TranslationProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pocket' }));

    expect(await screen.findByTestId(TEST_IDS.pocketPopover)).toBeInTheDocument();
    expect(await screen.findByText('Your Pocket is empty')).toBeInTheDocument();
  });
});
