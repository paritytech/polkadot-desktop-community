import { type RendererNode } from '@parity/truapi';
import { describe, expect, it } from 'vitest';

import { type WorkerExecutable } from '../product/manifest/types';

import { pocketService } from './service';

function makeWorker(overrides: Partial<WorkerExecutable> = {}): WorkerExecutable {
  return {
    kind: 'worker',
    identifier: 'worker.game.dot',
    contenthash: '0xworker',
    appVersion: [1, 0, 0],
    entrypoint: 'index.js',
    includes: { chat: false, pocket: true },
    ...overrides,
  };
}

function card(id: string, title = 'Card') {
  return { id, title, preview: 'preview.json' };
}

function workerWithCards(...cards: unknown[]): WorkerExecutable {
  return makeWorker({ pocket: { cards } });
}

describe('cardDefinitionOf', () => {
  const worker = workerWithCards(card('loyalty'), card('ticket'));

  it('returns the definition with the id', () => {
    expect(pocketService.cardDefinitionOf(worker, 'ticket')).toEqual(card('ticket'));
  });

  it('returns null for an id the worker does not declare', () => {
    expect(pocketService.cardDefinitionOf(worker, 'coupon')).toBeNull();
  });

  it('returns null for no worker', () => {
    expect(pocketService.cardDefinitionOf(null, 'ticket')).toBeNull();
  });
});

describe('pocketCardsOf', () => {
  it('returns no cards for no worker', () => {
    expect(pocketService.pocketCardsOf(null)).toEqual([]);
  });

  it('returns no cards when the worker does not include pocket, even with a valid section', () => {
    const worker = makeWorker({ includes: { chat: false, pocket: false }, pocket: { cards: [card('loyalty')] } });

    expect(pocketService.pocketCardsOf(worker)).toEqual([]);
  });

  it('returns no cards when the section is absent', () => {
    expect(pocketService.pocketCardsOf(makeWorker())).toEqual([]);
  });

  it('returns the definitions of a valid section, keeping back and startsCovered', () => {
    const worker = workerWithCards(card('loyalty'), { ...card('ticket'), back: 'back.json', startsCovered: true });

    expect(pocketService.pocketCardsOf(worker)).toEqual([
      card('loyalty'),
      { ...card('ticket'), back: 'back.json', startsCovered: true },
    ]);
  });

  it('returns no cards when one definition lacks a title', () => {
    const worker = workerWithCards(card('loyalty'), { id: 'ticket', preview: 'preview.json' });

    expect(pocketService.pocketCardsOf(worker)).toEqual([]);
  });

  it('returns no cards when back is empty', () => {
    expect(pocketService.pocketCardsOf(workerWithCards({ ...card('loyalty'), back: '' }))).toEqual([]);
  });

  it('returns no cards when startsCovered is not a boolean', () => {
    expect(pocketService.pocketCardsOf(workerWithCards({ ...card('loyalty'), startsCovered: 'yes' }))).toEqual([]);
  });

  it('returns no cards when cards is not an array', () => {
    expect(pocketService.pocketCardsOf(makeWorker({ pocket: { cards: card('loyalty') } }))).toEqual([]);
  });

  it('trims and NFC-normalises ids', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card(' cafe\u0301 ')))).toEqual([
      { ...card(' cafe\u0301 '), id: 'caf\u00E9' },
    ]);
  });

  it('returns no cards for an id that is empty after trimming', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty'), card('   ')))).toEqual([]);
  });

  it('returns no cards for an id over 256 UTF-8 bytes', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('a'.repeat(257))))).toEqual([]);
  });

  it.each(['\u00AD', '\u200D', '\u2060', '\uFE0F', '\u00A0', '\u0007', '\u202E', '\u{E0041}'])(
    'returns no cards for an id holding %j',
    character => {
      expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty'), card(`gift${character}card`)))).toEqual([]);
    },
  );

  it('accepts an id with an ASCII space', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('gift card')))).toEqual([card('gift card')]);
  });

  it('accepts an id of exactly 256 bytes', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('a'.repeat(256))))).toEqual([card('a'.repeat(256))]);
  });

  it('returns no cards when two ids repeat after normalisation', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('caf\u00E9'), card('cafe\u0301')))).toEqual([]);
  });

  it('trims a title', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', ' Loyalty ')))).toEqual([card('loyalty', 'Loyalty')]);
  });

  it('NFC-normalises a title', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', 'cafe\u0301')))).toEqual([card('loyalty', 'caf\u00E9')]);
  });

  it('accepts an empty title', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', '')))).toEqual([card('loyalty', '')]);
  });

  it('accepts a title holding a zero-width joiner, which only an id rejects', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', 'gift\u200Dcard')))).toEqual([
      card('loyalty', 'gift\u200Dcard'),
    ]);
  });

  it('returns no cards when one title holds a display-unsafe character', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty'), card('ticket', 'gift\u202Ecard')))).toEqual([]);
  });

  it('returns no cards when one title is over 256 UTF-8 bytes', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty'), card('ticket', 'a'.repeat(257))))).toEqual([]);
  });

  it('returns no cards when NFC pushes a title over 256 UTF-8 bytes', () => {
    // U+0344 is 2 bytes and composes to U+0308 U+0301, which is 4.
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', '\u0344'.repeat(100))))).toEqual([]);
  });

  it('keeps a leading U+FEFF in a title, as Rust trim does, and then screens it out', () => {
    expect(pocketService.pocketCardsOf(workerWithCards(card('loyalty', '\uFEFFLoyalty')))).toEqual([]);
  });

  it('screens a title with a long inner run of spaces in linear time', () => {
    const start = performance.now();
    const cards = pocketService.pocketCardsOf(workerWithCards(card('loyalty', `a${' '.repeat(100_000)}b`)));
    const elapsed = performance.now() - start;

    expect(cards).toEqual([]);
    expect(elapsed).toBeLessThan(500);
  });
});

