import { useAction } from '@/shared/hooks';

import { pocketUseCase } from './pocket';

/** Adds an offered card to the user's Pocket collection. */
export const useAddPocketCard = () => useAction(pocketUseCase.addCard);

/** Removes a card from the user's Pocket collection. */
export const useRemovePocketCard = () => useAction(pocketUseCase.removeCard);

/** Fetches a face file from a URL and checks it as a developer face preview. */
export const usePreviewPocketFace = () => useAction(pocketUseCase.previewFace);
