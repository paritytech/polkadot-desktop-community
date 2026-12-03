import { useCallback } from 'react';

import { useAction } from '@/shared/hooks';

import { favoritesUseCase } from './favorites';

export const useAddToFavorites = () => {
  const { run, pending, status } = useAction(({ itemId }: { itemId: string }) => favoritesUseCase.addToFavorites(itemId));
  const addToFavorites = useCallback((itemId: string) => run({ itemId }), [run]);
  return { addToFavorites, pending, status };
};

export const useRemoveFromFavorites = () => {
  const { run, pending, status } = useAction(({ itemId }: { itemId: string }) => favoritesUseCase.removeFromFavorites(itemId));
  const removeFromFavorites = useCallback((itemId: string) => run({ itemId }), [run]);
  return { removeFromFavorites, pending, status };
};
