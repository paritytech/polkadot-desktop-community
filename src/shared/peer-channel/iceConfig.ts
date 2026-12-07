/**
 * RTCConfiguration builder. Google public STUN is always present. The TURN server, which enables traversal of
 * symmetric NATs, comes from the caller with its credential already issued.
 */

const DEFAULT_STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
  'stun:stun3.l.google.com:19302',
  'stun:stun4.l.google.com:19302',
];

/** A TURN server with the credential its issuer handed out, used as one `RTCIceServer`. */
export type TurnServer = { urls: string[]; username: string; credential: string };

export type IceConfigParams = { turnServer?: TurnServer };

export function buildIceConfig(params: IceConfigParams): RTCConfiguration {
  const iceServers: RTCIceServer[] = [{ urls: DEFAULT_STUN_URLS }];
  if (params.turnServer) {
    iceServers.push(params.turnServer);
  }
  return { iceServers };
}
