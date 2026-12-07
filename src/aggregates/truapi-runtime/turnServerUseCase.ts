import { type TurnServer } from '@/shared/peer-channel';
import { turnService, turnUseCase } from '@/domains/application';

import { truapiRuntime } from './state/runtime';
import { truapiRuntimeUseCase } from './truapiRuntimeUseCase';

/**
 * The TURN server the backend issues for this device's session, for WebRTC.
 *
 * `null` means STUN only: no connected session, no device keys yet, or a failed
 * backend read, which is logged. Never throws.
 */
async function readTurnServer(): Promise<TurnServer | null> {
  if (truapiRuntime.get().authState?.tag !== 'Connected') return null;

  try {
    const keys = await truapiRuntimeUseCase.getDeviceKeys();
    if (!keys) return null;

    return turnService.toTurnServer(await turnUseCase.readTurnCredentials(keys.statementKey));
  } catch (error) {
    console.warn('[turn] TURN credentials unavailable, using STUN only', error);

    return null;
  }
}

export const turnServerUseCase = {
  readTurnServer,
};
