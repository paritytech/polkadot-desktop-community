import { type AuthState } from '@parity/truapi-host';
import { describe, expect, it } from 'vitest';

import { onboardingService } from './service';
import { type OnboardingConnectionState, type PairingCardState } from './types';

const pairing: AuthState = { tag: 'Pairing', value: { deeplink: 'polkadotapp://pair' } };
const authenticating: AuthState = { tag: 'Authenticating', value: undefined };
const disconnected: AuthState = { tag: 'Disconnected', value: undefined };
const connected: AuthState = { tag: 'Connected', value: { publicKey: `0x${'00'.repeat(32)}` } };
const noSlots: AuthState = { tag: 'LoginFailed', value: { kind: 'NoFreeAllowanceSlots', reason: 'r' } };
const other: AuthState = { tag: 'LoginFailed', value: { kind: 'Other', reason: 'boom' } };

describe('onboardingService.pairingCardState', () => {
  it('shows the qr while pairing', () => {
    expect(onboardingService.pairingCardState('pairing', pairing)).toEqual({
      kind: 'qr',
      deeplink: 'polkadotapp://pair',
    });
  });

  it('shows authenticating', () => {
    expect(onboardingService.pairingCardState('pairing', authenticating)).toEqual({ kind: 'authenticating' });
  });

  it('maps NoFreeAllowanceSlots to noFreeSlots', () => {
    expect(onboardingService.pairingCardState('pairing', noSlots)).toEqual({
      kind: 'error',
      error: 'noFreeSlots',
      reason: 'r',
    });
  });

  it('maps any other failure to generic', () => {
    expect(onboardingService.pairingCardState('pairing', other)).toEqual({
      kind: 'error',
      error: 'generic',
      reason: 'boom',
    });
  });

  it.each([disconnected, null, connected])('is loading for %j', authState => {
    expect(onboardingService.pairingCardState('pairing', authState)).toEqual({ kind: 'loading' });
  });

  it('a connection state wins over the auth state', () => {
    expect(onboardingService.pairingCardState('offline', pairing)).toEqual({ kind: 'connection', state: 'offline' });
    expect(onboardingService.pairingCardState('accountSetup', noSlots)).toEqual({
      kind: 'connection',
      state: 'accountSetup',
    });
  });
});

describe('onboardingService.isBootReconnecting', () => {
  it.each<[OnboardingConnectionState, Nullable<AuthState>, boolean, boolean]>([
    ['pairing', null, false, true],
    ['pairing', authenticating, false, true],
    ['pairing', null, true, false],
    ['pairing', authenticating, true, false],
    ['pairing', disconnected, false, false],
    ['pairing', pairing, false, false],
    ['pairing', connected, false, false],
    ['pairing', other, false, false],
    ['offline', null, false, false],
    ['reaching', authenticating, false, false],
    ['restored', null, false, false],
    ['accountSetup', authenticating, false, false],
  ])('%s, %j, sawPairing %s → %s', (connectionState, authState, sawPairing, expected) => {
    expect(onboardingService.isBootReconnecting(connectionState, authState, sawPairing)).toBe(expected);
  });
});

describe('onboardingService.isNetworkLocked', () => {
  it.each<[PairingCardState, boolean]>([
    [{ kind: 'loading' }, true],
    [{ kind: 'authenticating' }, true],
    [{ kind: 'qr', deeplink: 'polkadotapp://pair' }, false],
    [{ kind: 'error', error: 'generic', reason: 'boom' }, false],
    [{ kind: 'error', error: 'noFreeSlots', reason: 'r' }, false],
    [{ kind: 'connection', state: 'offline' }, false],
    [{ kind: 'connection', state: 'accountSetup' }, false],
  ])('%j → %s', (card, expected) => {
    expect(onboardingService.isNetworkLocked(card)).toBe(expected);
  });
});
