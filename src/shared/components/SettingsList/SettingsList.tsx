import { type PropsWithChildren, type ReactNode } from 'react';

import { ScrollArea } from '../ScrollArea/ScrollArea';
import { SurfaceHeader } from '../SurfaceHeader/SurfaceHeader';

type Props = PropsWithChildren<{
  title: ReactNode;
  description?: ReactNode;
  onBack?: VoidFunction;
}>;

export const SettingsList = ({ title, description, onBack, children }: Props) => {
  return (
    <div className="flex min-h-0 flex-col overflow-hidden">
      <div className="flex w-full flex-col items-center bg-bg-surface-container">
        <div className="w-150 max-w-full">
          <SurfaceHeader.Root inset="bar">
            {onBack ? <SurfaceHeader.BackButton onClick={onBack} /> : null}
            <SurfaceHeader.Title>{title}</SurfaceHeader.Title>
            {description ? <SurfaceHeader.Description>{description}</SurfaceHeader.Description> : null}
          </SurfaceHeader.Root>
        </div>
      </div>
      <div className="min-h-0 shrink">
        <ScrollArea>
          <div className="flex min-h-0 flex-col items-center">
            <div className="flex min-h-0 w-150 max-w-full flex-col px-4 py-4">{children}</div>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
};
