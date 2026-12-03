import { type RendererNode } from '@parity/truapi';

import { type Product } from '../product/types';

import { type PocketCardDefinition } from './schemas';

/** A card in the user's collection: which product's card, and when it was added. */
export type PocketCardEntry = { productId: string; cardId: string; addedAt: number };

/**
 * A parsed Pocket link: an add link naming one product's card, the bare link naming the collection, or a Pocket URL
 * the host cannot serve.
 */
export type PocketLink =
  { action: 'add'; productId: string; cardId: string } | { action: 'collection' } | { action: 'unsupported' };

/** A card the user can be offered: its product, its definition and its decoded preview face. */
export type PocketCardOffer = { product: Product; definition: PocketCardDefinition; face: RendererNode };

/** The result of offering a card from an add link: the offer itself, or why there is none. */
export type PocketCardOfferOutcome =
  | { status: 'offered'; offer: PocketCardOffer }
  | { status: 'present' }
  | { status: 'unknown-product' }
  | { status: 'no-cards'; productName: string }
  | { status: 'unknown-card'; productName: string; cardId: string }
  | { status: 'preview-unavailable' };