describe('parsePocketLink', () => {
  const addLink = { action: 'add', productId: 'game.dot', cardId: 'loyalty' };

  it.each([
    'polkadotapp://pocket/add?product=game.dot&card=loyalty',
    'polkadot://pocket/add?product=game.dot&card=loyalty',
    'polkadotapp://pocket/open?product=game.dot&card=loyalty',
  ])('reads %s as an add link', url => {
    expect(pocketService.parsePocketLink(url)).toEqual(addLink);
  });

  it('reads an upper-case host and a trailing slash as an add link', () => {
    expect(pocketService.parsePocketLink('polkadotapp://POCKET/add/?product=game.dot&card=loyalty')).toEqual(addLink);
  });

  it('trims and NFC-normalises the card parameter', () => {
    expect(pocketService.parsePocketLink('polkadotapp://pocket/add?product=game.dot&card=%20cafe%CC%81')).toEqual({
      action: 'add',
      productId: 'game.dot',
      cardId: 'caf\u00E9',
    });
  });

  it.each([
    'polkadotapp://pocket/open?product=game.dot',
    'polkadotapp://pocket/remove',
    'polkadotapp://pocket/add?card=loyalty',
    'polkadotapp://pocket/add?product=game.dot',
    'polkadotapp://pocket/add?product=game.dot&card=%E2%80%8D',
    'polkadotapp://pocket/add?product=game.dot&card=gift%E2%80%AEcard',
    `polkadotapp://pocket/add?product=game.dot&card=${'a'.repeat(257)}`,
  ])('reads %s as unsupported', url => {
    expect(pocketService.parsePocketLink(url)).toEqual({ action: 'unsupported' });
  });

  it.each([
    'polkadotapp://pocket',
    'polkadotapp://pocket/',
    'polkadotapp://POCKET',
    'polkadot://pocket',
    'polkadotapp://pocket?product=game.dot&card=loyalty',
    'polkadot://pocket/',
    'polkadot://pocket?product=game.dot&card=loyalty',
  ])('reads %s as the collection link', url => {
    expect(pocketService.parsePocketLink(url)).toEqual({ action: 'collection' });
  });

  it.each(['polkadot://game.dot/pocket/add', 'https://pocket/add', 'polkadotapp://pair?x=1', 'not a url'])(
    'returns null for %s',
    url => {
      expect(pocketService.parsePocketLink(url)).toBeNull();
    },
  );
});

