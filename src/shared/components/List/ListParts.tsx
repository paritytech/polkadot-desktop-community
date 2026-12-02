import { type PropsWithChildren, createContext, useContext } from 'react';

import { ChevronRightIcon } from '@/shared/icons';

type ListRowIds = { labelId: string; metaId: string; descriptionId: string };

export const ListRowIdsContext = createContext<Nullable<ListRowIds>>(null);

// Two rows only with a description: an empty second row would pull the spanning parts below the label's centre.
export const ListRowGrid = ({ children }: PropsWithChildren) => (
  <span className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center text-start has-data-[slot=list-description]:grid-rows-[auto_auto]">
    {children}
  </span>
);

export const ListIcon = ({ children }: PropsWithChildren) => (
  <span
    data-slot="list-icon"
    className="col-start-1 row-span-full me-3 flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl [&>svg]:size-5 [&>svg]:text-chrome-muted"
  >
    {children}
  </span>
);

export const ListLabel = ({ children }: PropsWithChildren) => {
  const ids = useContext(ListRowIdsContext);

  return (
    <span
      id={ids?.labelId}
      data-slot="list-label"
      className="col-start-2 row-start-1 min-w-0 truncate text-sm font-semibold text-chrome-text group-data-disabled/list-row:text-chrome-faint"
    >
      {children}
    </span>
  );
};

// No `truncate` on the cell: plain text wraps, and each element child is its own truncated line.
export const ListDescription = ({ children }: PropsWithChildren) => {
  const ids = useContext(ListRowIdsContext);

  return (
    <span
      id={ids?.descriptionId}
      data-slot="list-description"
      className="col-start-2 row-start-2 min-w-0 text-xs text-chrome-muted group-data-disabled/list-row:text-chrome-faint [&>*]:block [&>*]:truncate"
    >
      {children}
    </span>
  );
};

export const ListMeta = ({ children }: PropsWithChildren) => {
  const ids = useContext(ListRowIdsContext);

  return (
    <span
      id={ids?.metaId}
      data-slot="list-meta"
      className="col-start-3 row-span-full ms-3 shrink-0 text-xs text-chrome-muted empty:hidden"
    >
      {children}
    </span>
  );
};

export const ListChevron = () => (
  <ChevronRightIcon className="col-start-4 row-span-full ms-3 size-4 shrink-0 text-chrome-muted rtl:-scale-x-100" />
);
