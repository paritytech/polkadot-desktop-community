import { createSideEffect } from '@/shared/di';
import { type PocketLink } from '@/domains/product';

/**
 * Raised for every Pocket link the app receives, from a product's `navigateTo`, from the QR scanner or from the OS.
 */
export const openPocketLinkSideEffect = createSideEffect<PocketLink>({ name: 'openPocketLink' });
