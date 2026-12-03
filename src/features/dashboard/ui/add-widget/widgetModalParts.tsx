import { Button, SegmentedControl } from '@/shared/components';
import { LoaderCircleIcon, StarIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type WidgetSizeIconVariant, type WidgetSizeSupport } from '@/domains/application';
import { WIDGET_SIZE_CONFIG } from '../../constants';

import { type AddWidgetModalCardCopy } from './types';
import { type WidgetCardDefinition } from './widgetModalConstants';

// Shared "Add to Favorites" affordance used by both the product and native AtD
// panels. Labels/aria are asserted by e2e (`/^Add(ed)? to Favorites$/`) — keep them.
export const AddWidgetFavoritesButton = ({ isInFavorites, onAdd }: { isInFavorites: boolean; onAdd: VoidFunction }) => {
  const { t } = useTranslation();
  const label = isInFavorites
    ? t('feature.dashboard.addWidget.addedToFavoritesButton')
    : t('feature.dashboard.addWidget.addToFavorites');

  return (
    <Button
      type="button"
      size="sm"
      disabled={isInFavorites}
      aria-label={label}
      icon={<StarIcon className={isInFavorites ? 'fill-current text-fg-secondary' : 'text-fg-primary'} strokeWidth={1.75} />}
      onClick={onAdd}
    >
      {label}
    </Button>
  );
};

// The preview's block per size: a quarter of the 112-unit full height for each step.
const PREVIEW_BLOCK_HEIGHT: Record<WidgetSizeIconVariant, number> = {
  small: 28,
  medium: 56,
  threeQuarters: 84,
  large: 112,
};

export const WidgetCardPreview = ({ variant }: { variant: Nullable<WidgetSizeIconVariant> }) => {
  return (
    <div className="flex h-full w-full rounded-sm bg-chrome-surface-nested p-2">
      <svg viewBox="0 0 232 142" className="h-full w-full" aria-hidden focusable="false">
        <rect x="0" y="0" width="232" height="142" rx="4" fill="var(--bg-surface-container)" />

        <circle cx="14.3" cy="14.3" r="2.05" fill="#FF736A" />
        <circle cx="21" cy="14.3" r="2.05" fill="#FEBC2E" />
        <circle cx="27.7" cy="14.3" r="2.05" fill="#19C332" />
        <rect x="84" y="11" width="80" height="6" rx="2" fill="rgba(0,0,0,0.08)" />

        {variant ? (
          <rect
            x="12"
            y="21"
            width="56"
            height={PREVIEW_BLOCK_HEIGHT[variant]}
            rx="4"
            fill="color-mix(in srgb, var(--fg-success) 8%, transparent)"
            stroke="var(--stroke-success)"
            strokeWidth="0.5"
            strokeDasharray="2 2"
          />
        ) : null}
      </svg>
    </div>
  );
};

export const AddWidgetModalCard = ({
  card,
  copy,
  selectedVariant,
  isWidgetAlreadyOnDashboard,
  sizeStatus = 'supported',
  onSelectSize,
  onAdd,
  onOpen,
}: {
  card: WidgetCardDefinition;
  /** When set, replaces generic i18n title/description (e.g. a product's root manifest). */
  copy?: AddWidgetModalCardCopy;
  selectedVariant: WidgetSizeIconVariant;
  isWidgetAlreadyOnDashboard: boolean;
  sizeStatus?: WidgetSizeSupport['status'];
  onSelectSize: (variant: WidgetSizeIconVariant) => void;
  onAdd: VoidFunction;
  onOpen: VoidFunction;
}) => {
  const { t } = useTranslation();
  const title = copy?.title ?? t(card.titleKey);
  const description = copy?.description ?? t(card.descriptionKey);

  return (
    <article className="flex items-stretch overflow-hidden rounded-lg border border-stroke-primary bg-chrome-surface">
      <div className="flex h-39.5 w-62 shrink-0 bg-chrome-surface-nested">
        <WidgetCardPreview variant={sizeStatus === 'supported' ? selectedVariant : null} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-9.5 p-4">
        <div className="flex flex-col gap-1 pt-1">
          <div className="text-base font-semibold text-fg-primary">{title}</div>
          <div className="text-sm font-normal text-fg-secondary">{description}</div>
        </div>

        {sizeStatus === 'pending' ? (
          <div role="status" className="flex h-control w-full items-center gap-2 pb-0.5 text-sm text-fg-secondary">
            <LoaderCircleIcon className="size-4 shrink-0 animate-spin" />
            {t('feature.dashboard.addWidget.loadingSizes')}
          </div>
        ) : sizeStatus === 'supported' ? (
          <div className="flex w-full items-center justify-between gap-4 pb-0.5">
            {card.sizeVariants.length === 1 ? (
              <p className="text-sm text-fg-primary">{t(WIDGET_SIZE_CONFIG[selectedVariant].labelKey)}</p>
            ) : (
              <SegmentedControl.Root
                label={t('feature.dashboard.widgetMenu.sizeLabel')}
                value={selectedVariant}
                onChange={value => {
                  const variant = card.sizeVariants.find(item => item === value);
                  if (variant) onSelectSize(variant);
                }}
              >
                {card.sizeVariants.map(variant => (
                  <SegmentedControl.Item key={variant} value={variant} disabled={isWidgetAlreadyOnDashboard}>
                    {t(WIDGET_SIZE_CONFIG[variant].labelKey)}
                  </SegmentedControl.Item>
                ))}
              </SegmentedControl.Root>
            )}

            <Button
              variant="primary"
              type="button"
              aria-label={
                isWidgetAlreadyOnDashboard ? t('feature.dashboard.addWidget.open') : t('feature.dashboard.addWidget.add')
              }
              onClick={isWidgetAlreadyOnDashboard ? onOpen : onAdd}
            >
              {isWidgetAlreadyOnDashboard ? t('feature.dashboard.addWidget.open') : t('feature.dashboard.addWidget.add')}
            </Button>
          </div>
        ) : (
          <div className="flex w-full items-center pb-0.5">
            <p className="text-sm font-normal text-fg-secondary">{t('feature.dashboard.addWidget.noSupportedSizes')}</p>
          </div>
        )}
      </div>
    </article>
  );
};
