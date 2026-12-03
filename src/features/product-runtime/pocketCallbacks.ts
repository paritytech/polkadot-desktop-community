import { type GenericError, type HostPocketListSubscribeItem, type Result } from '@parity/truapi';
import { type PocketPlatform } from '@parity/truapi-host';
import { err, ok } from 'neverthrow';
import { catchError, map, of } from 'rxjs';

import { observableToAsyncIterable } from '@/shared/rxstate';
import { pocketUseCase } from '@/domains/product';

type PocketCallbacks = { pocket: Required<PocketPlatform> };

type PocketCardsItem = Result<HostPocketListSubscribeItem, GenericError>;

/**
 * The core's Pocket capability, served from the host, which owns the user's collection.
 *
 * Every card is reported as not privileged: desktop pins no card of its own, so a product may remove any of its cards.
 * The core's `productId` for a worker is the product's base name, the id the collection stores (inferred from
 * `productWorkersUseCase` creating the worker's provider with `productId: baseName`).
 */
export function createPocketCallbacks(): PocketCallbacks {
  return {
    pocket: {
      // `observableToAsyncIterable` ends silently on a source error, so the error item is produced upstream.
      subscribePocketCards: product =>
        observableToAsyncIterable(
          pocketUseCase.watchProductCards(product.productId).pipe(
            map((entries): PocketCardsItem => ok({ cards: entries.map(entry => ({ cardId: entry.cardId, privileged: false })) })),
            catchError((reason: unknown) => of<PocketCardsItem>(err({ reason: String(reason) }))),
          ),
        ),

      removePocketCard: async (product, request) => {
        try {
          await pocketUseCase.removeCard({ productId: product.productId, cardId: request.cardId });
        } catch (reason) {
          throw { tag: 'Unknown', value: { reason: String(reason) } };
        }
      },
    },
  };
}
