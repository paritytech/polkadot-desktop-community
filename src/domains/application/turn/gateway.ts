// Every call goes through the main process's `proxyFetch`: the identity backend's CORS preflight does not allow the
// `Auth-*` headers, so a renderer `fetch` cannot reach `/auth/token`, and there is no fallback to one.

import * as v from 'valibot';

import { type TurnCredentials, challengeResponseSchema, tokenResponseSchema, turnCredentialsSchema } from './schemas';
import { type ClientProof } from './types';

async function postJson(route: string, url: string, headers: [string, string][], body: string | null): Promise<unknown> {
  if (typeof window === 'undefined' || !window.App?.proxyFetch) {
    throw new Error('[turn] proxyFetch is unavailable');
  }

  const response = await window.App.proxyFetch({
    url,
    method: 'POST',
    headers,
    body: body === null ? null : new TextEncoder().encode(body),
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`[turn] ${route} returned ${response.status}`);
  }

  return JSON.parse(new TextDecoder().decode(response.body));
}

async function requestChallenge(backendUrl: string): Promise<string> {
  const json = await postJson('auth/challenges', `${backendUrl}/api/v1/auth/challenges`, [], null);

  return v.parse(challengeResponseSchema, json).challenge;
}

async function requestToken(backendUrl: string, proof: ClientProof, body: string): Promise<string> {
  // The backend verifies the client proof over these exact body bytes, so `body` is sent unchanged.
  const json = await postJson(
    'auth/token',
    `${backendUrl}/api/v1/auth/token`,
    [
      ['Content-Type', 'application/json'],
      ['Auth-ClientId', proof.clientId],
      ['Auth-Challenge', proof.challenge],
      ['Auth-ClientProof', proof.clientProof],
    ],
    body,
  );

  return v.parse(tokenResponseSchema, json).token;
}

async function issueTurnCredentials(backendUrl: string, token: string): Promise<TurnCredentials> {
  const json = await postJson(
    'turn/issue',
    `${backendUrl}/api/v1/turn/issue`,
    [
      ['Content-Type', 'application/json'],
      ['Authorization', `Bearer ${token}`],
    ],
    '{}',
  );

  return v.parse(turnCredentialsSchema, json);
}

export const turnGateway = {
  requestChallenge,
  requestToken,
  issueTurnCredentials,
};
