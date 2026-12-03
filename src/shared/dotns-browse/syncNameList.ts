import { chunk } from 'lodash-es';
import { type Hex } from 'viem';

import { type ExecutableKind, type KindList, type LabelStoreCursor, type NameListRecord, type SyncNameListParams } from './types';

// Brings a dotNS name list up to date in steps, saving after each one, so a sync cut short keeps the progress it made
// and the next one goes on from there.

/** The reads a sync needs, which the browser provides on its chain follow. */
export type NameListReads = {
  readLabelStores(known: number): Promise<Hex[]>;
  readNewLabels(stores: readonly LabelStoreCursor[]): Promise<{ stores: LabelStoreCursor[]; labels: string[] }>;
  readKindLabels(kind: ExecutableKind, labels: readonly string[]): Promise<Set<string>>;
};

type Params = SyncNameListParams & {
  reads: NameListReads;
  now?: () => number;
};

const STORE_CHUNK = 16;
const CHECK_CHUNK = 256;
const RECHECK_AFTER_MS = 24 * 60 * 60 * 1000;

const EMPTY_KIND_LIST: KindList = { listed: [], pending: [] };

/** The kind's list with `checked`, none of which it held, split by whether they have the kind. */
function withChecked(list: KindList, checked: readonly string[], found: Set<string>, checkedAt: number): KindList {
  return {
    listed: [...list.listed, ...checked.filter(label => found.has(label))],
    pending: [...list.pending, ...checked.filter(label => !found.has(label)).map(label => ({ label, checkedAt }))],
  };
}

/**
 * Brings `stored` up to date for `kind`, saving after each step that changed the record: the label stores added since,
 * a slice of each store's new entries at a time, then the labels an earlier sync of another kind read and this kind
 * never checked, then this kind's pending labels last checked over a day ago. A new store with no entries yet is saved
 * only once an entry moves its cursor. It rejects with a read's error, or the signal's reason, after the steps before it
 * were saved.
 */
export async function syncNameList({ kind, stored, reads, save, signal, now = Date.now }: Params): Promise<void> {
  let record: NameListRecord = stored ?? { stores: [], labels: [], kinds: {} };
  const listOf = (current: NameListRecord) => current.kinds[kind] ?? EMPTY_KIND_LIST;

  async function commit(next: NameListRecord) {
    signal?.throwIfAborted();
    record = next;
    await save(record);
  }

  signal?.throwIfAborted();
  const added = await reads.readLabelStores(record.stores.length);
  if (added.length > 0) {
    record = { ...record, stores: [...record.stores, ...added.map(address => ({ address, read: 0 }))] };
  }

  for (let start = 0; start < record.stores.length; start += STORE_CHUNK) {
    // A read takes a slice of each store's new entries, so these cursors are read again until no cursor moves.
    for (;;) {
      signal?.throwIfAborted();
      const cursors = record.stores.slice(start, start + STORE_CHUNK);
      const { stores, labels } = await reads.readNewLabels(cursors);
      // Labels come only from entries past a cursor, so a read that moved none found none.
      if (stores.every((store, index) => store.read === cursors[index]?.read)) break;

      const known = new Set(record.labels);
      const fresh = labels.filter(label => !known.has(label));
      const found = await reads.readKindLabels(kind, fresh);
      await commit({
        stores: [...record.stores.slice(0, start), ...stores, ...record.stores.slice(start + STORE_CHUNK)],
        labels: [...record.labels, ...fresh],
        kinds: { ...record.kinds, [kind]: withChecked(listOf(record), fresh, found, now()) },
      });
    }
  }

  const list = listOf(record);
  const checked = new Set([...list.listed, ...list.pending.map(entry => entry.label)]);
  for (const unchecked of chunk(
    record.labels.filter(label => !checked.has(label)),
    CHECK_CHUNK,
  )) {
    signal?.throwIfAborted();
    const found = await reads.readKindLabels(kind, unchecked);
    await commit({ ...record, kinds: { ...record.kinds, [kind]: withChecked(listOf(record), unchecked, found, now()) } });
  }

  const staleBefore = now() - RECHECK_AFTER_MS;
  const stale = listOf(record)
    .pending.filter(entry => entry.checkedAt < staleBefore)
    .map(entry => entry.label);
  for (const labels of chunk(stale, CHECK_CHUNK)) {
    signal?.throwIfAborted();
    const rechecked = new Set(labels);
    const found = await reads.readKindLabels(kind, labels);
    const checkedAt = now();
    const current = listOf(record);
    await commit({
      ...record,
      kinds: {
        ...record.kinds,
        [kind]: {
          listed: [...current.listed, ...labels.filter(label => found.has(label))],
          pending: current.pending.flatMap(entry => {
            if (!rechecked.has(entry.label)) return [entry];
            return found.has(entry.label) ? [] : [{ label: entry.label, checkedAt }];
          }),
        },
      },
    });
  }
}
