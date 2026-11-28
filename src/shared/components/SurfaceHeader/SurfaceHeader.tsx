import { type ComponentProps, type PropsWithChildren } from 'react';

import { ChevronLeftIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { IconButton } from '../IconButton/IconButton';

type SurfaceHeaderRootProps = PropsWithChildren<{
  /**
   * Where the header sits. `none` (default): the surface pads it, as a dialog card or a popover panel does. `bar`: the
   * header is a pane's top bar with its own padding, and the title and the description truncate to one line.
   */
  inset?: 'none' | 'bar';
}>;

// A `div`, not a `header`: a `header` outside a sectioning element is a `banner` landmark, and the app has one.
// Two rows only with a description: an empty second row would pull the spanning parts below the title's centre.
const SurfaceHeaderRoot = ({ inset = 'none', children }: SurfaceHeaderRootProps) => (
  <div
    data-slot="surface-header"
    data-inset={inset}
    className={cnTw(
      'group/surface-header grid shrink-0 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center text-start text-chrome-text has-[[data-slot=surface-header-description]]:grid-rows-[auto_auto] has-[[data-slot=surface-header-description]]:gap-y-1',
      inset === 'bar' && 'min-h-12 w-full py-2 ps-4 pe-2',
    )}
  >
    {children}
  </div>
);

type SurfaceHeaderBackButtonProps = {
  onClick: VoidFunction;
};

const SurfaceHeaderBackButton = ({ onClick }: SurfaceHeaderBackButtonProps) => {
  const { t } = useTranslation();

  return (
    <span className="col-start-1 row-span-full -ms-2 me-2 flex">
      <IconButton label={t('common.action.back')} onClick={onClick}>
        <ChevronLeftIcon className="rtl:-scale-x-100" />
      </IconButton>
    </span>
  );
};

const SurfaceHeaderIcon = ({ children }: PropsWithChildren) => (
  <span
    data-slot="surface-header-icon"
    className="col-start-2 row-span-full me-2 flex shrink-0 items-center justify-center text-chrome-muted empty:hidden [&>svg]:size-6 group-has-[[data-slot=surface-header-description]]/surface-header:[&>svg]:size-10"
  >
    {children}
  </span>
);

// Takes a className only so a Radix `Title` slotted onto it can merge in its own classes.
const SurfaceHeaderTitle = ({ className, ...rest }: ComponentProps<'h2'>) => (
  <h2
    {...rest}
    data-slot="surface-header-title"
    className={cnTw(
      'col-start-3 row-start-1 text-lg font-semibold wrap-anywhere text-chrome-text group-data-[inset=bar]/surface-header:truncate',
      className,
    )}
  />
);

// Takes a className only so a Radix `Description` slotted onto it can merge in its own classes.
const SurfaceHeaderDescription = ({ className, ...rest }: ComponentProps<'p'>) => (
  <p
    {...rest}
    data-slot="surface-header-description"
    className={cnTw(
      'col-start-3 row-start-2 text-sm wrap-anywhere text-chrome-muted group-data-[inset=bar]/surface-header:truncate',
      className,
    )}
  />
);

const SurfaceHeaderTrailing = ({ children }: PropsWithChildren) => (
  <div className="col-start-4 row-span-full ms-2 flex shrink-0 items-center gap-1 empty:hidden">{children}</div>
);

/**
 * The header of a dialog, popover, pane or settings page: the level 1 heading of a surface, with `SectionLabel` as
 * level 2 under it. Compose `Root` with the parts `BackButton`, `Icon`, `Title`, `Description` and `Trailing`.
 */
export const SurfaceHeader = {
  /**
   * The header's grid. Its children are `SurfaceHeader` parts only, or the `Dialog` and `AlertDialog` `Title` and
   * `Description`, which render the parts. Never a wrapper element: each part places itself in its own column whatever
   * the child order.
   */
  Root: SurfaceHeaderRoot,
  BackButton: SurfaceHeaderBackButton,
  /**
   * The surface's icon, beside the title. Pass a glyph bare, never inside a tile: the part sizes it (24 px beside a
   * title alone, 40 px with a description) and colours it muted; a status glyph MAY keep its own colour class. An image
   * (avatar, app or product icon) brings its own size: 24 px beside a title alone; 40 or 44 px when the header carries
   * a description, also where that description is optional.
   */
  Icon: SurfaceHeaderIcon,
  Title: SurfaceHeaderTitle,
  Description: SurfaceHeaderDescription,
  /**
   * What ends the row: action buttons, a menu trigger, or a status indicator.
   */
  Trailing: SurfaceHeaderTrailing,
};
