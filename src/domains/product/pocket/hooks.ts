import { type RendererNode } from '@parity/truapi';

import { useRead } from '@/shared/hooks';

import { pocketCardsResource, pocketFaceResource } from './resource';
import { type PocketFaceKey } from './types';

// Typed so `useRead` infers `RendererNode | null` from the default rather than `null`.
const NO_FACE: RendererNode | null = null;

/** The user's Pocket collection, live, in the order cards were added. */
export const usePocketCards = () => {
  return useRead(pocketCardsResource, {
    params: {},
    defaultValue: [],
  });
};

/** The side's kept face, live, or `null` when none is kept. */
export const useKeptPocketFace = (key: PocketFaceKey) => {
  return useRead(pocketFaceResource, {
    params: key,
    defaultValue: NO_FACE,
  });
};
