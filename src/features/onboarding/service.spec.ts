import { type AuthState } from '@parity/truapi-host';
import { describe, expect, it } from 'vitest';

import { onboardingService } from './service';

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
