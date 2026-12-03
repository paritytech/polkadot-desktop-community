import { ResultAsync } from 'neverthrow';
import { type ResizeHandleAxis } from 'react-grid-layout';
import { type Observable, map } from 'rxjs';

import { type DashboardLayoutItemRow, type DashboardLayoutRow, database, streamTable } from '@/shared/database';
import { toError } from '@/shared/utils';

import { parseDashboardCardPayload } from './schemas';
import { type DashboardCard, type DashboardCardPayload, type MainDashboard, type StoredMainLayout } from './types';

// Legacy on-disk shapes — pre-card-refactor. Read-only converters below
// hydrate them into `DashboardCard`s on every read; new writes always use the
// card shape.
// LegacyLayoutItem mirrors DashboardLayoutItemRow exactly so that
// StoredLayout = DashboardLayoutRow is structurally compatible.
type LegacyLayoutItem = DashboardLayoutItemRow;

type StoredLayout = DashboardLayoutRow;

const table = database.dashboardLayouts;

// Legacy 1×1 product-icon rows pre-date the favourites. They are no longer a
// recognised top-level card kind: a stored card whose payload kind is
// `product:icon` is migrated out on read (dropped here) so it never surfaces as
// a ghost top-level card. Its membership now lives only in the favourites list,
// which persists independently.
const LEGACY_PRODUCT_ICON_KIND = 'product:icon';

function isLegacyProductIconRow(item: LegacyLayoutItem): boolean {
  return item.payload?.kind === LEGACY_PRODUCT_ICON_KIND;
}

// Synthesize a payload from a legacy item that pre-dates the card-refactor.
// Native chat used to live in the products table with `i === 'chat'`; that's
// the only `'widget'` row we recognize as native today.
function payloadFromLegacy(item: LegacyLayoutItem): DashboardCardPayload {
  if (item.payload) {
    const parsed = parseDashboardCardPayload(item.payload);
    if (parsed) return parsed;
  }
  if (item.type === 'folder') {
    return { kind: 'folder', items: item.folderItems ?? [] };
  }
  if (item.i === 'chat') return { kind: 'native:chat' };
  return { kind: 'product:widget', productId: item.i };
}

const RESIZE_HANDLE_AXES = new Set<string>(['s', 'w', 'e', 'n', 'sw', 'nw', 'se', 'ne']);

function isResizeHandleAxis(value: string): value is ResizeHandleAxis {
  return RESIZE_HANDLE_AXES.has(value);
}

function legacyToCard(item: LegacyLayoutItem): DashboardCard {
  return {
    i: item.i,
    x: item.x,
    y: item.y,
    w: item.w,
    h: item.h,
    minH: item.minH,
    maxH: item.maxH,
    resizeHandles: item.resizeHandles?.filter(isResizeHandleAxis),
    payload: payloadFromLegacy(item),
  };
}

function rowsToCards(rows: LegacyLayoutItem[]): DashboardCard[] {
  return rows.filter(row => !isLegacyProductIconRow(row)).map(legacyToCard);
}

function resolveStored(layout: StoredLayout | undefined): StoredMainLayout | null {
  if (!layout) return null;
  if (layout.pages && layout.pages.length > 0) {
    return { legacyPages: layout.pages.map(rowsToCards), favorites: layout.favorites };
  }
  return { cards: rowsToCards(layout.items ?? []), favorites: layout.favorites };
}

export const dashboardLayoutDb = {
  getMainStored(): ResultAsync<StoredMainLayout | null, Error> {
    return ResultAsync.fromPromise(table.get('main').then(resolveStored), toError);
  },

  subscribeToMainStored(): Observable<StoredMainLayout | null> {
    return streamTable(table, t => t.get('main')).pipe(map(resolveStored));
  },

  saveMain(main: MainDashboard): ResultAsync<void, Error> {
    return ResultAsync.fromPromise(
      table.put({ id: 'main', items: main.board, favorites: main.favorites, updatedAt: Date.now() }).then(() => undefined),
      toError,
    );
  },
};
