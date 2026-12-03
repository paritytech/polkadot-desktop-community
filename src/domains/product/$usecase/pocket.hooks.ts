import { useAction } from '@/shared/hooks';

import { pocketUseCase } from './pocket';

/** Adds an offered card to the user's Pocket collection. */
export const useAddPocketCard = () => useAction(pocketUseCase.addCard);
