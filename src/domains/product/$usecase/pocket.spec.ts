import 'fake-indexeddb/auto';

import { filter, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { database } from '@/shared/database';
import { environmentUseCase } from '@/domains/application';
import { pocketRepository } from '../pocket/repository';
import { pocketCardsResource } from '../pocket/resource';
import { type PocketCardEntry, type PocketCardOffer, type PocketCardOfferOutcome } from '../pocket/types';
import { executableArchiveResource } from '../product/manifest/resource';
import { type ExecutableContent, type WorkerExecutable } from '../product/manifest/types';
import { type Product } from '../product/types';

import { pocketUseCase } from './pocket';
import { resolveProductUseCase } from './resolve';

const FACE_JSON = '{"tag":"Text","value":{"modifiers":[],"props":{},"children":[{"tag":"String","value":{"text":"Loyalty"}}]}}';

const worker: WorkerExecutable = {
  kind: 'worker',
  appVersion: [0, 0, 1],
  entrypoint: 'index.js',
  includes: { chat: false, pocket: true },
  pocket: { cards: [{ id: 'loyalty', title: 'Loyalty', preview: 'pocket/loyalty.json' }] },
  identifier: 'worker.game.dot',
  contenthash: '0xbb',
};

const product: Product = {
  baseName: 'game.dot',
  displayName: 'Game',
  description: '',
  icon: { cid: '', format: 'png' },
  executables: { worker },
};

function archiveWith(files: Record<string, string>): ExecutableContent {
  const encoded: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(files)) {
    encoded[path] = new TextEncoder().encode(text);
  }

  return {
    contenthash: '0xbb',
    archive: { domain: 'worker.game.dot', origin: 'polkadot://worker.game.dot', files: encoded },
  };
}

function offerOf(outcome: PocketCardOfferOutcome): PocketCardOffer {
  if (outcome.status !== 'offered') throw new Error(`expected an offer, got ${outcome.status}`);

  return outcome.offer;
}

const link = { productId: 'game.dot', cardId: 'loyalty' };

beforeEach(() => {
  pocketCardsResource.instead(() => pocketRepository.subscribeToAll());
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- only the ipfs URL is read here
  vi.spyOn(environmentUseCase, 'getActive').mockResolvedValue({ ipfsGatewayUrl: 'https://ipfs.test' } as never);
  vi.spyOn(resolveProductUseCase, 'resolveProduct').mockResolvedValue(product);
  executableArchiveResource.instead(() => archiveWith({ 'pocket/loyalty.json': FACE_JSON }));
});

afterEach(async () => {
  await database.pocketCards.clear();
  vi.restoreAllMocks();
});

describe('pocketUseCase.offerCard', () => {
  it('offers the product, the definition and the decoded face', async () => {
    const offer = offerOf(await pocketUseCase.offerCard(link));

    expect(offer.product).toBe(product);
    expect(offer.definition).toEqual({ id: 'loyalty', title: 'Loyalty', preview: 'pocket/loyalty.json' });
    expect(offer.face).toEqual({
      tag: 'Text',
      value: expect.objectContaining({ children: [{ tag: 'String', value: { text: 'Loyalty' } }] }),
    });
  });

  it('reads the worker archive at the active gateway', async () => {
    const request = vi.fn(() => archiveWith({ 'pocket/loyalty.json': FACE_JSON }));
    executableArchiveResource.instead(request);

    await pocketUseCase.offerCard(link);

    expect(request).toHaveBeenCalledWith({ product, kind: 'worker', ipfsGatewayUrl: 'https://ipfs.test' });
  });

  it('is unknown-product when the product does not resolve', async () => {
    vi.spyOn(resolveProductUseCase, 'resolveProduct').mockResolvedValue(null);

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'unknown-product' });
  });

  it('is unknown-product when the resolution rejects', async () => {
    vi.spyOn(resolveProductUseCase, 'resolveProduct').mockRejectedValue(new Error('rpc down'));

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'unknown-product' });
  });

  it('is no-cards when the worker does not include pocket', async () => {
    vi.spyOn(resolveProductUseCase, 'resolveProduct').mockResolvedValue({
      ...product,
      executables: { worker: { ...worker, includes: { chat: false, pocket: false } } },
    });

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'no-cards', productName: 'Game' });
  });

  it('is no-cards when the product has no worker', async () => {
    vi.spyOn(resolveProductUseCase, 'resolveProduct').mockResolvedValue({ ...product, executables: {} });

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'no-cards', productName: 'Game' });
  });

  it('is unknown-card when the worker does not declare the card', async () => {
    expect(await pocketUseCase.offerCard({ productId: 'game.dot', cardId: 'missing' })).toEqual({
      status: 'unknown-card',
      productName: 'Game',
      cardId: 'missing',
    });
  });

  it('is present once the card is in the collection', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 });

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'present' });
  });

  it('is preview-unavailable when the archive read resolves null', async () => {
    executableArchiveResource.instead(() => null);

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'preview-unavailable' });
  });

  it('is preview-unavailable when the archive read rejects', async () => {
    executableArchiveResource.instead(() => Promise.reject(new Error('gateway down')));

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'preview-unavailable' });
  });

  it('is preview-unavailable when the preview file is missing', async () => {
    executableArchiveResource.instead(() => archiveWith({}));

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'preview-unavailable' });
  });

  it('is preview-unavailable when the preview file is not a face', async () => {
    executableArchiveResource.instead(() => archiveWith({ 'pocket/loyalty.json': '{"tag":"Bogus"}' }));

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'preview-unavailable' });
  });
});

