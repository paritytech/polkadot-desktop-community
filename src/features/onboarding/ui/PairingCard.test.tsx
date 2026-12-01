// @vitest-environment happy-dom

import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type PairingCardState } from '../types';

import { PairingCard } from './PairingCard';

const renderCard = (card: PairingCardState) =>
  render(
    <TranslationProvider>
      <PairingCard card={card} onRetry={vi.fn()} />
    </TranslationProvider>,
  );

describe('PairingCard', () => {
  it('renders the QR inside the container', async () => {
    const { getByTestId, findByRole } = renderCard({ kind: 'qr', deeplink: 'polkadotapp://pair?handshake=0x00' });

    const image = await findByRole('img');
    expect(getByTestId(TEST_IDS.onboardingQrContainer).contains(image)).toBe(true);
  });

  it('renders the container while loading', () => {
    const { getByTestId } = renderCard({ kind: 'loading' });

    expect(getByTestId(TEST_IDS.onboardingQrContainer)).toBeTruthy();
  });

  it('renders the completing-pairing marker while authenticating', () => {
    const { getByTestId } = renderCard({ kind: 'authenticating' });

    expect(getByTestId(TEST_IDS.onboardingCompletingPairing)).toBeTruthy();
  });

  it.each(['noFreeSlots', 'generic'] as const)('renders the %s error with its kind', error => {
    const { getByTestId } = renderCard({ kind: 'error', error, reason: 'boom' });

    expect(getByTestId(TEST_IDS.onboardingPairingError).getAttribute('data-error-kind')).toBe(error);
  });

  it('renders the connection panel', () => {
    const { getByTestId } = renderCard({ kind: 'connection', state: 'offline' });

    expect(getByTestId(TEST_IDS.onboardingConnectionPanel)).toBeTruthy();
  });
});
