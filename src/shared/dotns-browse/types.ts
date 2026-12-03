import { type JsonRpcProvider } from '@polkadot-api/json-rpc-provider';
import { type Hex } from 'viem';

/** An executable a product publishes, each under its own `<kind>.<label>.<tld>` subname. */
export type ExecutableKind = 'app' | 'widget' | 'worker';

/** One label store and how many of its entries were read. */
export type LabelStoreCursor = { address: Hex; read: number };

/** The labels of one executable kind, as the last sync left them. */
export type KindList = {
  /** Labels whose executable of this kind has a contenthash, in the order they were found. */
  listed: string[];
  /** Labels checked without one, each with when it was last checked, in ms since the epoch. */
  pending: { label: string; checkedAt: number }[];
};

/**
 * A network's dotNS name list, which a sync brings up to date in steps. It is plain data, so a caller can persist it
 * as it is and hand it back to the next sync.
 */
export type NameListRecord = {
  /** Each label store read so far, in the factory's order, with how many of its entries were read. */
  stores: LabelStoreCursor[];
  /** Every second-level label read so far, in first-seen order. */
  labels: string[];
  /** The labels each kind a sync was asked for has, or has not yet. */
  kinds: Partial<Record<ExecutableKind, KindList>>;
};

export type DotnsBrowserParams = {
  /** A provider to the dotNS chain. The browser owns it, and disconnects it on `destroy`. */
  provider: JsonRpcProvider;
  /** The dotNS Registry. The protocol registry it holds lists every other contract. */
  registry: Hex;
  /** The bare TLD names are registered under, such as `paseo`. */
  tld: string;
};

export type SyncNameListParams = {
  kind: ExecutableKind;
  /** What the last sync saved, or `null` on a first one. */
  stored: NameListRecord | null;
  /** Saves a record. Called after each step that changed it, and awaited before the next step starts. */
  save: (record: NameListRecord) => Promise<void>;
  /** Stops the sync between two steps. */
  signal?: AbortSignal;
};
