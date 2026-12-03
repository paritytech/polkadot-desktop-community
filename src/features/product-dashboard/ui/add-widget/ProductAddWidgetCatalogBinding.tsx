import { useEffect, useMemo } from 'react';

import { type CatalogListing, useCatalogListings, usePersistedProducts, useProductIcon } from '@/domains/product';
import {
  type AddWidgetContributedEntry,
  AddWidgetSidebarIcon,
  clearAddWidgetCatalogSource,
  publishAddWidgetCatalogSource,
  useAddWidgetModalOpen,
} from '@/features/dashboard';

const PRODUCT_CATALOG_SOURCE_KEY = 'product:published';

// Kept separate so `useProductIcon` is unconditional: a published baseName can
// collide with a native id (e.g. 'chat'), and reconciling a published entry to
// a native one under the same key must not change the hook call count.
const PublishedSidebarItemIcon = ({ listing }: { listing: CatalogListing }) => {
  const { data: iconUrl } = useProductIcon(listing.manifest.icon);

  return <AddWidgetSidebarIcon alt={listing.manifest.displayName} imageUrl={iconUrl} />;
};

// Publishes the product catalog slice into the dashboard Add-Widget modal's
// content-agnostic `addWidgetCatalogSources` state. Mirrors `ProductFavoriteOpenBinding`:
// a hook-bound binding component that reads the widget catalog and
// publishes/clears a source slice, gated on modal-open so a closed modal does no
// chain work.
export const ProductAddWidgetCatalogBinding = () => {
  const isOpen = useAddWidgetModalOpen();
  const { data: listings, pending, syncing, error } = useCatalogListings('widget', isOpen);
  const { data: products = [] } = usePersistedProducts();
  const committedBaseNames = useMemo(() => new Set(products.map(product => product.baseName)), [products]);

  const entries = useMemo<AddWidgetContributedEntry[]>(
    () =>
      listings.map(listing => ({
        kind: 'product:widget',
        id: listing.baseName,
        label: listing.manifest.displayName,
        caption: listing.baseName,
        // The default list holds the products the user already has; the rest of dotNS is found by search.
        searchOnly: !committedBaseNames.has(listing.baseName),
        renderIcon: () => <PublishedSidebarItemIcon listing={listing} />,
        payload: { baseName: listing.baseName, listing },
      })),
    [listings, committedBaseNames],
  );

  useEffect(() => {
    // The modal shows its loading row under the entries while a source is pending, so a sync that may still find
    // widgets keeps it, beside the ones found so far.
    publishAddWidgetCatalogSource(PRODUCT_CATALOG_SOURCE_KEY, {
      entries,
      pending: pending || syncing,
      error: error !== null,
    });

    return () => {
      clearAddWidgetCatalogSource(PRODUCT_CATALOG_SOURCE_KEY);
    };
  }, [entries, pending, syncing, error]);

  return null;
};
