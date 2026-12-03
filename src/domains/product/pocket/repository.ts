import { type Observable } from 'rxjs';

import { database, streamQuery } from '@/shared/database';

import { type PocketCardEntry } from './types';

const table = database.pocketCards;

async function addCard(entry: PocketCardEntry): Promise<void> {
  await table.db.transaction('rw', table, async () => {
    const present = await table.get([entry.productId, entry.cardId]);
    if (present) return;

    await table.put(entry);
  });
}

async function removeCard(productId: string, cardId: string): Promise<void> {
  await table.delete([productId, cardId]);
}

async function clearAll(): Promise<void> {
  await table.clear();
}

// `streamTable` takes only a string-keyed table, and this one is keyed `[productId+cardId]`.
function subscribeToAll(): Observable<PocketCardEntry[]> {
  return streamQuery(() => table.toArray());
}

export const pocketRepository = {
  addCard,
  removeCard,
  clearAll,
  subscribeToAll,
};
