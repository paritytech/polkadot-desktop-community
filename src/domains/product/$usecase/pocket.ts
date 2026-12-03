import { RendererNode } from '@parity/truapi';
import {
  type Observable,
  EMPTY,
  asyncScheduler,
  catchError,
  concatMap,
  defer,
  distinctUntilChanged,
  firstValueFrom,
  map,
  throttleTime,
} from 'rxjs';

import { environmentUseCase } from '@/domains/application';
import { dotNsService } from '../dotns/service';
import { pocketGateway } from '../pocket/gateway';
import { pocketRepository } from '../pocket/repository';
import { pocketCardsResource } from '../pocket/resource';
import { pocketService } from '../pocket/service';
import {
  type PocketCardEntry,
  type PocketCardOffer,
  type PocketCardOfferOutcome,
  type PocketFaceKey,
  type PocketFacePreviewResult,
} from '../pocket/types';
import { executableArchiveResource } from '../product/manifest/resource';
import { manifestService } from '../product/manifest/service';
import { type Product } from '../product/types';

import { dotNsUseCase } from './dotns';
import { resolveProductUseCase } from './resolve';

// The core's `FACE_WRITE_INTERVAL` (host-rust-core, `rust/crates/truapi/src/pocket_cards.rs`): desktop keeps faces at
// the native hosts' cadence.
const FACE_WRITE_INTERVAL_MS = 2000;

/**
 * Checks an add link against the collection, then the product's worker manifest, and decodes the card's preview face.
 * Presence is checked first, against the stored ids, so a card in the collection opens without resolving its product;
 * the link's card id arrives screened by `pocketService.parsePocketLink`.
 */
async function offerCard(link: { productId: string; cardId: string }): Promise<PocketCardOfferOutcome> {
  const productId = dotNsService.baseNameOf(link.productId, await dotNsUseCase.getActiveTld());
  const collection = await firstValueFrom(pocketCardsResource.read$({}));
  if (collection.some(entry => entry.productId === productId && entry.cardId === link.cardId)) {
    return { status: 'present', productId, cardId: link.cardId };
  }

  const product = await resolveProductUseCase.resolveProduct(link.productId).catch((error: unknown) => {
    console.warn('[pocket] product resolution failed', { productId: link.productId, error });

    return null;
  });
  if (!product) return { status: 'unknown-product' };

  const definitions = pocketService.pocketCardsOf(product.executables.worker ?? null);
  if (definitions.length === 0) return { status: 'no-cards', productName: product.displayName };

  const definition = pocketService.cardDefinitionOf(product.executables.worker ?? null, link.cardId);
  if (!definition) return { status: 'unknown-card', productName: product.displayName, cardId: link.cardId };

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

    return bytes ? parsePreviewFace(bytes) : null;
  } catch (error) {
    console.warn('[pocket] preview read failed', { productId: product.baseName, path, error });

    return null;
  }
}

// The RFC ships a preview as JSON. `@parity/truapi-host` 0.33 exports no face reader to web hosts (the core's
// `parse_renderer_node_json` reaches native hosts only), so the codec's encode/decode round trip is the validator:
// it rejects unknown tags and malformed structure. It also coerces primitives (`scale-ts` hands a number where a string
// belongs to `TextEncoder`), so a valid face comes back normalised rather than verbatim. TODO(pocket): call the core's reader when truapi-host exports it.
function parsePreviewFace(bytes: Uint8Array): RendererNode | null {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the codec's encoder is the validator: it throws on any value it cannot encode as a RendererNode
    return RendererNode.dec(RendererNode.enc(value as RendererNode));
  } catch {
    return null;
  }
}

/**
 * Fetches a face file from a URL and parses it, for the developer face preview: the face, or why there is none. A
 * development tool that writes nothing: it touches neither the collection nor the kept faces.
 */
async function previewFace(url: string, fetchFaceFile = pocketGateway.fetchFaceFile): Promise<PocketFacePreviewResult> {
  const fetched = await fetchFaceFile(url).catch((error: unknown) => {
    console.warn('[pocket] face preview fetch failed', { url, error });

    return null;
  });
  if (!fetched) return { status: 'fetch-failed' };
  if (fetched.status === 'too-large') return fetched;

  const face = parsePreviewFace(fetched.bytes);

  return face ? { status: 'parsed', face } : { status: 'invalid-face' };
}

/**
 * Adds an offered card to the collection. The offer is the invariant's proof: only `offerCard` produces a
 * `PocketCardOffer`, after checking that the product's worker manifest declares the card, so no product is resolved
 * again here. The approved face is kept as the card's front. A card already in the collection keeps its original
 * `addedAt` and its kept faces.
 */
async function addCard(offer: PocketCardOffer): Promise<void> {
  await pocketRepository.addCard(
    { productId: offer.product.baseName, cardId: offer.definition.id, addedAt: Date.now() },
    pocketService.encodeFace(offer.face),
  );
}

/**
 * Keeps the faces drawn for one side of a card: the first face at once, then at most one write every 2 s with the
 * newest face, and the pending face once `faces` completes. A face for a card not in the collection writes nothing. A
 * failed write is logged and the next face is written as usual. The observable completes after the last write.
 */
function keepFaces(key: PocketFaceKey, faces: Observable<RendererNode>): Observable<void> {
  return faces.pipe(
    throttleTime(FACE_WRITE_INTERVAL_MS, asyncScheduler, { leading: true, trailing: true }),
    concatMap(face => write(key, face)),
  );
}

function write(key: PocketFaceKey, face: RendererNode): Observable<void> {
  return defer(() => pocketRepository.keepFace({ ...key, face: pocketService.encodeFace(face), keptAt: Date.now() })).pipe(
    catchError((error: unknown) => {
      console.warn('[pocket] face write failed', { ...key, error });

      return EMPTY;
    }),
  );
}

/**
 * Removes a card from the collection, and its kept faces with it. The id is normalised as stored ids are; an id no card
 * can have writes nothing.
 */
async function removeCard(params: { productId: string; cardId: string }): Promise<void> {
  const cardId = pocketService.normalizeCardId(params.cardId);
  if (cardId === null) return;

  await pocketRepository.removeCard(params.productId, cardId);
}

/** Empties the whole collection and every card's kept faces, for the logout: the collection belongs to the signed-in session. */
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
  keepFaces,
  previewFace,
  removeCard,
  clearCollection,
  watchProductCards,
};
