import 'fake-indexeddb/auto';

import { type RendererNode } from '@parity/truapi';
import { Subject, filter, firstValueFrom, lastValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { database } from '@/shared/database';
import { environmentUseCase } from '@/domains/application';
import { pocketRepository } from '../pocket/repository';
import { pocketCardsResource } from '../pocket/resource';
import { pocketService } from '../pocket/service';
import {
  type PocketCardEntry,
  type PocketCardOffer,
  type PocketCardOfferOutcome,
  type PocketCardSide,
  type PocketFaceKey,
} from '../pocket/types';
import { executableArchiveResource } from '../product/manifest/resource';
import { type ExecutableContent, type WorkerExecutable } from '../product/manifest/types';
import { type Product } from '../product/types';

import { dotNsUseCase } from './dotns';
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

const frontKey: PocketFaceKey = { productId: 'game.dot', cardId: 'loyalty', side: 'front' };

function textFace(text: string): RendererNode {
  return { tag: 'Text', value: { modifiers: [], props: {}, children: [{ tag: 'String', value: { text } }] } };
}

async function keptFace(side: PocketCardSide): Promise<RendererNode | null | undefined> {
  const row = await database.pocketFaces.get(['game.dot', 'loyalty', side]);

  return row ? pocketService.decodeFace(row.face) : undefined;
}

function keptRow(face: RendererNode) {
  return { ...frontKey, face: pocketService.encodeFace(face), keptAt: expect.any(Number) };
}

beforeEach(() => {
  pocketCardsResource.instead(() => pocketRepository.subscribeToAll());
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- only the ipfs URL is read here
  vi.spyOn(environmentUseCase, 'getActive').mockResolvedValue({ ipfsGatewayUrl: 'https://ipfs.test' } as never);
  vi.spyOn(dotNsUseCase, 'getActiveTld').mockResolvedValue('.dot');
  vi.spyOn(resolveProductUseCase, 'resolveProduct').mockResolvedValue(product);
  executableArchiveResource.instead(() => archiveWith({ 'pocket/loyalty.json': FACE_JSON }));
});

afterEach(async () => {
  vi.useRealTimers();
  await database.pocketCards.clear();
  await database.pocketFaces.clear();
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

  it('rejects when the collection cannot be read', async () => {
    pocketCardsResource.instead(() => throwError(() => new Error('db')));
    const resolveProduct = vi.spyOn(resolveProductUseCase, 'resolveProduct');

    await expect(pocketUseCase.offerCard(link)).rejects.toThrow('db');
    expect(resolveProduct).not.toHaveBeenCalled();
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

  it('is present with the stored ids, without resolving the product', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());

    expect(await pocketUseCase.offerCard(link)).toEqual({ status: 'present', productId: 'game.dot', cardId: 'loyalty' });
    expect(resolveProductUseCase.resolveProduct).not.toHaveBeenCalled();
  });

  it.each(['game', 'Game.DOT'])('is present for the link product id %s', async productId => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());

    expect(await pocketUseCase.offerCard({ productId, cardId: 'loyalty' })).toEqual({
      status: 'present',
      productId: 'game.dot',
      cardId: 'loyalty',
    });
  });

  it('rejects when the TLD cannot be read', async () => {
    vi.spyOn(dotNsUseCase, 'getActiveTld').mockRejectedValue(new Error('rpc down'));

    await expect(pocketUseCase.offerCard(link)).rejects.toThrow('rpc down');
    expect(resolveProductUseCase.resolveProduct).not.toHaveBeenCalled();
  });

  it('offers a card another product holds under the same id', async () => {
    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());

    expect((await pocketUseCase.offerCard(link)).status).toBe('offered');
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

  it('keeps the approved face as the front', async () => {
    const offer = offerOf(await pocketUseCase.offerCard(link));

    await pocketUseCase.addCard(offer);

    expect(await keptFace('front')).toEqual(offer.face);
  });

  it('keeps the faces of a card already in the collection', async () => {
    const offer = offerOf(await pocketUseCase.offerCard(link));
    const drawn = textFace('Ten stamps');

    await pocketUseCase.addCard(offer);
    await lastValueFrom(pocketUseCase.keepFaces(frontKey, of(drawn)), { defaultValue: undefined });
    await pocketUseCase.addCard(offer);

    expect(await keptFace('front')).toEqual(drawn);
  });
});

