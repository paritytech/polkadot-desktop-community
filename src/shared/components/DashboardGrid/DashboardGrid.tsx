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
// The grid container is centered and clamped to this px range; the per-column width is derived
// from the clamped width, so anything matching widget proportions must clamp identically.
export const GRID_MAX_WIDTH = 1660;
export const GRID_MIN_WIDTH = 1366;

/**
 * CSS width of a widget spanning `span` grid columns, returned as a `calc(...)` string. It stays
 * responsive via CSS `clamp()` with no measurement, mirroring how widgets reflow. Single source of
 * truth for surfaces that must line up with widget columns (e.g. the settings and chat side menus).
 *
 * The clamp is sized against `100vw`, not `100%`, on purpose: the dashboard grid measures the full
 * `main` width (it carries no horizontal padding) and `main` spans the whole viewport (the header is
 * a separate top row, there is no left rail). Consuming surfaces wrap the menu in their own padding
 * (e.g. `p-2`), which would shrink a `100%` base and desync the column width — `100vw` keeps the
 * base identical to the grid's regardless of that padding.
 */
export function widgetSpanWidthCss(span: number): string {
  const clampedWidth = `clamp(${GRID_MIN_WIDTH}px, 100vw, ${GRID_MAX_WIDTH}px)`;
  const columns = `(${clampedWidth} - ${GRID_MARGIN * (GRID_COLS + 1)}px) / ${GRID_COLS} * ${span}`;
  const gutters = GRID_MARGIN * (span - 1);

  return gutters > 0 ? `calc(${columns} + ${gutters}px)` : `calc(${columns})`;
}

export const DASHBOARD_GRID_SNAP_Y_STEP = 8 / 4;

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
  const [containerHeight, setContainerHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    setContainerHeight(el.clientHeight);
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rowHeight = useMemo(() => {
    if (containerHeight == null) return baseRowHeight;
    // Reserve the inter-row gaps plus RGL's vertical container padding (top + bottom, pinned to `margin` below) so
    // `fitRows` rows fit the visible height.
    const fittedRowHeight = (containerHeight - (fitRows + 1) * margin[1]) / fitRows;
    return Math.min(baseRowHeight, Math.max(fittedRowHeight, 20));
  }, [containerHeight, baseRowHeight, fitRows, margin]);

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
      className="scrollbar-hidden flex min-h-0 flex-1 items-start overflow-auto"
    >
      <div
        ref={containerRef}
        className="relative mx-auto w-full shrink-0"
        style={{ maxWidth: GRID_MAX_WIDTH, minWidth: GRID_MIN_WIDTH }}
      >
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
