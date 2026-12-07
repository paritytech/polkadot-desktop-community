import { describe, expect, it } from 'vitest';

import { buildIceConfig } from './iceConfig';

const TURN = {
  urls: ['turn:turn.example:3478?transport=udp', 'turns:turn.example:5349'],
  username: 'u',
  credential: 'p',
};

function turnServerOf(config: RTCConfiguration): RTCIceServer | undefined {
  return config.iceServers?.find(s => (Array.isArray(s.urls) ? s.urls : [s.urls]).some(u => u.startsWith('turn')));
}

describe('buildIceConfig', () => {
  it('always includes Google public STUN servers', () => {
    const config = buildIceConfig({});
    const stunServers = config.iceServers?.filter(s =>
      (Array.isArray(s.urls) ? s.urls : [s.urls]).some(u => u.startsWith('stun:')),
    );
    expect(stunServers?.length).toBeGreaterThan(0);
  });

  it('adds no TURN server without one', () => {
    expect(turnServerOf(buildIceConfig({}))).toBeUndefined();
  });

  it('adds the given TURN server with its credential', () => {
    const stun = buildIceConfig({}).iceServers?.[0];

    expect(buildIceConfig({ turnServer: TURN }).iceServers).toEqual([stun, TURN]);
  });
});
