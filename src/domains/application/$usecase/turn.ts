import { ensureSubstrateSlotSr25519Ready } from '@novasamatech/statement-store';
import { firstValueFrom } from 'rxjs';

import { deviceIdentityService } from '@/domains/device';
import { turnCredentialsResource } from '../turn/resource';
import { type TurnCredentials } from '../turn/schemas';

import { environmentUseCase } from './environment';

// `statementKey` is the device's canonical schnorrkel secret (`DeviceIdentity.statementAccountSeed`). A failed read
// (backend unreachable, rejected proof, timeout) propagates to the caller, which decides how a call opens without TURN.
async function readTurnCredentials(statementKey: Uint8Array): Promise<TurnCredentials> {
  await ensureSubstrateSlotSr25519Ready();
  const publicKey = deviceIdentityService.deriveStatementAccountPublicKey(statementKey);
  const { backendUrl } = await environmentUseCase.getActive();

  return firstValueFrom(turnCredentialsResource.read$({ backendUrl, statementKey, publicKey }));
}

export const turnUseCase = { readTurnCredentials };
