import { type ChainLifecycle } from '@parity/truapi-provider';
import { type PolkadotClient, type TypedApi } from 'polkadot-api';

import { type GenesisHash } from '../chain/types';

import { type Descriptors } from './constants';

export type { ConnectionStatus } from '@/shared/chain-connection';

type AppDescriptor = Descriptors[keyof Descriptors];

export type ChainApi = TypedApi<AppDescriptor, false>;

type ChainStaticApi = Awaited<ReturnType<ChainApi['getStaticApis']>>;

export type TypedClient = {
  client: PolkadotClient;
  api: ChainApi;
  staticApi: ChainStaticApi;
};

export type LightClientLifecycleListener = (genesisHash: GenesisHash, lifecycle: ChainLifecycle | null) => void;

export type LightClientStack = { pointer: string; descriptor: Uint8Array };

export type LightClientWorkerRequest =
  | ({ type: 'init'; logLevel: string } & LightClientStack)
  | { type: 'connect'; id: number; genesisHash: GenesisHash }
  | { type: 'send'; id: number; raw: string }
  | { type: 'close'; id: number }
  | { type: 'save' };

export type LightClientWorkerEvent =
  | { type: 'ready'; genesisHashes: string[] }
  | { type: 'initFailed'; message: string }
  | { type: 'opened'; id: number }
  | { type: 'response'; id: number; raw: string }
  | { type: 'ended'; id: number }
  | { type: 'failed'; id: number; message: string }
  | { type: 'lifecycle'; genesisHash: GenesisHash; lifecycle: ChainLifecycle | null }
  | { type: 'log'; level: 'debug' | 'info' | 'warn' | 'error'; values: string[] };
