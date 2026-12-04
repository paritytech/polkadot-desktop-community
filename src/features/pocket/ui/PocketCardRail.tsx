import { AppIcon, IconButton, Tooltip } from '@/shared/components';
import { CaretsToAxisDashedHorizontalIcon, LoaderCircleIcon, TrashIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type Product } from '@/domains/product';
import { useProductHeaderProps } from '@/widgets/ProductHeader';

type Props = {
  productId: string;
  product: Nullable<Product>;
  loading: boolean;
  removing: boolean;
  onTurn?: VoidFunction;
  onRemove: VoidFunction;
};

/**
 * The column beside a card: its product's icon on top, which names the product and its address in a tooltip, then Turn
 * when the card has a back, and Remove at the bottom.
 */
export const PocketCardRail = ({ productId, product, loading, onTurn, onRemove, removing }: Props) => {
  const { t } = useTranslation();
  const { name, description: address, iconSrc } = useProductHeaderProps({ product, fallbackName: productId });

  return (
    <div className="flex shrink-0 flex-col items-center gap-1 py-3">
      <Tooltip.Provider delayDuration={300}>
        <Tooltip.Root>
          <Tooltip.Trigger
            aria-label={name}
            data-no-app-focus
            className="flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus"
          >
            <AppIcon size="24" src={iconSrc} />
          </Tooltip.Trigger>
          <Tooltip.Content side="right">
            <span className="flex flex-col whitespace-nowrap">
              <span>{name}</span>
              {address && address !== name ? <span className="text-chrome-muted">{address}</span> : null}
            </span>
          </Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>
      {onTurn ? (
        <IconButton size="sm" label={t('feature.pocket.card.turn')} onClick={onTurn}>
          <CaretsToAxisDashedHorizontalIcon />
        </IconButton>
      ) : null}
      {loading ? (
        <span className="flex size-control-sm items-center justify-center">
          <LoaderCircleIcon className="size-4 animate-spin text-chrome-subtle" />
        </span>
      ) : null}
      <div className="mt-auto">
        <IconButton size="sm" label={t('feature.pocket.card.remove')} disabled={removing} onClick={onRemove}>
          <TrashIcon />
        </IconButton>
      </div>
    </div>
  );
};
