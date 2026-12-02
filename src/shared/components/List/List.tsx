import { type PropsWithChildren, type ReactNode, useId, useMemo } from 'react';

import { cnTw } from '@/shared/utils';

import { ListChevron, ListDescription, ListIcon, ListLabel, ListMeta, ListRowGrid, ListRowIdsContext } from './ListParts';

type ListWellProps = PropsWithChildren<{ role?: 'radiogroup'; label?: string; testId?: string }>;

// The hairline starts at the text column: each row sets `--list-text-start` to its own text inset.
const ListWell = ({ role, label, testId, children }: ListWellProps) => (
  <div
    data-slot="list-root"
    role={role}
    aria-label={label}
    data-testid={testId}
    className="flex flex-col overflow-hidden rounded-xl bg-chrome-well shadow-chrome-inset *:not-first:before:pointer-events-none *:not-first:before:absolute *:not-first:before:start-(--list-text-start) *:not-first:before:end-0 *:not-first:before:top-0 *:not-first:before:h-px *:not-first:before:bg-chrome-line"
  >
    {children}
  </div>
);

type ListItemProps = PropsWithChildren<{
  onClick?: VoidFunction;
  /** A control the row hosts beside its button: a button, switch, segmented or status control. */
  action?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  title?: string;
  testId?: string;
}>;

type ListRowProps = ListItemProps & { expanded?: boolean; controls?: string };

// A <button> cannot hold another button, so the action sits beside the row's button: the button stretches over the
// row through its ::after, and the action box is positioned so it paints above that overlay and keeps its own clicks.
const ListRow = ({ onClick, action, selected, disabled, title, testId, expanded, controls, children }: ListRowProps) => {
  const labelId = useId();
  const metaId = useId();
  const descriptionId = useId();
  const ids = useMemo(() => ({ labelId, metaId, descriptionId }), [labelId, metaId, descriptionId]);
  const pressable = Boolean(onClick) && !disabled;

  return (
    <div
      data-slot="list-row"
      data-testid={testId}
      title={title}
      data-disabled={disabled ? '' : undefined}
      className={cnTw(
        'group/list-row relative flex min-h-14 w-full items-center px-3 py-2 text-start transition-colors [--list-text-start:--spacing(3)] has-data-[slot=list-icon]:[--list-text-start:--spacing(16)]',
        pressable && 'hover:bg-chrome-fill',
        selected && 'bg-chrome-fill',
      )}
    >
      <span className={cnTw('flex min-w-0 flex-1 items-center gap-3', pressable && 'pressable-content pressable-row')}>
        <ListRowIdsContext.Provider value={ids}>
          {onClick ? (
            <button
              type="button"
              aria-labelledby={`${labelId} ${metaId}`}
              aria-describedby={descriptionId}
              disabled={disabled}
              aria-current={selected ? 'true' : undefined}
              aria-expanded={expanded}
              aria-controls={controls}
              data-no-app-focus
              style={{ appRegion: 'no-drag' }}
              className="flex min-w-0 flex-1 text-start outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-6 focus-visible:after:outline-chrome-focus"
              onClick={onClick}
            >
              <ListRowGrid>{children}</ListRowGrid>
            </button>
          ) : (
            <ListRowGrid>{children}</ListRowGrid>
          )}
        </ListRowIdsContext.Provider>
        {action ? <span className="relative flex shrink-0">{action}</span> : null}
      </span>
    </div>
  );
};

const ListRoot = ({ testId, children }: PropsWithChildren<{ testId?: string }>) => (
  <ListWell testId={testId}>{children}</ListWell>
);

const ListItemRow = (props: ListItemProps) => <ListRow {...props} />;

/**
 * A list of rows in a well. Compose `Root` with rows, and each row with the parts `Icon`, `Label`, `Description`,
 * `Meta` and `Chevron`. Parts take phrasing content only, since a pressable row renders them inside its button. Author
 * the parts in visual order: the grid places each part in its own cell whatever the order, but the DOM order is the
 * order a screen reader reads.
 */
export const List = {
  /**
   * The well: clips its rows and draws a hairline between them, starting at the text column. Its children are rows.
   */
  Root: ListRoot,
  /**
   * A row. With `onClick` its parts sit inside one button, named by its `Label` then its `Meta` and described by its
   * `Description`. An `action` sits at the row's end, after a `Chevron`, outside the button, and keeps its own clicks.
   */
  Item: ListItemRow,
  /**
   * The row's leading box. A glyph is sized and coloured by the part; an `AppIcon`, `Avatar` or status mark brings its
   * own size.
   */
  Icon: ListIcon,
  /**
   * The row's title, on one truncated line. Starts the pressable row's accessible name.
   */
  Label: ListLabel,
  /**
   * The line under the label: plain text wraps, and each element child is its own truncated line. Describes the
   * pressable row's button.
   */
  Description: ListDescription,
  /**
   * A short value at the end of the text, such as a count. Ends the pressable row's accessible name.
   */
  Meta: ListMeta,
  /**
   * The navigation chevron, last in the row's button. Mirrors in a right-to-left layout.
   */
  Chevron: ListChevron,
};
