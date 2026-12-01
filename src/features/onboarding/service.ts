import { type AuthState } from '@parity/truapi-host';

import { type OnboardingConnectionState, type PairingCardState } from './types';

function pairingCardState(connectionState: OnboardingConnectionState, authState: Nullable<AuthState>): PairingCardState {
  if (connectionState !== 'pairing') return { kind: 'connection', state: connectionState };

  switch (authState?.tag) {
    case 'Pairing':
      return { kind: 'qr', deeplink: authState.value.deeplink };
    case 'Authenticating':
      return { kind: 'authenticating' };
    case 'LoginFailed':
      return {
        kind: 'error',
        error: authState.value.kind === 'NoFreeAllowanceSlots' ? 'noFreeSlots' : 'generic',
        reason: authState.value.reason,
      };
    default:
      return { kind: 'loading' };
  }
}

// `Disconnected` is not gated: pairing starts on the sign-in step, so a signed-out user sees the intro or sign-in.
// The core emits `Authenticating` only after a wallet accepted, so without a QR on this screen it means a restore.
function isBootReconnecting(
  connectionState: OnboardingConnectionState,
  authState: Nullable<AuthState>,
  sawPairing: boolean,
): boolean {
  return connectionState === 'pairing' && !sawPairing && (!authState || authState.tag === 'Authenticating');
}

function isNetworkLocked(card: PairingCardState): boolean {
  return card.kind === 'loading' || card.kind === 'authenticating';
}

export const onboardingService = { pairingCardState, isBootReconnecting, isNetworkLocked };