describe('pocketUseCase.keepFaces', () => {
  // Call it after the test's last Dexie call: Dexie schedules its work with `setTimeout`.
  function fakeTimersAfterDexie() {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
  }

  it('writes the first face at once', async () => {
    await pocketUseCase.addCard(offerOf(await pocketUseCase.offerCard(link)));
    const faces = new Subject<RendererNode>();
    const subscription = pocketUseCase.keepFaces(frontKey, faces).subscribe();
    const drawn = textFace('Ten stamps');

    faces.next(drawn);

    await vi.waitFor(async () => expect(await keptFace('front')).toEqual(drawn));
    subscription.unsubscribe();
  });

  it('writes at most every 2 s, the newest face', async () => {
    fakeTimersAfterDexie();
    const keepFace = vi.spyOn(pocketRepository, 'keepFace').mockResolvedValue();
    const faces = new Subject<RendererNode>();
    const subscription = pocketUseCase.keepFaces(frontKey, faces).subscribe();
    const [a, b, c] = [textFace('A'), textFace('B'), textFace('C')];

    faces.next(a);
    faces.next(b);
    faces.next(c);

    expect(keepFace.mock.calls).toEqual([[keptRow(a)]]);

    await vi.advanceTimersByTimeAsync(2000);

    expect(keepFace.mock.calls).toEqual([[keptRow(a)], [keptRow(c)]]);
    subscription.unsubscribe();
  });

  it('writes the pending face once the faces complete', async () => {
    fakeTimersAfterDexie();
    const keepFace = vi.spyOn(pocketRepository, 'keepFace').mockResolvedValue();
    const faces = new Subject<RendererNode>();
    let complete = false;
    pocketUseCase.keepFaces(frontKey, faces).subscribe({ complete: () => (complete = true) });
    const [a, b] = [textFace('A'), textFace('B')];

    faces.next(a);
    faces.next(b);
    faces.complete();
    await vi.advanceTimersByTimeAsync(2000);

    expect(keepFace.mock.calls).toEqual([[keptRow(a)], [keptRow(b)]]);
    await vi.waitFor(() => expect(complete).toBe(true));
  });

  it('writes nothing for a card not in the collection', async () => {
    const faces = new Subject<RendererNode>();
    const written = lastValueFrom(pocketUseCase.keepFaces({ productId: 'game.dot', cardId: 'absent', side: 'front' }, faces), {
      defaultValue: undefined,
    });

    faces.next(textFace('Ten stamps'));
    faces.complete();
    await written;

    expect(await database.pocketFaces.count()).toBe(0);
  });

  it('goes on after a failed write', async () => {
    fakeTimersAfterDexie();
    const keepFace = vi.spyOn(pocketRepository, 'keepFace').mockRejectedValueOnce(new Error('disk full')).mockResolvedValue();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const faces = new Subject<RendererNode>();
    let failed = false;
    const subscription = pocketUseCase.keepFaces(frontKey, faces).subscribe({ error: () => (failed = true) });

    faces.next(textFace('A'));
    faces.next(textFace('B'));
    await vi.advanceTimersByTimeAsync(2000);

    expect(keepFace).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[pocket\]/), expect.anything());
    expect(failed).toBe(false);
    subscription.unsubscribe();
  });
});

