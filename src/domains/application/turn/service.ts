import { sha256 } from '@noble/hashes/sha2.js';
import { signSlotAccountSecret } from '@novasamatech/statement-store';
import { base64pad } from 'multiformats/bases/base64';
import { mergeUint8 } from 'polkadot-api/utils';

import { type TurnServer } from '@/shared/peer-channel';

import { type TurnCredentials } from './schemas';
import { type ClientProof } from './types';

function clientProofMessage(challenge: string, publicKey: Uint8Array, body: string): Uint8Array {
  return sha256(mergeUint8([base64pad.baseDecode(challenge), publicKey, sha256(new TextEncoder().encode(body))]));
}

// `ensureSubstrateSlotSr25519Ready()` must have resolved first: the signer runs in WASM.
function signChallenge(statementKey: Uint8Array, publicKey: Uint8Array, challenge: string, body: string): ClientProof {
  return {
    clientId: base64pad.baseEncode(publicKey),
    challenge,
    clientProof: base64pad.baseEncode(signSlotAccountSecret(statementKey, clientProofMessage(challenge, publicKey, body))),
  };
}

// Half the lifetime, so a call always starts with at least half the credential's lifetime left.
function reuseWindowMs(credentials: TurnCredentials): number {
  return credentials.ttl * 500;
}

function toTurnServer(credentials: TurnCredentials): TurnServer {
  return { urls: credentials.servers, username: credentials.username, credential: credentials.password };
}

export const turnService = {
  clientProofMessage,
  signChallenge,
  reuseWindowMs,
  toTurnServer,
};
