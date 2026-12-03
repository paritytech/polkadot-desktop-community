import { type Environment } from '@/domains/application';
import { dotNsService } from '../dotns/service';
import { type ExecutableKind } from '../product/manifest/constants';
import { manifestService } from '../product/manifest/service';
import { type Product } from '../product/types';

import { MANIFEST_RECHECK_AFTER_MS } from './constants';
import { type NameListRow } from './schemas';
import { type CatalogListing } from './types';

/**
 * The name list row of the environment's dotNS deployment: the chain and the Registry, which together decide the names,
 * so two environments on one deployment share it.
 */
function nameListIdOf(environment: {
  dotnsChain: Pick<Environment['dotnsChain'], 'chainId'>;
  dotnsRegistryContract: string;
}): string {
  return `${environment.dotnsChain.chainId}:${environment.dotnsRegistryContract.toLowerCase()}`;
}

function emptyNameList(id: string): NameListRow {
  return { id, nameList: { stores: [], labels: [], kinds: {} }, manifests: {} };
}

/** The listings of `kind`, in the order the sync found them. A label whose root manifest is unread or invalid is left out. */
function listingsOf(row: NameListRow, kind: ExecutableKind, tld: string): CatalogListing[] {
  return (row.nameList.kinds[kind]?.listed ?? []).flatMap(label => {
    const manifest = manifestService.parseRootManifest(row.manifests[label]?.text ?? '');
    return manifest ? [{ baseName: dotNsService.baseNameOf(label, tld), manifest }] : [];
  });
}

/** The labels listed as `kind` whose root manifest was never read. */
function unreadManifestLabels(row: NameListRow, kind: ExecutableKind): string[] {
  return (row.nameList.kinds[kind]?.listed ?? []).filter(label => !(label in row.manifests));
}

/** The labels listed as `kind` whose root manifest was last read over a day before `now`, or never. */
function staleManifestLabels(row: NameListRow, kind: ExecutableKind, now: number): string[] {
  return (row.nameList.kinds[kind]?.listed ?? []).filter(
    label => (row.manifests[label]?.readAt ?? 0) < now - MANIFEST_RECHECK_AFTER_MS,
  );
}

function withManifests(row: NameListRow, texts: ReadonlyMap<string, string | null>, readAt: number): NameListRow {
  const read = Object.fromEntries([...texts].map(([label, text]) => [label, { text, readAt }]));
  return { ...row, manifests: { ...row.manifests, ...read } };
}

/**
 * The listings with the stored products of `kind` on the active network that the chain sync has not listed yet. A
 * stored product already holds its resolved manifest, so it lists before the sync reaches it, or when the sync cannot.
 */
function withStoredProducts(
  listings: CatalogListing[],
  products: Product[],
  kind: ExecutableKind,
  tld: string,
): CatalogListing[] {
  const listed = new Set(listings.map(listing => listing.baseName));
  const stored = products.flatMap(product => {
    if (!product.executables[kind] || !product.baseName.endsWith(tld) || listed.has(product.baseName)) return [];
    const { displayName, description, icon } = product;
    return [{ baseName: product.baseName, manifest: { $v: 1 as const, displayName, description, icon } }];
  });

  return stored.length > 0 ? [...listings, ...stored] : listings;
}

function findListingByBaseName(listings: CatalogListing[], baseName: string): CatalogListing | undefined {
  return listings.find(listing => listing.baseName === baseName);
}

/** Preview product for a listing, before the user commits it from chain. */
function productPreviewFromListing(listing: CatalogListing): Product {
  return manifestService.assembleProduct({ baseName: listing.baseName, root: listing.manifest, executables: {} });
}

/** Prefer the listing's manifest fields where the stored product is missing them. */
function enrichProductWithListing(product: Product, listing: CatalogListing | undefined): Product {
  if (!listing) return product;

  const fromListing = productPreviewFromListing(listing);
  return {
    ...product,
    displayName: fromListing.displayName || product.displayName,
    description: fromListing.description.trim() || product.description,
    icon: product.icon.cid ? product.icon : fromListing.icon,
  };
}

export const catalogService = {
  nameListIdOf,
  emptyNameList,
  listingsOf,
  unreadManifestLabels,
  staleManifestLabels,
  withManifests,
  withStoredProducts,
  findListingByBaseName,
  productPreviewFromListing,
  enrichProductWithListing,
};
