import { useMemo } from 'react';

import { dependentRead, useRead } from '@/shared/hooks';
import { useActiveEnvironment } from '@/domains/application';
import { useDotNsTld } from '../dotns/hooks';
import { usePersistedProducts } from '../product/hooks';
import { type ExecutableKind } from '../product/manifest/constants';

import { catalogListingsResource } from './resource';
import { catalogService } from './service';
import { type CatalogListing, type CatalogSnapshot } from './types';

const EMPTY_SNAPSHOT: CatalogSnapshot = { listings: [], syncing: false };

/**
 * The published products of `kind` on the active network, read only while `enabled`: the stored products of `kind`
 * at once, then the chain's as the catalog syncs. `pending` holds until the first listing shows or the sync ends with
 * none.
 */
export function useCatalogListings(kind: ExecutableKind, enabled: boolean) {
  // Env and TLD resolution live in the React binding, not the resource.
  const environment = useActiveEnvironment();
  const tld = useDotNsTld();
  const env = environment.data;
  // An unsettled TLD is a guess, and every base name a listing carries is built from it.
  const params = enabled && env && !tld.pending && !tld.error ? { environment: env, tld: tld.data, kind } : null;

  const result = dependentRead(useRead(catalogListingsResource, { params, defaultValue: EMPTY_SNAPSHOT }), tld, {
    enabled,
  });
  const { data: products } = usePersistedProducts();
  const chainListings = result.data.listings;
  const listings = useMemo<CatalogListing[]>(
    () => (params ? catalogService.withStoredProducts(chainListings, products, kind, params.tld) : chainListings),
    [chainListings, products, kind, params],
  );

  return {
    data: listings,
    syncing: result.data.syncing,
    pending: listings.length === 0 && (result.pending || result.data.syncing),
    error: result.error,
    refresh: result.refresh,
  };
}
