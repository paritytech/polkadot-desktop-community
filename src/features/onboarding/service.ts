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

export const onboardingService = { pairingCardState };
