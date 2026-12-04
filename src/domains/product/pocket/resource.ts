import { type RendererNode } from '@parity/truapi';
import { map, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { pocketRepository } from './repository';
import { pocketService } from './service';
import { type PocketCardEntry, type PocketFaceKey } from './types';

export const pocketCardsResource = createStreamResource({ key: () => 'pocket-cards' })
  .subscribe<PocketCardEntry[]>(() =>
    pocketRepository.subscribeToAll().pipe(map(entries => pocketService.inCollectionOrder(entries))),
  )
  .mock(() => of([]))
  .cache<PocketCardEntry[]>({
    initial: [],
    map(_, entries) {
      return entries;
    },
  })
  .build();

export const pocketFaceResource = createStreamResource<PocketFaceKey>({
  key: ({ productId, cardId, side }) => JSON.stringify([productId, cardId, side]),
})
  .subscribe<RendererNode | null>(key =>
    pocketRepository.subscribeToFace(key).pipe(
      map(row => {
        if (!row) return null;

        const face = pocketService.decodeFace(row.face);
        if (!face) console.warn('[pocket] kept face does not decode', key);

        return face;
      }),
    ),
  )
  .mock(() => of(null))
  .build();