describe('isDroppedPolkadotAppUrl', () => {
  it.each([
    'polkadotapp://game.dot/x',
    'PolkadotApp://game.dot/x',
    'POLKADOTAPP://game.dot/x',
    '  PolkadotApp://game.dot/x',
    'polkadotapp://pair?x=1',
    'polkadot\tapp://game.dot/x',
    '\u0001polkadotapp://game.dot/x',
    'polkadotapp\n://game.dot/x',
  ])('drops %j', url => {
    expect(pocketService.isDroppedPolkadotAppUrl(url)).toBe(true);
  });

  it.each([
    'polkadotapp://pocket/add?product=game.dot&card=loyalty',
    'PolkadotApp://pocket/add?product=game.dot&card=loyalty',
    'polkadotapp://pocket/remove',
    'polkadot://game.dot/x',
    'polkadot://pair?x=1',
    'https://game.dot/x',
  ])('keeps %s', url => {
    expect(pocketService.isDroppedPolkadotAppUrl(url)).toBe(false);
  });
});

describe('normalizeCardId', () => {
  it('trims the id', () => {
    expect(pocketService.normalizeCardId(' loyalty ')).toBe('loyalty');
  });

  it('NFC-normalises the id', () => {
    expect(pocketService.normalizeCardId('cafe\u0301')).toBe('caf\u00E9');
  });

  it('rejects an id holding an unsafe character', () => {
    expect(pocketService.normalizeCardId('\u200D')).toBeNull();
  });

  it('trims Unicode White_Space, as the core does', () => {
    expect(pocketService.normalizeCardId('loyalty\u0085')).toBe('loyalty');
  });

  it('trims an id with a long inner run of spaces in linear time', () => {
    const start = performance.now();
    const id = pocketService.normalizeCardId(`a${' '.repeat(100_000)}b`);
    const elapsed = performance.now() - start;

    expect(id).toBeNull();
    // A quadratic trim takes seconds on this input and the linear one about 1 ms, so the bound has wide margin.
    expect(elapsed).toBeLessThan(500);
  });

  it('parses a link path with many inner slashes in linear time', () => {
    const start = performance.now();
    const link = pocketService.parsePocketLink(`polkadotapp://pocket/a${'/'.repeat(100_000)}b?product=game.dot&card=loyalty`);
    const elapsed = performance.now() - start;

    expect(link).toEqual({ action: 'unsupported' });
    expect(elapsed).toBeLessThan(500);
  });

  it('keeps a leading U+FEFF, which is not White_Space, and so rejects the id', () => {
    expect(pocketService.normalizeCardId('\uFEFFloyalty')).toBeNull();
  });
});

describe('inCollectionOrder', () => {
  it('orders the cards by when they were added, oldest first', () => {
    const entries = [
      { productId: 'a.dot', cardId: 'c', addedAt: 3 },
      { productId: 'a.dot', cardId: 'a', addedAt: 1 },
      { productId: 'a.dot', cardId: 'b', addedAt: 2 },
    ];

    expect(pocketService.inCollectionOrder(entries).map(entry => entry.cardId)).toEqual(['a', 'b', 'c']);
  });

  it('keeps the given order for cards added at the same time', () => {
    const entries = [
      { productId: 'a.dot', cardId: 'x', addedAt: 1 },
      { productId: 'b.dot', cardId: 'y', addedAt: 1 },
      { productId: 'a.dot', cardId: 'z', addedAt: 1 },
    ];

    expect(pocketService.inCollectionOrder(entries).map(entry => entry.cardId)).toEqual(['x', 'y', 'z']);
  });

  it('leaves its input untouched', () => {
    const entries = [
      { productId: 'a.dot', cardId: 'b', addedAt: 2 },
      { productId: 'a.dot', cardId: 'a', addedAt: 1 },
    ];

    pocketService.inCollectionOrder(entries);

    expect(entries.map(entry => entry.cardId)).toEqual(['b', 'a']);
  });
});

describe('pocketService.encodeFace and decodeFace', () => {
  it('round-trips a face', () => {
    const face: RendererNode = {
      tag: 'Text',
      value: { modifiers: [], props: {}, children: [{ tag: 'String', value: { text: 'Loyalty' } }] },
    };

    expect(pocketService.decodeFace(pocketService.encodeFace(face))).toEqual(face);
  });

  it('reads bytes that are not a face as null', () => {
    expect(pocketService.decodeFace(new Uint8Array([0xff]))).toBeNull();
    expect(pocketService.decodeFace(new Uint8Array())).toBeNull();
  });
});
