import { type Hex } from 'viem';
import { describe, expect, it, vi } from 'vitest';

import { type NameListReads, syncNameList } from './syncNameList';
import { type LabelStoreCursor, type NameListRecord } from './types';

const NOW = 1_700_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

type NetworkParams = {
  /** The label stores the factory lists, in creation order. */
  stores?: Hex[];
  /** Each store's entries, by address. A store's entry count is its list's length. */
  entries?: Record<Hex, string[]>;
  /** The labels each kind lists: those with a contenthash on `<kind>.<label>`. */
  listedBy?: Partial<Record<string, string[]>>;
  /** A store whose read rejects with `error`. */
  broken?: { address: Hex; error: Error };
  /** The most entries of a store one read takes. */
  perRead?: number;
};

const store = (index: number): Hex => `0x${index.toString(16).padStart(40, '0')}`;

describe('syncNameList', () => {
  it('lists the labels with a widget and leaves the rest pending, saved per chunk of 16 stores', async () => {
    // Given: 20 stores with one new label each, every other one with a widget
    const labels = Array.from({ length: 20 }, (_, index) => `name${String(index)}`);
    const widgets = labels.filter((_, index) => index % 2 === 0);
    const stores = labels.map((_, index) => store(index));
    const reads = createFakeReads({
      stores,
      entries: Object.fromEntries(labels.map((label, index) => [store(index), [label]])),
      listedBy: { widget: widgets },
    });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'widget', stored: null, reads, save, now: () => NOW });

    // Then
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.lastCall?.[0]).toMatchObject({
      labels,
      kinds: {
        widget: {
          listed: widgets,
          pending: labels.filter(label => !widgets.includes(label)).map(label => ({ label, checkedAt: NOW })),
        },
      },
    });
  });

  it('checks the kind asked for only', async () => {
    // Given: a label with an app but no widget
    const reads = createFakeReads({ stores: [store(0)], entries: { [store(0)]: ['alice'] }, listedBy: { app: ['alice'] } });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'widget', stored: null, reads, save, now: () => NOW });

    // Then
    expect(reads.readKindLabels.mock.calls.map(([kind]) => kind)).toEqual(['widget']);
    expect(save.mock.lastCall?.[0].kinds).toEqual({ widget: { listed: [], pending: [{ label: 'alice', checkedAt: NOW }] } });
  });

  it('reads a big store a slice at a time and saves each slice as it is read', async () => {
    // Given: one store with five labels, of which one read takes two
    const labels = ['a1', 'a2', 'a3', 'a4', 'a5'];
    const reads = createFakeReads({
      stores: [store(0)],
      entries: { [store(0)]: labels },
      listedBy: { app: labels },
      perRead: 2,
    });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'app', stored: null, reads, save, now: () => NOW });

    // Then
    expect(save.mock.calls.map(([record]) => [record.stores[0]?.read, record.kinds['app']?.listed.length])).toEqual([
      [2, 2],
      [4, 4],
      [5, 5],
    ]);
  });

  it('reads only the stores and entries past the saved position', async () => {
    // Given: a saved position two entries into the first store, and a second store added since
    const stored = createRecord({ stores: [{ address: store(0), read: 2 }] });
    const reads = createFakeReads({
      stores: [store(0), store(1)],
      entries: { [store(0)]: ['alice', 'bob', 'carol'], [store(1)]: ['dave'] },
    });

    // When
    await syncNameList({ kind: 'app', stored, reads, save: createFakeSave(), now: () => NOW });

    // Then
    expect(reads.readLabelStores).toHaveBeenCalledWith(1);
    expect(reads.readNewLabels).toHaveBeenCalledWith([
      { address: store(0), read: 2 },
      { address: store(1), read: 0 },
    ]);
  });

  it('saves nothing when nothing is new', async () => {
    // Given: a list that read every entry, with a pending label checked within the day
    const stored = createRecord({
      stores: [{ address: store(0), read: 1 }],
      labels: ['alice', 'bob'],
      kinds: { app: { listed: ['alice'], pending: [{ label: 'bob', checkedAt: NOW - 1000 }] } },
    });
    const reads = createFakeReads({ stores: [store(0)], entries: { [store(0)]: ['alice'] } });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'app', stored, reads, save, now: () => NOW });

    // Then
    expect(save).not.toHaveBeenCalled();
  });

  it('checks the labels an earlier sync of another kind read, which this kind never checked', async () => {
    // Given: every entry read by a widget sync, and no app list yet
    const stored = createRecord({
      stores: [{ address: store(0), read: 2 }],
      labels: ['alice', 'bob'],
      kinds: { widget: { listed: ['alice'], pending: [{ label: 'bob', checkedAt: NOW }] } },
    });
    const reads = createFakeReads({ stores: [store(0)], entries: { [store(0)]: ['alice', 'bob'] }, listedBy: { app: ['bob'] } });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'app', stored, reads, save, now: () => NOW });

    // Then
    expect(reads.readKindLabels).toHaveBeenCalledWith('app', ['alice', 'bob']);
    expect(save.mock.lastCall?.[0].kinds).toEqual({
      widget: { listed: ['alice'], pending: [{ label: 'bob', checkedAt: NOW }] },
      app: { listed: ['bob'], pending: [{ label: 'alice', checkedAt: NOW }] },
    });
  });

  it('never checks a known label again when a new store lists it', async () => {
    // Given: a new store that lists a label already known, beside a new one
    const stored = createRecord({
      stores: [{ address: store(0), read: 1 }],
      labels: ['alice'],
      kinds: { app: { listed: ['alice'], pending: [] } },
    });
    const reads = createFakeReads({
      stores: [store(0), store(1)],
      entries: { [store(0)]: ['alice'], [store(1)]: ['alice', 'bob'] },
    });

    // When
    await syncNameList({ kind: 'app', stored, reads, save: createFakeSave(), now: () => NOW });

    // Then
    expect(reads.readKindLabels.mock.calls.map(([, labels]) => labels)).toEqual([['bob']]);
  });

  it('checks pending labels again after a day, listing one that gained a contenthash since and stamping the rest', async () => {
    // Given: two labels last checked over a day ago, one of which gained a widget contenthash since
    const stored = createRecord({
      labels: ['carol', 'dave'],
      kinds: {
        widget: {
          listed: [],
          pending: [
            { label: 'carol', checkedAt: NOW - DAY_MS - 1 },
            { label: 'dave', checkedAt: NOW - DAY_MS - 1 },
          ],
        },
      },
    });
    const reads = createFakeReads({ listedBy: { widget: ['carol'] } });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'widget', stored, reads, save, now: () => NOW });

    // Then
    expect(save.mock.lastCall?.[0].kinds['widget']).toEqual({ listed: ['carol'], pending: [{ label: 'dave', checkedAt: NOW }] });
  });

  it('leaves a pending label checked within the day unread', async () => {
    // Given: a label checked just under a day ago
    const stored = createRecord({
      labels: ['carol'],
      kinds: { app: { listed: [], pending: [{ label: 'carol', checkedAt: NOW - DAY_MS + 1000 }] } },
    });
    const reads = createFakeReads({ listedBy: { app: ['carol'] } });

    // When
    await syncNameList({ kind: 'app', stored, reads, save: createFakeSave(), now: () => NOW });

    // Then
    expect(reads.readKindLabels).not.toHaveBeenCalled();
  });

  it('keeps a label listed in two chunks of stores once', async () => {
    // Given: 17 stores, the first and the last of which list the same label
    const stores = Array.from({ length: 17 }, (_, index) => store(index));
    const reads = createFakeReads({ stores, entries: { [store(0)]: ['dup'], [store(16)]: ['dup'] } });
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'app', stored: null, reads, save, now: () => NOW });

    // Then
    expect(save.mock.lastCall?.[0]).toMatchObject({
      labels: ['dup'],
      kinds: { app: { listed: [], pending: [{ label: 'dup' }] } },
    });
  });

  it('checks 300 stale pending labels in chunks of 256 and saves after each', async () => {
    // Given: 300 labels last checked over a day ago
    const labels = Array.from({ length: 300 }, (_, index) => `name${String(index)}`);
    const stored = createRecord({
      labels,
      kinds: { app: { listed: [], pending: labels.map(label => ({ label, checkedAt: NOW - DAY_MS - 1 })) } },
    });
    const reads = createFakeReads({});
    const save = createFakeSave();

    // When
    await syncNameList({ kind: 'app', stored, reads, save, now: () => NOW });

    // Then
    expect(reads.readKindLabels.mock.calls.map(([, chunk]) => chunk.length)).toEqual([256, 44]);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('keeps the first chunk saved and rejects with the error of a read that fails on the second', async () => {
    // Given: 20 stores with a widget label each, and the 17th store's read failing
    const labels = Array.from({ length: 20 }, (_, index) => `name${String(index)}`);
    const error = new Error('Asset Hub stopped');
    const reads = createFakeReads({
      stores: labels.map((_, index) => store(index)),
      entries: Object.fromEntries(labels.map((label, index) => [store(index), [label]])),
      listedBy: { widget: labels },
      broken: { address: store(16), error },
    });
    const save = createFakeSave();

    // When
    const outcome = await syncNameList({ kind: 'widget', stored: null, reads, save, now: () => NOW }).catch(
      (reason: unknown) => reason,
    );

    // Then
    expect(outcome).toBe(error);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.lastCall?.[0].kinds['widget']?.listed).toEqual(labels.slice(0, 16));
  });

  it('stops between two steps once its signal aborts, after the step in flight was saved', async () => {
    // Given: 20 stores, and a save that aborts the sync
    const labels = Array.from({ length: 20 }, (_, index) => `name${String(index)}`);
    const reads = createFakeReads({
      stores: labels.map((_, index) => store(index)),
      entries: Object.fromEntries(labels.map((label, index) => [store(index), [label]])),
    });
    const controller = new AbortController();
    const save = vi.fn<(record: NameListRecord) => Promise<void>>(() => {
      controller.abort();
      return Promise.resolve();
    });

    // When
    const outcome = await syncNameList({
      kind: 'app',
      stored: null,
      reads,
      save,
      signal: controller.signal,
      now: () => NOW,
    }).catch((reason: unknown) => reason);

    // Then
    expect(outcome).toBe(controller.signal.reason);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

/** Reads over a fake network, as the browser answers them. */
function createFakeReads({
  stores = [],
  entries = {},
  listedBy = {},
  broken,
  perRead = Number.POSITIVE_INFINITY,
}: NetworkParams) {
  return {
    readLabelStores: vi.fn<NameListReads['readLabelStores']>(known => Promise.resolve(stores.slice(known))),
    readNewLabels: vi.fn<NameListReads['readNewLabels']>((cursors: readonly LabelStoreCursor[]) => {
      if (broken !== undefined && cursors.some(cursor => cursor.address === broken.address)) {
        return Promise.reject(broken.error);
      }
      const labels = new Set<string>();
      const moved = cursors.map(cursor => {
        const taken = (entries[cursor.address] ?? []).slice(cursor.read, cursor.read + perRead);
        for (const label of taken) labels.add(label);
        return { address: cursor.address, read: cursor.read + taken.length };
      });
      return Promise.resolve({ stores: moved, labels: [...labels] });
    }),
    readKindLabels: vi.fn<NameListReads['readKindLabels']>((kind, labels) =>
      Promise.resolve(new Set(labels.filter(label => listedBy[kind]?.includes(label)))),
    ),
  } satisfies NameListReads;
}

function createFakeSave() {
  return vi.fn<(record: NameListRecord) => Promise<void>>(() => Promise.resolve());
}

function createRecord(overrides: Partial<NameListRecord>): NameListRecord {
  return { stores: [], labels: [], kinds: {}, ...overrides };
}
