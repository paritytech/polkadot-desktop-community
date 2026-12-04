import { type RendererNode } from '@parity/truapi';

import { type Product } from '../product/types';

import { type PocketCardDefinition } from './schemas';

/** A card in the user's collection: which product's card, and when it was added. */
export type PocketCardEntry = { productId: string; cardId: string; addedAt: number };

/**
 * A parsed Pocket link: an add or an open link naming one product's card, the bare link naming the collection, or a
 * Pocket URL the host cannot serve. The RFC makes an add link and an open link act alike: a card in the collection is
 * opened, and any other card is offered.
 */
export type PocketLink =
  { action: 'add'; productId: string; cardId: string } | { action: 'collection' } | { action: 'unsupported' };

/** A card the user can be offered: its product, its definition and its decoded preview face. */
export type PocketCardOffer = { product: Product; definition: PocketCardDefinition; face: RendererNode };

/** The result of offering a card from an add link: the offer itself, or why there is none. */
export type PocketCardOfferOutcome =
  | { status: 'offered'; offer: PocketCardOffer }
  | { status: 'present'; productId: string; cardId: string }
  | { status: 'unknown-product' }
  | { status: 'no-cards'; productName: string }
  | { status: 'unknown-card'; productName: string; cardId: string }
  | { status: 'preview-unavailable' };

/** The side of a card a face shows. */
export type PocketCardSide = 'front' | 'back';

/** Which face of which card of which product: the key a kept face is stored under. */
export type PocketFaceKey = { productId: string; cardId: string; side: PocketCardSide };

/** The result of fetching and parsing a face file: the face, or why there is none. */
export type PocketFacePreviewResult =
  { status: 'parsed'; face: RendererNode } | { status: 'fetch-failed' } | { status: 'too-large' } | { status: 'invalid-face' };
