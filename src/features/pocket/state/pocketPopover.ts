import { createState } from '@/shared/rxstate';
import { type PocketCardEntry } from '@/domains/product';

// Written by `PocketPopover`'s `onOpenChange` and by `PocketLinkBinding` for the bare link and for a link to a card in
// the collection.
export const pocketPopoverOpen = createState(false);

// Written by `PocketLinkBinding` for a link to a card in the collection. Cleared by `PocketCardList` once the card is
// reached or found absent, and by `PocketPopover` on close.
export const pocketPopoverTargetCard = createState<Nullable<Pick<PocketCardEntry, 'productId' | 'cardId'>>>(null);
