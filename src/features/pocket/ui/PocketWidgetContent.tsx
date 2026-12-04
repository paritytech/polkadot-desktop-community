import { usePocketCards } from '@/domains/product';
import { type CardRenderProps, DashboardCardChrome } from '@/features/dashboard';
import { POCKET_WIDGET_LAYOUT_RULES } from '../constants';

import { PocketCardList } from './PocketCardList';

export const PocketWidgetContent = (props: CardRenderProps) => {
  const { pending } = usePocketCards();

  return (
    <DashboardCardChrome
      card={props.card}
      width={props.width}
      height={props.height}
      layoutRules={POCKET_WIDGET_LAYOUT_RULES}
      isLoading={pending}
      isMenuOpen={props.isMenuOpen}
      onMenuOpenChange={open => props.onMenuOpenChange(props.menuId, open)}
      onResizeCard={props.onResizeCard}
      onRemoveCard={props.onRemoveCard}
      onCleanupCards={props.onCleanupCards}
    >
      <div className="flex h-full flex-col overflow-y-auto">
        <PocketCardList readOnly />
      </div>
    </DashboardCardChrome>
  );
};
