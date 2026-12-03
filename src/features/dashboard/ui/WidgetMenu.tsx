import { type FC, type ReactNode, type SVGProps, useState } from 'react';

import { DropdownMenu } from '@/shared/components';
import {
  CheckIcon,
  EllipsisIcon,
  FrameBlockHighIcon16,
  FrameBlockMediumIcon16,
  FrameBlockSmallIcon16,
  FrameBlockTallIcon16,
  LayoutDashboardIcon,
  TrashIcon,
} from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type WidgetSizeIconVariant } from '@/domains/application';
import { WIDGET_SIZE_CONFIG } from '../constants';
import { type WidgetSize } from '../types';

import { WidgetTopbarAction } from './WidgetTopbarAction';

const WIDGET_SIZE_ICON: Record<WidgetSizeIconVariant, FC<SVGProps<SVGSVGElement>>> = {
  small: FrameBlockSmallIcon16,
  medium: FrameBlockMediumIcon16,
  threeQuarters: FrameBlockHighIcon16,
  large: FrameBlockTallIcon16,
};

function isSameSize(a: WidgetSize, b: WidgetSize): boolean {
  return a.w === b.w && a.h === b.h;
}

type WidgetMenuProps = {
  sizes: WidgetSizeIconVariant[];
  currentSize: WidgetSize;
  removeLabel: ReactNode;
  // Extra menu entries contributed by the card feature (e.g. Reload), rendered
  // just above the destructive Remove item.
  menuItems?: ReactNode;
  onResize: (size: WidgetSize) => void;
  onRemove: VoidFunction;
  onCleanup?: VoidFunction;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const WidgetMenu = ({
  sizes,
  currentSize,
  removeLabel,
  menuItems,
  onResize,
  onRemove,
  onCleanup,
  isOpen: controlledIsOpen,
  onOpenChange: controlledOnOpenChange,
}: WidgetMenuProps) => {
  const { t } = useTranslation();
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);

  const isOpen = controlledIsOpen ?? uncontrolledIsOpen;
  const handleOpenChange = controlledOnOpenChange ?? setUncontrolledIsOpen;

  const handleResize = (variant: WidgetSizeIconVariant) => () => onResize(WIDGET_SIZE_CONFIG[variant].size);

  // The widget's only size, already applied, is a value to show, not a choice: plain
  // text, the same as in Add Widget. A lone size the card is not at stays pickable.
  const [onlySize] = sizes;
  const fixedSize =
    sizes.length === 1 && onlySize && isSameSize(WIDGET_SIZE_CONFIG[onlySize].size, currentSize) ? onlySize : null;
  const FixedSizeIcon = fixedSize ? WIDGET_SIZE_ICON[fixedSize] : null;

  return (
    <DropdownMenu.Root open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenu.Trigger asChild>
        <WidgetTopbarAction label={t('common.action.moreDetails')} data-testid={TEST_IDS.dashboardWidgetMenuTrigger}>
          <EllipsisIcon />
        </WidgetTopbarAction>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <div className="w-52.5">
          {sizes.length > 0 ? (
            <>
              <DropdownMenu.Label>{t('feature.dashboard.widgetMenu.sizeLabel')}</DropdownMenu.Label>

              {fixedSize && FixedSizeIcon ? (
                <DropdownMenu.Text>
                  <FixedSizeIcon className="size-4" />
                  <span className="flex-1">{t(WIDGET_SIZE_CONFIG[fixedSize].labelKey)}</span>
                </DropdownMenu.Text>
              ) : (
                sizes.map(variant => {
                  const { size, labelKey } = WIDGET_SIZE_CONFIG[variant];
                  const SizeIcon = WIDGET_SIZE_ICON[variant];

                  return (
                    <DropdownMenu.Item key={variant} onClick={handleResize(variant)}>
                      <SizeIcon className="size-4" />
                      <span className="flex-1">{t(labelKey)}</span>
                      {isSameSize(size, currentSize) ? <CheckIcon className="size-4" /> : null}
                    </DropdownMenu.Item>
                  );
                })
              )}
            </>
          ) : null}

          {onCleanup ? (
            <>
              <DropdownMenu.Separator />

              <DropdownMenu.Item onClick={onCleanup}>
                <LayoutDashboardIcon className="size-4" />
                <span className="flex-1">{t('feature.dashboard.widgetMenu.cleanup')}</span>
              </DropdownMenu.Item>
            </>
          ) : null}

          <DropdownMenu.Separator />

          {menuItems}

          <DropdownMenu.Item data-testid={TEST_IDS.dashboardWidgetMenuRemove} variant="danger" onClick={onRemove}>
            <TrashIcon className="size-4" />
            <span className="flex-1">{removeLabel}</span>
          </DropdownMenu.Item>
        </div>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
};
