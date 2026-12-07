import {
  deriveSlotAccountPublicKey,
  ensureSubstrateSlotSr25519Ready,
  verifySlotAccountSignature,
} from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { base64pad } from 'multiformats/bases/base64';
import { toHex } from 'polkadot-api/utils';
import { beforeAll, describe, expect, it } from 'vitest';

import { type TurnCredentials } from './schemas';
import { turnService } from './service';

beforeAll(ensureSubstrateSlotSr25519Ready);

const CHALLENGE = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8='; // bytes 0..31
const PUBLIC_KEY = new Uint8Array(32).fill(0x11);
const CREDENTIALS: TurnCredentials = {
  servers: ['stun:turn.example:3478', 'turn:turn.example:3478?transport=udp', 'turns:turn.example:5349'],
  username: '1765100000:0xabc',
  password: 'opaque-password',
  ttl: 1800,
};

describe('clientProofMessage', () => {
  it('hashes the challenge bytes, the public key and the body hash', () => {
    expect(toHex(turnService.clientProofMessage(CHALLENGE, PUBLIC_KEY, '{}'))).toBe(
      '0xad79637ec348bbea5d72bb2b82387093eea887a4656e753ccbc8c7aae0a78cff',
    );
  });
});

describe('signChallenge', () => {
  it('signs the proof message with the device statement key', () => {
    const statementKey = substrateSlotSecretFromSeedBytes(new Uint8Array(32).fill(7));
    const publicKey = deriveSlotAccountPublicKey(statementKey);

    const proof = turnService.signChallenge(statementKey, publicKey, CHALLENGE, '{}');
    const signature = base64pad.baseDecode(proof.clientProof);

    expect(proof.challenge).toBe(CHALLENGE);
    expect(proof.clientId).toBe(base64pad.baseEncode(publicKey));
    expect(verifySlotAccountSignature(turnService.clientProofMessage(CHALLENGE, publicKey, '{}'), signature, publicKey)).toBe(
      true,
    );
  });
});

describe('reuseWindowMs', () => {
  it('is half the credential lifetime in milliseconds', () => {
    expect(turnService.reuseWindowMs(CREDENTIALS)).toBe(900_000);
  });
});

describe('toTurnServer', () => {
  it("maps the backend's fields to an ICE server", () => {
    expect(turnService.toTurnServer(CREDENTIALS)).toEqual({
      urls: CREDENTIALS.servers,
      username: '1765100000:0xabc',
      credential: 'opaque-password',
    });
  });
});
