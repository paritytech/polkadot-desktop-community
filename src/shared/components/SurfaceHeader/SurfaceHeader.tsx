import { type ComponentProps, type PropsWithChildren } from 'react';

import { ChevronLeftIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { Button } from '../Button/Button';
import { IconButton } from '../IconButton/IconButton';

type SurfaceHeaderRootProps = PropsWithChildren<
  {
    /**
     * Where the header sits. `none` (default): the surface pads it, as a dialog card or a popover panel does. `bar`: the
     * header is a pane's top bar with its own padding, and the title and the description truncate to one line.
     */
    inset?: 'none' | 'bar';
  } & (
    | { inset?: 'none'; sticky?: never; width?: never }
    | {
        inset: 'bar';
        /**
         * Sticks the bar to the top of its scroll container, blurs what scrolls under it, and draws the bottom line once
         * the container is scrolled. The header MUST be the container's first child: the line follows the container's
         * scroll position, so content above the header would show it before the header sticks. The container SHOULD
         * carry `scroll-below-header-12` (`scroll-below-header-16` with a description), or the `stickyHeader` prop of
         * a kit scroller that applies it. It MUST NOT use scroll padding, which scrolls the container when a control in
         * the bar takes focus.
         */
        sticky?: boolean;
        /**
         * Caps the width of the bar's content and centres it, while the bar itself spans its container. A CSS length
         * that includes the bar's own start and end padding; without it the content takes the bar's full width.
         */
        width?: string;
      }
  )
>;

// A `div`, not a `header`: a `header` outside a sectioning element is a `banner` landmark, and the app has one.
// Two rows only with a description: an empty second row would pull the spanning parts below the title's centre.
const SurfaceHeaderRoot = ({ inset = 'none', sticky = false, width, children }: SurfaceHeaderRootProps) => (
  <div
    data-slot="surface-header"
    data-inset={inset}
    style={width ? { '--surface-header-width': width } : undefined}
    className={cnTw(
      'group/surface-header grid shrink-0 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center text-start text-chrome-text has-[[data-slot=surface-header-description]]:grid-rows-[auto_auto] has-[[data-slot=surface-header-description]]:gap-y-1',
      // The padding percentage resolves against the containing block, which is the bar's own width only because the bar is `w-full`, and that is what centres the capped content.
      inset === 'bar' &&
        'min-h-12 w-full py-2 ps-[calc(var(--surface-header-inset)+--spacing(4))] pe-[calc(var(--surface-header-inset)+--spacing(2))] [--surface-header-inset:max(0rem,(100%-var(--surface-header-width,100%))/2)]',
      // The `animation` shorthand that `animate-*` emits resets the timeline and the range, and Tailwind emits those two after it. The hairline is a box shadow so that it adds no height.
      sticky &&
        'sticky top-0 z-10 backdrop-blur-xl supports-[animation-timeline:scroll()]:animate-surface-header-scroll supports-[animation-timeline:scroll()]:[animation-range:0_1px] supports-[animation-timeline:scroll()]:[animation-timeline:scroll()]',
    )}
  >
    {children}
  </div>
);

type SurfaceHeaderBackButtonProps = {
  onClick: VoidFunction;
  /**
   * The page the button returns to, shown beside the chevron.
   */
  label?: string;
};

const SurfaceHeaderBackButton = ({ onClick, label }: SurfaceHeaderBackButtonProps) => {
  const { t } = useTranslation();

  return (
    // Pull each button back by its own start inset, so the chevron sits on the column edge.
    <span className={cnTw('col-start-1 row-span-full me-2 flex', label ? '-ms-3' : '-ms-2')}>
      {label ? (
        <Button variant="ghost" onClick={onClick}>
          <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
          {label}
        </Button>
      ) : (
        <IconButton label={t('common.action.back')} onClick={onClick}>
          <ChevronLeftIcon className="rtl:-scale-x-100" />
        </IconButton>
      )}
    </span>
  );
};

const SurfaceHeaderIcon = ({ children }: PropsWithChildren) => (
  <span
    data-slot="surface-header-icon"
    className="col-start-2 row-span-full me-2 flex shrink-0 items-center justify-center text-chrome-muted empty:hidden [&>svg]:size-5 group-has-[[data-slot=surface-header-description]]/surface-header:[&>svg]:size-8"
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
   * the child order. A `bar` MAY be `sticky` at the top of a scroll container.
   */
  Root: SurfaceHeaderRoot,
  BackButton: SurfaceHeaderBackButton,
  /**
   * The surface's icon, beside the title. Pass a glyph bare, never inside a tile: the part sizes it (20 px beside a
   * title alone, 32 px with a description) and colours it muted; a status glyph MAY keep its own colour class. An image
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
