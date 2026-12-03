import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { type PropsWithChildren } from 'react';

import { cnTw } from '@/shared/utils';

type Props = PropsWithChildren<{
  itemId: string;
}>;

// The whole tile is the drag handle (pointer `listeners` only): the PointerSensor's
// activation distance keeps a plain click (open) and the tile's menu button working.
export const SortableFavorite = ({ itemId, children }: Props) => {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: itemId });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className={cnTw('touch-none', isDragging && 'z-10 opacity-80')} {...listeners}>
      {children}
    </div>
  );
};
