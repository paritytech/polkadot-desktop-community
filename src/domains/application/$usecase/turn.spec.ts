import { ensureSubstrateSlotSr25519Ready } from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { toHex } from 'polkadot-api/utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { deviceIdentityService } from '@/domains/device';
import { type Environment } from '../environment/types';
import { turnCredentialsResource } from '../turn/resource';
import { type TurnCredentials } from '../turn/schemas';

import { environmentUseCase } from './environment';
import { turnUseCase } from './turn';

beforeAll(ensureSubstrateSlotSr25519Ready);

afterEach(() => {
  vi.restoreAllMocks();
});

const CREDENTIALS: TurnCredentials = {
  servers: ['turn:turn.example:3478?transport=udp'],
  username: '1765100000:0xabc',
  password: 'opaque-password',
  ttl: 1800,
};

describe('turnUseCase.readTurnCredentials', () => {
  it("reads the credentials for the active backend and this device's public key", async () => {
    const statementKey = substrateSlotSecretFromSeedBytes(new Uint8Array(32).fill(3));
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the use case reads only backendUrl
    vi.spyOn(environmentUseCase, 'getActive').mockResolvedValue({ backendUrl: 'https://backend.example' } as Environment);
    let seen: { backendUrl: string; statementKey: Uint8Array; publicKey: Uint8Array } | undefined;
    turnCredentialsResource.instead(params => {
      seen = params;

      return CREDENTIALS;
    });

    await expect(turnUseCase.readTurnCredentials(statementKey)).resolves.toEqual(CREDENTIALS);

    expect(seen?.backendUrl).toBe('https://backend.example');
    expect(toHex(seen?.publicKey ?? new Uint8Array())).toBe(
      toHex(deviceIdentityService.deriveStatementAccountPublicKey(statementKey)),
    );
    expect(seen?.statementKey).toBe(statementKey);
  });
});
