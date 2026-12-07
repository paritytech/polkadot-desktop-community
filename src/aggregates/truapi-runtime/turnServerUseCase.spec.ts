import { afterEach, describe, expect, it, vi } from 'vitest';

import { type TurnCredentials, turnService, turnUseCase } from '@/domains/application';

import { truapiRuntimeUseCase } from './truapiRuntimeUseCase';
import { turnServerUseCase } from './turnServerUseCase';

const KEY = new Uint8Array(64).fill(7);

const credentials: TurnCredentials = {
  servers: ['turn:turn.example.test:3478?transport=udp'],
  username: '1700000000:device',
  password: 'secret',
  ttl: 3600,
};

function connect(): void {
  truapiRuntimeUseCase.publishAuthState({ tag: 'Connected', value: { publicKey: `0x${'00'.repeat(32)}` } });
}

describe('turnServerUseCase.readTurnServer', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns null and asks nothing without a connected session', async () => {
    const getDeviceKeys = vi.spyOn(truapiRuntimeUseCase, 'getDeviceKeys');
    const readTurnCredentials = vi.spyOn(turnUseCase, 'readTurnCredentials');

    await expect(turnServerUseCase.readTurnServer()).resolves.toBeNull();
    expect(getDeviceKeys).not.toHaveBeenCalled();
    expect(readTurnCredentials).not.toHaveBeenCalled();
  });

  it('returns null without device keys', async () => {
    connect();
    vi.spyOn(truapiRuntimeUseCase, 'getDeviceKeys').mockResolvedValue(undefined);
    const readTurnCredentials = vi.spyOn(turnUseCase, 'readTurnCredentials');

    await expect(turnServerUseCase.readTurnServer()).resolves.toBeNull();
    expect(readTurnCredentials).not.toHaveBeenCalled();
  });

  it("returns the backend's TURN server", async () => {
    connect();
    vi.spyOn(truapiRuntimeUseCase, 'getDeviceKeys').mockResolvedValue({ statementKey: KEY, encryptionKey: new Uint8Array(32) });
    const readTurnCredentials = vi.spyOn(turnUseCase, 'readTurnCredentials').mockResolvedValue(credentials);

    await expect(turnServerUseCase.readTurnServer()).resolves.toEqual(turnService.toTurnServer(credentials));
    expect(readTurnCredentials).toHaveBeenCalledWith(KEY);
  });

  it('returns null and warns once when the backend read fails', async () => {
    connect();
    vi.spyOn(truapiRuntimeUseCase, 'getDeviceKeys').mockResolvedValue({ statementKey: KEY, encryptionKey: new Uint8Array(32) });
    vi.spyOn(turnUseCase, 'readTurnCredentials').mockRejectedValue(new Error('auth/token returned 401'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(turnServerUseCase.readTurnServer()).resolves.toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toBe('[turn] TURN credentials unavailable, using STUN only');
  });

  it('returns null when the read stalls', async () => {
    connect();
    vi.useFakeTimers();
    vi.spyOn(truapiRuntimeUseCase, 'getDeviceKeys').mockReturnValue(new Promise(() => {}));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = turnServerUseCase.readTurnServer();
    await vi.advanceTimersByTimeAsync(5_001);

    await expect(result).resolves.toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toBe('[turn] TURN credentials unavailable, using STUN only');
  });
});
