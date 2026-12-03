import { useRead } from '@/shared/hooks';

import { pocketCardsResource } from './resource';

/** The user's Pocket collection, live, in the order cards were added. */
export const usePocketCards = () => {
  return useRead(pocketCardsResource, {
    params: {},
    defaultValue: [],
  });
};
