import { type PersistedProduct, type PocketCardEntry, type WorkerExecutable } from '@/domains/product';

const worker: WorkerExecutable = {
  kind: 'worker',
  identifier: 'worker.game.dot',
  contenthash: '0xworker',
  appVersion: [1, 0, 0],
  entrypoint: 'index.js',
  includes: { chat: false, pocket: true },
  pocket: {
    cards: [
      { id: 'loyalty', title: 'Loyalty', preview: 'l.json' },
      { id: 'ticket', title: 'Ticket', preview: 't.json' },
    ],
  },
};

export const product: PersistedProduct = {
  baseName: 'game.dot',
  displayName: 'Game',
  description: '',
  icon: { cid: '', format: 'png' },
  executables: { worker },
  pinned: false,
  createdAt: 1000,
  updatedAt: 1000,
};

export const entryA: PocketCardEntry = { productId: 'game.dot', cardId: 'loyalty', addedAt: 1 };
export const entryB: PocketCardEntry = { productId: 'game.dot', cardId: 'ticket', addedAt: 2 };
