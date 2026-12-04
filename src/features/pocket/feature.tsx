import { FormattedMessage } from 'react-intl';

import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { WalletCardsIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type DashboardCardPayload, cardsUseCase } from '@/domains/application';
import { topBarCenterLeadingSlot } from '@/features/app-shell';
import { type AddableDashboardCard, buildNativeDashboardCard, dashboardCardSDK } from '@/features/dashboard';
import { settingsDevelopmentNavSlot } from '@/features/settings';

import { POCKET_WIDGET_GRID_ID, POCKET_WIDGET_KIND, POCKET_WIDGET_LAYOUT_RULES, POCKET_WIDGET_SIZES } from './constants';
import { PocketHeaderButton } from './ui/PocketHeaderButton';
import { PocketWidgetContent } from './ui/PocketWidgetContent';

/**
 * The Pocket feature: the top-bar popover listing the collection, the dialog that adds a card and the dashboard widget.
 *
 * `PocketLinkBinding` is mounted by the app route.
 */
export const pocketFeature = createFeature({
  name: 'product/pocket',
});

pocketFeature.inject(topBarCenterLeadingSlot, {
  order: 1,
  render: () => <PocketHeaderButton />,
});

pocketFeature.inject(settingsDevelopmentNavSlot, {
  order: 1,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<WalletCardsIcon />} to="/settings/development/pocket">
        {t('feature.pocket.facePreview.navTitle')}
      </Sidebar.Item>
    );
  },
});

const POCKET_TOPBAR_ICON = <WalletCardsIcon className="size-4 text-chrome-text" />;

const POCKET_ADD_WIDGET_ICON = <WalletCardsIcon className="size-full" />;
const POCKET_LABEL = <FormattedMessage id="feature.pocket.widget.title" />;

const pocketAddableEntry: AddableDashboardCard = {
  kind: POCKET_WIDGET_KIND,
  gridId: POCKET_WIDGET_GRID_ID,
  displayNameKey: 'feature.pocket.widget.title',
  descriptionKey: 'feature.pocket.widget.description',
  icon: POCKET_ADD_WIDGET_ICON,
  defaultLayoutRules: POCKET_WIDGET_LAYOUT_RULES,
  widgetCard: {
    titleKey: 'feature.pocket.widget.cardTitle',
    descriptionKey: 'feature.pocket.widget.cardDescription',
    previewVariant: 'medium',
    sizeVariants: POCKET_WIDGET_SIZES,
  },
  createCard: () => ({
    payload: { kind: POCKET_WIDGET_KIND } satisfies DashboardCardPayload,
    gridSize: { w: 1, h: 4 },
  }),
};

dashboardCardSDK(pocketFeature, {
  content: props => {
    if (props.card.payload.kind !== POCKET_WIDGET_KIND) return null;
    return <PocketWidgetContent {...props} />;
  },
  metadata: payload => (payload.kind === POCKET_WIDGET_KIND ? { icon: POCKET_TOPBAR_ICON, label: POCKET_LABEL } : null),
  addable: entries => [...entries, pocketAddableEntry],
  add: request => {
    if ('product' in request || request.kind !== POCKET_WIDGET_KIND) return null;
    return cardsUseCase.addCardToLayout(buildNativeDashboardCard(request.entry, request.size));
  },
});
