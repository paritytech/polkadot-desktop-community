import { type PropsWithChildren, type ReactNode, createContext, useContext, useId, useMemo, useState } from 'react';

import { ChevronDownIcon } from '@/shared/icons';
import { cnTw } from '@/shared/utils';

import { ListChevron, ListDescription, ListIcon, ListLabel, ListMeta, ListRowGrid, ListRowIdsContext } from './ListParts';

type ListGroupProps = PropsWithChildren<{ role?: 'radiogroup'; label?: string; testId?: string }>;

// The hairline starts at the text column: each row sets `--list-text-start` to its own text inset. The edge is an overlay
// above the rows, not an outline on the group: a hovered or selected row's fill would paint over the outline.
const ListGroup = ({ role, label, testId, children }: ListGroupProps) => (
  <div
    data-slot="list-root"
    role={role}
    aria-label={label}
    data-testid={testId}
    className="relative flex flex-col overflow-hidden rounded-xl bg-chrome-group *:not-first:before:pointer-events-none *:not-first:before:absolute *:not-first:before:start-(--list-text-start) *:not-first:before:end-0 *:not-first:before:top-0 *:not-first:before:h-px *:not-first:before:bg-chrome-line after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded-[inherit] after:border after:border-chrome-line"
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
        pressable && 'hover:bg-chrome-row-hover',
        selected && 'bg-chrome-row-selected',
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
  <ListGroup testId={testId}>{children}</ListGroup>
);

const ListItemRow = (props: ListItemProps) => <ListRow {...props} />;

type ListDisclosureProps = PropsWithChildren<{ details: ReactNode; testId?: string }>;

// The panel repeats the group's hairline classes on purpose: its lines run past its own `pe-3` to the group's edge, so
// they end at a different inset, and one shared class set would need a flag.
const ListDisclosure = ({ details, testId, children }: ListDisclosureProps) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div
      data-slot="list-disclosure"
      className="relative [--list-text-start:--spacing(3)] has-data-[slot=list-icon]:[--list-text-start:--spacing(16)]"
    >
      <ListRow testId={testId} expanded={open} controls={panelId} onClick={() => setOpen(wasOpen => !wasOpen)}>
        {children}
        <ChevronDownIcon
          className={cnTw(
            'col-start-4 row-span-full ms-3 size-4 shrink-0 text-chrome-muted transition-[rotate] duration-260 ease-chrome motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </ListRow>
      {open && (
        <div
          id={panelId}
          data-slot="list-panel"
          className="flex flex-col ps-(--list-text-start) pe-3 *:px-0 *:[--list-text-start:0] *:not-first:before:pointer-events-none *:not-first:before:absolute *:not-first:before:start-(--list-text-start) *:not-first:before:-end-3 *:not-first:before:top-0 *:not-first:before:h-px *:not-first:before:bg-chrome-line"
        >
          {details}
        </div>
      )}
    </div>
  );
};

type ListRadioGroupContextValue = {
  name: string;
  value: string;
  onValueChange: (value: string) => void;
};

const ListRadioGroupContext = createContext<Nullable<ListRadioGroupContextValue>>(null);

type ListRadioGroupProps = PropsWithChildren<{
  /** The group's accessible name. */
  label: string;
  /** The checked item's value; a value no item has checks none. */
  value: string;
  /** Called with the picked item's value; the group shows `value` until its owner changes it. */
  onValueChange: (value: string) => void;
}>;

const ListRadioGroup = ({ label, value, onValueChange, children }: ListRadioGroupProps) => {
  const name = useId();
  const context = useMemo(() => ({ name, value, onValueChange }), [name, value, onValueChange]);

  return (
    <ListRadioGroupContext.Provider value={context}>
      <ListGroup role="radiogroup" label={label}>
        {children}
      </ListGroup>
    </ListRadioGroupContext.Provider>
  );
};

type ListRadioItemProps = PropsWithChildren<{ value: string; testId?: string }>;

const ListRadioItem = ({ value, testId, children }: ListRadioItemProps) => {
  const context = useContext(ListRadioGroupContext);
  const labelId = useId();
  const metaId = useId();
  const descriptionId = useId();
  const ids = useMemo(() => ({ labelId, metaId, descriptionId }), [labelId, metaId, descriptionId]);
  if (!context) {
    throw new Error('List.RadioItem must be rendered inside List.RadioGroup');
  }

  const checked = context.value === value;

  return (
    <label
      data-slot="list-row"
      data-testid={testId}
      style={{ appRegion: 'no-drag' }}
      className="group/list-row relative flex min-h-14 w-full cursor-pointer items-center px-3 py-2 text-start transition-colors [--list-text-start:--spacing(10)] hover:bg-chrome-row-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-6 has-[:focus-visible]:outline-chrome-focus"
    >
      <input
        type="radio"
        className="sr-only outline-none"
        name={context.name}
        value={value}
        checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        data-no-app-focus
        onChange={() => context.onValueChange(value)}
      />
      <ListRowGrid>
        <span
          aria-hidden
          className={cnTw(
            'col-start-1 row-span-full me-3 flex size-4 shrink-0 items-center justify-center rounded-full',
            checked && 'bg-chrome-checked',
            !checked && 'inset-ring-2 inset-ring-chrome-ring-strong',
          )}
        >
          {checked && <span className="size-1.5 rounded-full bg-chrome-on-primary" />}
        </span>
        <ListRowIdsContext.Provider value={ids}>{children}</ListRowIdsContext.Provider>
      </ListRowGrid>
    </label>
  );
};

/**
 * A list of rows in a group. Compose `Root` with rows, and each row with the parts `Icon`, `Label`, `Description`,
 * `Meta` and `Chevron`. Parts take phrasing content only, since a pressable row renders them inside its button. Author
 * the parts in visual order: the grid places each part in its own cell whatever the order, but the DOM order is the
 * order a screen reader reads.
 */
export const List = {
  /**
   * The group: clips its rows and draws a hairline between them, starting at the text column. Its children are rows.
   */
  Root: ListRoot,
  /**
   * A row. With `onClick` its parts sit inside one button, named by its `Label` then its `Meta` and described by its
   * `Description`. An `action` sits at the row's end, after a `Chevron`, outside the button, and keeps its own clicks.
   */
  Item: ListItemRow,
  /**
   * A row that opens and closes `details` in a panel under it, from a click anywhere on the row, and turns its chevron
   * while open. Its children are the row's parts. The panel renders only while open, draws no line between the row and
   * itself, and starts its rows at the row's text column. A row in a panel MUST NOT carry a `List.Icon`: its line and
   * padding assume a text column at the panel's start.
   */
  Disclosure: ListDisclosure,
  /**
   * A group of `RadioItem` rows choosing one value: one Tab stop with arrow-key selection, its radios sharing one name.
   * It shows `value` until its owner changes it.
   */
  RadioGroup: ListRadioGroup,
  /**
   * A row of a `RadioGroup` with a radio mark before its parts. Its radio is named by its `Label` and described by its
   * `Description`. Throws outside a `RadioGroup`. A `RadioItem` MUST NOT carry a `List.Icon`: the radio mark takes its
   * leading cell.
   */
  RadioItem: ListRadioItem,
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
