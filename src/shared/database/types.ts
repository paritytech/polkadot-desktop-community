import { type NameListRecord } from '@/shared/dotns-browse';
import { type HexString } from '@/shared/types';

// Storage-row types are OWNED here, deliberately decoupled from domain types:
// `@/shared` may not import `@/domains`. String-literal-union fields collapse
// to `string` and branded ids collapse to their base; the domain layer
// reconstructs the precise types on read via Valibot (`schemas.ts`).

export type ProductExecutableRow = {
  kind: string;
  identifier: string;
  contenthash: HexString;
  appVersion: (number | string)[];
  // widget
  dimensions?: { height: number[]; width?: number };
  // worker
  entrypoint?: string;
  includes?: { chat: boolean; pocket: boolean };
  description?: string;
  pocket?: unknown;
};

export type ProductRow = {
  baseName: string;
  displayName: string;
  description: string;
  icon: { cid: string; format: string };
  executables: { app?: ProductExecutableRow; widget?: ProductExecutableRow; worker?: ProductExecutableRow };
  owner?: HexString;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
};

export type DashboardLayoutItemRow = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minH?: number;
  maxH?: number;
  resizeHandles?: string[];
  type?: string;
  folderItems?: string[];
  folderItemPositions?: Record<string, { x: number; y: number }>;
  payload?: { kind: string; [key: string]: unknown };
};

export type DashboardLayoutRow = {
  id: string;
  // Written before the board; read only to stack legacy layouts.
  pages?: DashboardLayoutItemRow[][];
  items?: DashboardLayoutItemRow[];
  // Absent on a row saved before favourites had their own list; its folder cards hold them.
  favorites?: string[];
  updatedAt: number;
};

// Survives its table: `migrateProductPermissionsToV2` is typed with it, and that
// upgrade must keep working for a database still at v1.
export type ProductPermissionsRow = {
  productId: string;
  devicePermissions: { payload: { name: string }; modality?: string; status: string }[];
  remotePermissions: { payload: Record<string, unknown>; modality?: string; status: string }[];
};

export type ProductStorageRow = {
  key: string; // the core-namespaced key, opaque to the host
  value: Uint8Array;
};

export type CoreStorageRow = {
  key: string; // hex of the SCALE-encoded CoreStorageKey
  value: Uint8Array;
  // The key's own decoded fields. Optional: rows written before schema v9 have
  // none of them. They never participate in the core's own lookup, which is by
  // `key` alone.
  slotTag?: string;
  productId?: string;
  productLabel?: string;
  request?: Uint8Array; // SCALE-encoded by the core's own codec
};

export type ProductExecutableCacheRow = {
  key: string; // `${baseName}#${kind}`
  baseName: string;
  kind: string;
  domain: string;
  contenthash: HexString;
  status: string; // 'preparing' | 'ready' | 'failed'
  sizeBytes: number;
  updatedAt: number;
};

export type DeclinedUpdateRow = {
  key: string; // `${baseName}#${kind}#${contenthash}`
  baseName: string;
  kind: string;
  contenthash: HexString;
  version: (number | string)[];
  declinedAt: number;
};

export type ThemeSettingsRow = {
  id: string; // always the single-row id — the store holds exactly one row
  preference: string;
  name: string;
};

/**
 * One chain under one stack: its smoldot finalized-state database, so its light client resumes
 * instead of syncing from the chain-spec checkpoint on every launch.
 *
 * Disposable: losing a row costs a resync, never correctness.
 */
export type LightClientDatabaseRow = {
  stack: string;
  genesisHash: string;
  blob: string;
  updatedAt: number;
};

/**
 * One dotNS deployment's name list and the root manifests read for its listed labels, as the catalog last synced them.
 *
 * Disposable: losing a row costs a full sync of that deployment's names, never correctness.
 */
export type DotnsNameListRow = {
  id: string;
  nameList: NameListRecord;
  manifests: Record<string, { text: string | null; readAt: number }>;
};

/** One card in the user's Pocket, keyed by its product's base name and its card id. `addedAt` is milliseconds since the epoch. */
export type PocketCardRow = {
  productId: string;
  cardId: string;
  addedAt: number;
};

/** One kept face of one side of a card in the user's Pocket: `face` is the face's `RendererNode` SCALE-encoded, `keptAt` milliseconds since the epoch. */
export type PocketFaceRow = {
  productId: string;
  cardId: string;
  side: 'front' | 'back';
  face: Uint8Array;
  keptAt: number;
};

export type AppTableName =
  | 'products'
  | 'dashboardLayouts'
  | 'productStorage'
  | 'productExecutableCache'
  | 'declinedUpdates'
  | 'coreStorage'
  | 'themeSettings'
  | 'lightClientStackDatabases'
  | 'dotnsNameLists'
  | 'pocketCards'
  | 'pocketFaces';
