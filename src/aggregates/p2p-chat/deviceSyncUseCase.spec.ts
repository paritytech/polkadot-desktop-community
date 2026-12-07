import { fromHex } from 'polkadot-api/utils';
import { type Subscription } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type TurnServer } from '@/shared/peer-channel';
import { type HexString } from '@/shared/types';
import { statementStoreAdapter } from '@/domains/application';
import { type DeviceIdentity, type UserIdentity } from '@/domains/device';
import { type DeviceSyncWiringDeps } from '@/domains/device-sync';
import { type ConsumerIdentity, consumerIdentityUseCase } from '@/domains/network';
import { truapiRuntimeUseCase, turnServerUseCase } from '@/aggregates/truapi-runtime';

import { deviceSyncUseCase } from './deviceSyncUseCase';
import { sessionIdentityUseCase } from './sessionIdentityUseCase';

const USER: UserIdentity = {
  identityChatPublicKey: new Uint8Array(32).fill(1),
  identityChatPrivateKey: new Uint8Array(32).fill(2),
  identitySr25519PublicKey: new Uint8Array(32).fill(3),
  rootSr25519PublicKey: new Uint8Array(32).fill(4),
  peerDeviceEncPubKey: new Uint8Array(32).fill(5),
  peerDeviceStatementAccountId: new Uint8Array(32).fill(6),
  ssoEncPubKey: null,
};

const DEVICE: DeviceIdentity = {
  statementAccountSeed: new Uint8Array(64).fill(7),
  statementAccountPublicKey: new Uint8Array(32).fill(8),
  encryptionPrivateKey: new Uint8Array(32).fill(9),
  encryptionPublicKey: new Uint8Array(32).fill(10),
};

const TURN: TurnServer = { urls: ['turn:turn.example.test:3478?transport=udp'], username: 'u', credential: 'p' };

const CHAT_KEY: HexString = `0x${'11'.repeat(32)}`;

let watch: Subscription | null = null;

function connect(): void {
  truapiRuntimeUseCase.publishAuthState({ tag: 'Connected', value: { publicKey: `0x${'00'.repeat(32)}` } });
}

/** One event-loop turn: every identity read here resolves at once, so its emission lands within it. */
function settle(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

function startWatch() {
  const stop = vi.fn();
  const startRun = vi.fn((_deps: DeviceSyncWiringDeps) => Promise.resolve(stop));
  watch = deviceSyncUseCase.watchSession(startRun);

  return { startRun, stop };
}

async function startedDeps(): Promise<DeviceSyncWiringDeps | undefined> {
  vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity').mockResolvedValue(USER);
  vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValue(DEVICE);
  const { startRun } = startWatch();
  connect();
  await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());

  return startRun.mock.calls[0]?.[0];
}

describe('deviceSyncUseCase.watchSession', () => {
  afterEach(() => {
    watch?.unsubscribe();
    watch = null;
    vi.restoreAllMocks();
  });

  it('starts one run for a connected session', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity').mockResolvedValue(USER);
    vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValue(DEVICE);
    const { startRun } = startWatch();

    connect();

    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    expect(startRun).toHaveBeenCalledWith(
      expect.objectContaining({ device: DEVICE, userIdentity: USER, statementStore: statementStoreAdapter }),
    );
  });

  it('does not start a second run when the session reports again', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity')
      .mockResolvedValueOnce(USER)
      .mockResolvedValue({ ...USER });
    const loadDeviceIdentity = vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValue(DEVICE);
    const { startRun } = startWatch();

    connect();
    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    connect();
    await vi.waitFor(() => expect(loadDeviceIdentity).toHaveBeenCalledTimes(2));
    await settle();

    expect(startRun).toHaveBeenCalledOnce();
  });

  it('stops the run when the session disconnects', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity').mockResolvedValue(USER);
    vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValue(DEVICE);
    const { startRun, stop } = startWatch();

    connect();
    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    truapiRuntimeUseCase.publishAuthState({ tag: 'Disconnected' });

    await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce());
  });

  it('keeps watching after an identity read fails', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity')
      .mockRejectedValueOnce(new Error('core unavailable'))
      .mockResolvedValue(USER);
    vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValue(DEVICE);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { startRun } = startWatch();

    connect();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
    expect(warn.mock.calls[0]?.[0]).toBe('[device-sync] session identity unavailable');
    expect(startRun).not.toHaveBeenCalled();
    connect();

    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
  });

  it('starts once a later report completes the device keys', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity').mockResolvedValue(USER);
    const loadDeviceIdentity = vi
      .spyOn(sessionIdentityUseCase, 'loadDeviceIdentity')
      .mockResolvedValueOnce(null)
      .mockResolvedValue(DEVICE);
    const { startRun } = startWatch();

    connect();
    await vi.waitFor(() => expect(loadDeviceIdentity).toHaveBeenCalledOnce());
    await settle();
    expect(startRun).not.toHaveBeenCalled();
    connect();

    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    expect(startRun).toHaveBeenCalledWith(expect.objectContaining({ device: DEVICE }));
    expect(loadDeviceIdentity).toHaveBeenCalledTimes(2);
  });

  it('starts the run with the device keys the pair carries, without reading them again', async () => {
    vi.spyOn(sessionIdentityUseCase, 'loadUserIdentity').mockResolvedValue(USER);
    vi.spyOn(sessionIdentityUseCase, 'loadDeviceIdentity').mockResolvedValueOnce(DEVICE).mockResolvedValue(null);
    const { startRun } = startWatch();

    connect();

    await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    expect(startRun).toHaveBeenCalledWith(expect.objectContaining({ device: DEVICE }));
  });

  it('reads the TURN server for each ICE configuration', async () => {
    const deps = await startedDeps();
    const readTurnServer = vi.spyOn(turnServerUseCase, 'readTurnServer').mockResolvedValue(TURN);

    await expect(deps?.readIceConfig()).resolves.toEqual({ turnServer: TURN });
    readTurnServer.mockResolvedValue(null);
    await expect(deps?.readIceConfig()).resolves.toEqual({});
  });

  it("resolves a consumer's chat key and username", async () => {
    const deps = await startedDeps();
    const identity: ConsumerIdentity = {
      accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      fullUsername: null,
      liteUsername: 'alice.1',
      credibility: { type: 'Lite' },
      identifierKey: CHAT_KEY,
    };
    const getIdentity = vi.spyOn(consumerIdentityUseCase, 'getIdentity').mockResolvedValue(identity);

    await expect(deps?.resolveConsumerInfo(identity.accountId)).resolves.toEqual({
      chatKey: fromHex(CHAT_KEY),
      username: 'alice.1',
    });
    getIdentity.mockResolvedValue({ ...identity, identifierKey: null });
    await expect(deps?.resolveConsumerInfo(identity.accountId)).resolves.toBeNull();
  });
});
