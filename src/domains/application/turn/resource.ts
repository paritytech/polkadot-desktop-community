import { ensureSubstrateSlotSr25519Ready } from '@novasamatech/statement-store';
import { toHex } from 'polkadot-api/utils';

import { createQueryResource } from '@/shared/resource';

import { turnGateway } from './gateway';
import { type TurnCredentials } from './schemas';
import { turnService } from './service';

type Params = { backendUrl: string; statementKey: Uint8Array; publicKey: Uint8Array };

// The body the client proof signs and `/auth/token` receives: they MUST be the same bytes.
const TOKEN_REQUEST_BODY = '{}';

function turnCredentialsKey({ backendUrl, publicKey }: Pick<Params, 'backendUrl' | 'publicKey'>): string {
  return `${backendUrl}|${toHex(publicKey)}`;
}

// `statementKey` stays out of the key: the public key is derived from it, and each login rotates both, so the public
// key already names the entry (docs/code/project-structure.md § Where each artifact sits, a subsumed parameter).
// The backend token is used once for `/turn/issue` and not kept; the next read starts from a new challenge.
// The 5 s timeout ends the request for this key; how long a call waits is bounded by `turnServerUseCase`'s own limit.
export const turnCredentialsResource = createQueryResource<Params>({ key: turnCredentialsKey })
  .request<TurnCredentials>(async ({ backendUrl, statementKey, publicKey }) => {
    await ensureSubstrateSlotSr25519Ready();
    const challenge = await turnGateway.requestChallenge(backendUrl);
    const proof = turnService.signChallenge(statementKey, publicKey, challenge, TOKEN_REQUEST_BODY);
    const token = await turnGateway.requestToken(backendUrl, proof, TOKEN_REQUEST_BODY);

    return turnGateway.issueTurnCredentials(backendUrl, token);
  })
  .mock(() => ({ servers: ['turn:turn.mock:3478'], username: 'mock', password: 'mock', ttl: 1800 }))
  .timeout(5_000)
  .cache<Record<string, TurnCredentials>>({
    initial: {},
    staleAfter: turnService.reuseWindowMs,
    map: (_cache, credentials, params) => ({ [turnCredentialsKey(params)]: credentials }),
  })
  .build();
