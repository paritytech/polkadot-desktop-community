import { type Observable } from 'rxjs';

import { type PocketFaceRow, database, streamQuery } from '@/shared/database';

import { type PocketCardEntry, type PocketFaceKey } from './types';

const table = database.pocketCards;
const faces = database.pocketFaces;

async function addCard(entry: PocketCardEntry, front: Uint8Array): Promise<void> {
  await table.db.transaction('rw', [table, faces], async () => {
    const present = await table.get([entry.productId, entry.cardId]);
    if (present) return;

    await table.put(entry);
    await faces.put({ productId: entry.productId, cardId: entry.cardId, side: 'front', face: front, keptAt: entry.addedAt });
  });
}

async function keepFace(row: PocketFaceRow): Promise<void> {
  await table.db.transaction('rw', [table, faces], async () => {
    const card = await table.get([row.productId, row.cardId]);
    if (!card) return;

    await faces.put(row);
  });
}

async function removeCard(productId: string, cardId: string): Promise<void> {
  await table.db.transaction('rw', [table, faces], async () => {
    await table.delete([productId, cardId]);
    await faces.where('[productId+cardId]').equals([productId, cardId]).delete();
  });
}

async function clearAll(): Promise<void> {
  await table.db.transaction('rw', [table, faces], async () => {
    await table.clear();
    await faces.clear();
  });
}

// `streamTable` takes only a string-keyed table, and this one is keyed `[productId+cardId]`.
function subscribeToAll(): Observable<PocketCardEntry[]> {
  return streamQuery(() => table.toArray());
}

function subscribeToFace(key: PocketFaceKey): Observable<PocketFaceRow | undefined> {
  return streamQuery(() => faces.get([key.productId, key.cardId, key.side]));
}

export const pocketRepository = {
  addCard,
  keepFace,
  removeCard,
  clearAll,
  subscribeToAll,
  subscribeToFace,
};