describe('pocketUseCase.addCard', () => {
  it('stores the resolved base name, not the link spelling', async () => {
    const offer = offerOf(await pocketUseCase.offerCard({ productId: 'GAME.dot', cardId: 'loyalty' }));

    await pocketUseCase.addCard(offer);

    const rows = await database.pocketCards.toArray();
    expect(rows).toEqual([expect.objectContaining({ productId: 'game.dot', cardId: 'loyalty' })]);
  });

  it('keeps the first addedAt when the card is added again', async () => {
    const offer = offerOf(await pocketUseCase.offerCard(link));

    vi.spyOn(Date, 'now').mockReturnValue(1000);
    await pocketUseCase.addCard(offer);
    vi.spyOn(Date, 'now').mockReturnValue(2000);
    await pocketUseCase.addCard(offer);

    expect(await database.pocketCards.toArray()).toEqual([{ productId: 'game.dot', cardId: 'loyalty', addedAt: 1000 }]);
  });
});

describe('pocketUseCase.removeCard', () => {
  it('resolves when the card is absent', async () => {
    await expect(pocketUseCase.removeCard({ productId: 'game.dot', cardId: 'loyalty' })).resolves.toBeUndefined();
  });

  it("leaves another product's card with the same id", async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 });
    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 });

    await pocketUseCase.removeCard({ productId: 'game.dot', cardId: 'loyalty' });

    expect(await database.pocketCards.toArray()).toEqual([{ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 }]);
  });

  it('normalises the card id before removing', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 });

    await pocketUseCase.removeCard({ productId: 'game.dot', cardId: ' loyalty ' });

    expect(await database.pocketCards.toArray()).toEqual([]);
  });
});

describe('pocketUseCase.clearCollection', () => {
  it('empties the collection of every product', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 });
    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 });

    await pocketUseCase.clearCollection();

    for (const productId of ['game.dot', 'other.dot']) {
      expect(await firstValueFrom(pocketUseCase.watchProductCards(productId))).toEqual([]);
    }
  });
});

describe('pocketUseCase.watchProductCards', () => {
  it("emits the product's cards and ignores another product's changes", async () => {
    const emissions: PocketCardEntry[][] = [];
    const subscription = pocketUseCase.watchProductCards('game.dot').subscribe(cards => emissions.push(cards));

    await vi.waitFor(() => expect(emissions).toEqual([[]]));

    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 });
    await vi.waitFor(() => expect(emissions).toHaveLength(2));
    expect(emissions[1]).toEqual([{ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }]);

    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 });
    await firstValueFrom(pocketCardsResource.read$({}).pipe(filter(entries => entries.length === 2)));

    expect(emissions).toHaveLength(2);
    subscription.unsubscribe();
  });
});
