import { type ReactNode } from 'react';

import { SquareDashedIcon } from '@/shared/icons';
import { cnTw } from '@/shared/utils';

const iconSlotClassName = cnTw('flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md text-fg-secondary');

type AddWidgetSidebarIconProps = {
  alt: string;
  imageUrl?: string | null;
  children?: ReactNode;
};

export const AddWidgetSidebarIcon = ({ alt, imageUrl, children }: AddWidgetSidebarIconProps) => {
  if (imageUrl) {
    return (
      <span className={iconSlotClassName}>
        <img src={imageUrl} alt={alt} className="size-full object-cover" draggable={false} />
      </span>
    );
  }

  if (children) {
    return (
      <span
        className={cnTw(
          iconSlotClassName,
          '**:data-[slot=app-icon]:size-8 **:data-[slot=app-icon]:rounded-md **:data-[slot=app-icon]:bg-transparent **:data-[slot=app-icon]:shadow-none',
          '[&_[data-slot=app-icon]_img]:size-full [&_[data-slot=app-icon]_img]:rounded-md',
          '[&_svg]:size-5',
        )}
      >
        {children}
      </span>
    );
  }

  return (
    <span className={iconSlotClassName}>
      <SquareDashedIcon className="size-5" />
    </span>
  );
};
