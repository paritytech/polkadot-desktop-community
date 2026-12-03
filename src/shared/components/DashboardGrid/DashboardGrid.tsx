import 'react-grid-layout/css/styles.css';
import './DashboardGrid.css';

import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Layout, type LayoutItem, ResponsiveGridLayout, useContainerWidth, verticalCompactor } from 'react-grid-layout';

import { TEST_IDS } from '@/shared/test-ids';

export const GRID_COLS = 4;

// Canonical horizontal spacing between grid columns (px). Widgets render with this margin
// (the dashboard feature's DEFAULT_MARGIN derives from it). Exported so surfaces outside the
// grid can size themselves to whole widget columns.
export const GRID_MARGIN = 8;

// The widgets' width bounds (px); the `min-w-300` and `max-w-378` classes on the grid MUST change with them.
const GRID_MIN_WIDTH = 1200;
const GRID_MAX_WIDTH = 1512;

/**
 * CSS width of a widget spanning `span` grid columns, returned as a `calc(...)` string. Single source of
 * truth for surfaces that must line up with widget columns (e.g. the settings and chat side menus).
 *
 * The grid is the viewport's width clamped to its bounds (`main` spans the viewport: the header is a
 * separate top row, there is no left rail), so one column is a quarter of that clamp less the margins.
 * It is sized against `100vw`, not `100%`, on purpose: consuming surfaces wrap the menu in their own
 * padding (e.g. `p-2`), which would shrink a `100%` base and desync the column width — `100vw` keeps
 * the base identical to the grid's regardless of that padding.
 */
export function widgetSpanWidthCss(span: number): string {
  const gridWidth = `clamp(${GRID_MIN_WIDTH}px, 100vw, ${GRID_MAX_WIDTH}px)`;
  const columns = `(${gridWidth} - ${GRID_MARGIN * (GRID_COLS + 1)}px) / ${GRID_COLS} * ${span}`;
  const gutters = GRID_MARGIN * (span - 1);

  return gutters > 0 ? `calc(${columns} + ${gutters}px)` : `calc(${columns})`;
}

// Prevents items from going outside horizontal grid bounds (x < 0 or x + w > cols).
// react-grid-layout's calcXYRaw does not clamp x, which can lead to correctBounds()
// setting w = cols when x becomes negative — corrupting the layout width.
const clampToGridBounds = (cols: number) => ({
  name: 'clampToGridBounds',
  constrainPosition(item: LayoutItem, x: number, y: number) {
    return { x: Math.max(0, Math.min(x, cols - item.w)), y };
  },
});

const CONSTRAINTS = [clampToGridBounds(GRID_COLS)];
const DEFAULT_MARGIN: [number, number] = [4, 4];

type DashboardGridProps = {
  layout: Layout;
  children: ReactNode;
  // Content above the widgets, inside the grid's scroll area, so it scrolls with them.
  header?: ReactNode;
  rowHeight?: number;
  margin?: [number, number];
  // The number of rows the visible height must hold: the row height shrinks to fit them and never grows past `rowHeight`.
  fitRows: number;
  onLayoutChange: (layout: Layout) => void;
};

export const DashboardGrid = ({
  layout,
  onLayoutChange,
  children,
  header,
  rowHeight: propRowHeight,
  margin = DEFAULT_MARGIN,
  fitRows,
}: DashboardGridProps) => {
  const baseRowHeight = propRowHeight ?? 100;
  // measureBeforeMount keeps `mounted` false until the real container width is measured, so the
  // grid first paints at the correct width instead of the hook's default initialWidth (1280) and
  // then animating into place via the bundled .react-grid-item transition.
  const { width, mounted, containerRef } = useContainerWidth({ measureBeforeMount: true });

  // Measure available height to scale row height when viewport is too short. Read once before the first paint, and the
  // grid waits for it: a grid first laid out at the default row height would otherwise ease every widget's position
  // into place through the bundled .react-grid-item transition, the height twin of measureBeforeMount.
  const outerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState<number | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  useLayoutEffect(() => {
    const el = outerRef.current;
    const headerEl = headerRef.current;
    if (!el || !headerEl) return;

    setContainerHeight(el.clientHeight);
    setHeaderHeight(headerEl.offsetHeight);
    const observer = new ResizeObserver(() => {
      setContainerHeight(el.clientHeight);
      setHeaderHeight(headerEl.offsetHeight);
    });
    observer.observe(el);
    observer.observe(headerEl);
    return () => observer.disconnect();
  }, []);

  const rowHeight = useMemo(() => {
    if (containerHeight == null) return baseRowHeight;
    // Reserve the header, the inter-row gaps and RGL's vertical container padding (top + bottom, pinned to `margin`
    // below) so `fitRows` rows fit the visible height under the header.
    const fittedRowHeight = (containerHeight - headerHeight - (fitRows + 1) * margin[1]) / fitRows;
    return Math.min(baseRowHeight, Math.max(fittedRowHeight, 20));
  }, [containerHeight, headerHeight, baseRowHeight, fitRows, margin]);

  const handleDrag = useCallback(
    (_layout: Layout, oldItem: LayoutItem | null, newItem: LayoutItem | null, placeholder: LayoutItem | null) => {
      if (!oldItem || !newItem) return;
      newItem.w = oldItem.w;
      if (placeholder) placeholder.w = oldItem.w;
    },
    [],
  );

  return (
    <div
      ref={outerRef}
      data-testid={TEST_IDS.dashboardGrid}
      className="dashboard-grid-scroller scrollbar-hidden flex min-h-0 flex-1 flex-col overflow-auto"
    >
      <div ref={headerRef} className="w-full shrink-0">
        {header}
      </div>
      <div ref={containerRef} className="relative mx-auto w-full max-w-378 min-w-300 shrink-0">
        {mounted && containerHeight !== null && (
          <ResponsiveGridLayout
            className="layout"
            layouts={{ lg: layout }}
            breakpoints={{ lg: 0 }}
            cols={{ lg: GRID_COLS }}
            compactor={verticalCompactor}
            constraints={CONSTRAINTS}
            rowHeight={rowHeight}
            margin={margin}
            containerPadding={margin}
            width={width}
            resizeConfig={{ enabled: false, handles: ['s'] }}
            dragConfig={{ enabled: true, handle: '.widget-topbar-drag-handle', cancel: '.widget-topbar-action' }}
            onLayoutChange={onLayoutChange}
            onDrag={handleDrag}
          >
            {children}
          </ResponsiveGridLayout>
        )}
      </div>
    </div>
  );
};
