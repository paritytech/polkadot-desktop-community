import { of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { pocketRepository } from './repository';
import { type PocketCardEntry } from './types';

export const pocketCardsResource = createStreamResource({ key: () => 'pocket-cards' })
  .subscribe<PocketCardEntry[]>(() => pocketRepository.subscribeToAll())
  .mock(() => of([]))
  .cache<PocketCardEntry[]>({
    initial: [],
    map(_, entries) {
      return entries;
    },
  })
  .build();