describe('pocketUseCase.removeCard', () => {
  it('resolves when the card is absent', async () => {
    await expect(pocketUseCase.removeCard({ productId: 'game.dot', cardId: 'loyalty' })).resolves.toBeUndefined();
  });

  it("leaves another product's card with the same id", async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());
    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 }, new Uint8Array());

    await pocketUseCase.removeCard({ productId: 'game.dot', cardId: 'loyalty' });

    expect(await database.pocketCards.toArray()).toEqual([{ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 }]);
  });

  it('normalises the card id before removing', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());

    await pocketUseCase.removeCard({ productId: 'game.dot', cardId: ' loyalty ' });

    expect(await database.pocketCards.toArray()).toEqual([]);
  });

  it('discards both faces of the card', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array([1]));
    await pocketRepository.keepFace({ ...link, side: 'back', face: new Uint8Array([2]), keptAt: 2 });
    expect(await database.pocketFaces.count()).toBe(2);

    await pocketUseCase.removeCard(link);

    expect(await database.pocketFaces.count()).toBe(0);
  });
});

describe('pocketUseCase.clearCollection', () => {
  it('empties the collection of every product', async () => {
    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());
    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 }, new Uint8Array());

    await pocketUseCase.clearCollection();

    for (const productId of ['game.dot', 'other.dot']) {
      expect(await firstValueFrom(pocketUseCase.watchProductCards(productId))).toEqual([]);
    }
  });

  it('discards every kept face', async () => {
    for (const productId of ['game.dot', 'other.dot']) {
      await pocketRepository.addCard({ productId, cardId: 'loyalty', addedAt: 1 }, new Uint8Array([1]));
      await pocketRepository.keepFace({ productId, cardId: 'loyalty', side: 'back', face: new Uint8Array([2]), keptAt: 2 });
    }
    expect(await database.pocketFaces.count()).toBe(4);

    await pocketUseCase.clearCollection();

    expect(await database.pocketFaces.count()).toBe(0);
  });
});

describe('pocketUseCase.watchProductCards', () => {
  it("emits the product's cards and ignores another product's changes", async () => {
    const emissions: PocketCardEntry[][] = [];
    const subscription = pocketUseCase.watchProductCards('game.dot').subscribe(cards => emissions.push(cards));

    await vi.waitFor(() => expect(emissions).toEqual([[]]));

    await pocketRepository.addCard({ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }, new Uint8Array());
    await vi.waitFor(() => expect(emissions).toHaveLength(2));
    expect(emissions[1]).toEqual([{ productId: 'game.dot', cardId: 'loyalty', addedAt: 1 }]);

    await pocketRepository.addCard({ productId: 'other.dot', cardId: 'loyalty', addedAt: 2 }, new Uint8Array());
    await firstValueFrom(pocketCardsResource.read$({}).pipe(filter(entries => entries.length === 2)));

    expect(emissions).toHaveLength(2);
    subscription.unsubscribe();
  });
});

describe('pocketUseCase.previewFace', () => {
  const url = 'http://localhost:4000/face.json';

  function fetchedBytes(text: string) {
    return () => Promise.resolve({ status: 'fetched' as const, bytes: new TextEncoder().encode(text) });
  }

  it('parses a face file', async () => {
    const fetchFaceFile = vi.fn(fetchedBytes(FACE_JSON));

    const result = await pocketUseCase.previewFace(url, fetchFaceFile);

    expect(result.status).toBe('parsed');
    expect(result.status === 'parsed' && result.face.tag).toBe('Text');
    expect(fetchFaceFile).toHaveBeenCalledWith(url);
  });

  it('says a face file could not be fetched', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await pocketUseCase.previewFace(url, () => Promise.reject(new Error('offline')));

    expect(result).toEqual({ status: 'fetch-failed' });
    expect(warn).toHaveBeenCalledWith('[pocket] face preview fetch failed', expect.objectContaining({ url }));
  });

  it('says a face file is too large', async () => {
    const result = await pocketUseCase.previewFace(url, () => Promise.resolve({ status: 'too-large' as const }));

    expect(result).toEqual({ status: 'too-large' });
  });

  it('says a file is not a face', async () => {
    const result = await pocketUseCase.previewFace(url, fetchedBytes('{"tag":"Nope"}'));

    expect(result).toEqual({ status: 'invalid-face' });
  });
});
