import { type RootManifest } from '../product/manifest/types';

/** A product the catalog lists: its base name and the root manifest on it. */
export type CatalogListing = {
  baseName: string;
  manifest: RootManifest;
};

/** The catalog of one executable kind as it stands: what is listed so far, and whether a sync may still add to it. */
export type CatalogSnapshot = {
  listings: CatalogListing[];
  syncing: boolean;
};
