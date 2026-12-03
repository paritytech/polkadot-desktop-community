import { useRxState } from '@/shared/rxstate';
import { addToFavoritesDialogOpen, closeAddToFavoritesDialog } from '../state/addToFavoritesDialog';

import { AddToFavoritesDialog } from './AddToFavoritesDialog';

// Sole owner of the Add-to-Favorites dialog. The dialog mounts per open, so its
// per-session state (search query, the already-favourite snapshot) resets without
// an effect to do it.
export const AddToFavoritesDialogHost = () => {
  const [isOpen] = useRxState(addToFavoritesDialogOpen);
  if (!isOpen) return null;

  return <AddToFavoritesDialog isOpen onClose={closeAddToFavoritesDialog} />;
};
