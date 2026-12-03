import { createFeature } from '@/shared/feature';
import { DASHBOARD_TAB_ID } from '@/aggregates/browser-tabs';
import { persistentSlot, topBarLeadingSlot } from '@/features/app-shell';
import { tabContentSlot } from '@/features/browser';

import { isNativeAddableDashboardId, lookupAddableDashboardCardByGridId } from './addableDashboardCards';
import { addToDashboardModalTransformer, addWidgetPanelTransformer, folderItemContentTransformer } from './di';
import { AddToDashboardDialogHost } from './ui/AddToDashboardDialogHost';
import { DashboardTabBinding } from './ui/DashboardTabBinding';
import { DashboardTabContent } from './ui/DashboardTabContent';
import { HomeButton } from './ui/HomeButton';
import { NativeAddToDashboardModal } from './ui/NativeAddToDashboardModal';
import { NativeAddWidgetPanelResolver } from './ui/add-widget/NativeAddWidgetPanelResolver';
import { NativeFolderItemContent } from './ui/cards/NativeFolderItemContent';

export const dashboardFeature = createFeature({
  name: 'application/dashboard',
});

dashboardFeature.inject(topBarLeadingSlot, {
  order: 0,
  render: () => <HomeButton />,
});

dashboardFeature.inject(tabContentSlot, ({ tab, isActive }) =>
  tab.type === DASHBOARD_TAB_ID ? <DashboardTabContent isActive={isActive} /> : null,
);
dashboardFeature.inject(persistentSlot, () => <DashboardTabBinding />);
dashboardFeature.inject(persistentSlot, () => <AddToDashboardDialogHost />);

// The dashboard owns the native Add-to-Dashboard modal handler — a native grid
// id never resolves to a chain product, so claiming it here keeps the prior
// "skip the product round-trip for native entries" behavior. Content providers
// (e.g. `product-dashboard`) register their own handler for non-native targets.
dashboardFeature.inject(addToDashboardModalTransformer, ({ targetId, onClose }) => {
  const nativeEntry = lookupAddableDashboardCardByGridId(targetId);
  if (!nativeEntry) return null;
  return <NativeAddToDashboardModal entry={nativeEntry} isOpen onClose={onClose} />;
});

// The dashboard owns the native favourite item content handler. Native
// is claimed first — a native grid id never resolves to a chain product, so this
// keeps the prior "skip the product round-trip for native entries" behavior
// (chat's native entry rendering goes through the native handler). Content
// providers claim every non-native id with their own handler.
dashboardFeature.inject(folderItemContentTransformer, ({ itemId, iconSize }) => {
  if (!isNativeAddableDashboardId(itemId)) return null;
  return <NativeFolderItemContent itemId={itemId} iconSize={iconSize} />;
});

// The dashboard owns the native Add-Widget panel handler — native entries route
// through the same panel transformer every content provider uses (rather than the
// modal branching on `source === 'native'` inline). Content providers register
// their own handler for contributed entries.
dashboardFeature.inject(addWidgetPanelTransformer, ({ entry, context }) =>
  entry.source === 'native' ? <NativeAddWidgetPanelResolver entry={entry.card} context={context} /> : null,
);
