import { type RendererNode } from '@parity/truapi';
import { type Observable, distinctUntilChanged, firstValueFrom, map } from 'rxjs';

import { environmentUseCase } from '@/domains/application';
import { pocketRepository } from '../pocket/repository';
import { pocketCardsResource } from '../pocket/resource';
import { parsePocketCardFace } from '../pocket/schemas';
import { pocketService } from '../pocket/service';
import { type PocketCardEntry, type PocketCardOffer, type PocketCardOfferOutcome } from '../pocket/types';
import { executableArchiveResource } from '../product/manifest/resource';
import { manifestService } from '../product/manifest/service';
import { type Product } from '../product/types';

import { resolveProductUseCase } from './resolve';

/** Checks an add link against the product's worker manifest and the collection, and decodes the card's preview face. */
async function offerCard(link: { productId: string; cardId: string }): Promise<PocketCardOfferOutcome> {
  const product = await resolveProductUseCase.resolveProduct(link.productId).catch((error: unknown) => {
    console.warn('[pocket] product resolution failed', { productId: link.productId, error });

    return null;
  });
  if (!product) return { status: 'unknown-product' };

  const definitions = pocketService.pocketCardsOf(product.executables.worker ?? null);
  if (definitions.length === 0) return { status: 'no-cards', productName: product.displayName };

  const definition = definitions.find(candidate => candidate.id === link.cardId);
  if (!definition) return { status: 'unknown-card', productName: product.displayName, cardId: link.cardId };

  const collection = await firstValueFrom(pocketCardsResource.read$({}));
  if (collection.some(entry => entry.productId === product.baseName && entry.cardId === definition.id)) {
    return { status: 'present' };
  }

  const face = await readPreview(product, definition.preview);
  if (!face) return { status: 'preview-unavailable' };

  return { status: 'offered', offer: { product, definition, face } };
}

// `kind: 'worker'`: the worker's archive is the one that carries its bytes in the renderer (see `rendererUseCase`).
async function readPreview(product: Product, path: string): Promise<RendererNode | null> {
  try {
    const { ipfsGatewayUrl } = await environmentUseCase.getActive();
    const content = await firstValueFrom(executableArchiveResource.read$({ product, kind: 'worker', ipfsGatewayUrl }));
    const bytes = content ? manifestService.lookupArchiveFile(content.archive.files, path) : undefined;

    return bytes ? parsePocketCardFace(bytes) : null;
  } catch (error) {
    console.warn('[pocket] preview read failed', { productId: product.baseName, path, error });

    return null;
  }
}

/**
 * Adds an offered card to the collection. The offer is the invariant's proof: only `offerCard` produces a
 * `PocketCardOffer`, after checking that the product's worker manifest declares the card, so no product is resolved
 * again here. A card already in the collection keeps its original `addedAt`.
 */
async function addCard(offer: PocketCardOffer): Promise<void> {
  await pocketRepository.addCard({ productId: offer.product.baseName, cardId: offer.definition.id, addedAt: Date.now() });
}

/** Removes a card from the collection. The id is normalised as stored ids are; an id no card can have writes nothing. */
async function removeCard(params: { productId: string; cardId: string }): Promise<void> {
  const cardId = pocketService.normalizeCardId(params.cardId);
  if (cardId === null) return;

  await pocketRepository.removeCard(params.productId, cardId);
}

/** Empties the whole collection, for the logout: the collection belongs to the signed-in session. */
async function clearCollection(): Promise<void> {
  await pocketRepository.clearAll();
}

/** The product's cards in the collection; emits again only when that product's card ids change. */
function watchProductCards(productId: string): Observable<PocketCardEntry[]> {
  return pocketCardsResource.read$({}).pipe(
    map(entries => entries.filter(entry => entry.productId === productId)),
    distinctUntilChanged(sameCardIds),
  );
}

function sameCardIds(previous: PocketCardEntry[], next: PocketCardEntry[]): boolean {
  return previous.length === next.length && previous.every((entry, index) => entry.cardId === next[index]?.cardId);
}

export const pocketUseCase = {
  offerCard,
  addCard,
  removeCard,
  clearCollection,
  watchProductCards,
};
