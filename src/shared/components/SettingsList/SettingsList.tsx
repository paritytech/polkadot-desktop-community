import { type PropsWithChildren, type ReactNode } from 'react';

import { ScrollArea } from '../ScrollArea/ScrollArea';
import { SurfaceHeader } from '../SurfaceHeader/SurfaceHeader';

type Props = PropsWithChildren<
  | {
      title: ReactNode;
      description?: ReactNode;
      back?: never;
    }
  | {
      /**
       * Makes the page a nested one: its header holds only a back button labelled with the page it returns to, with no
       * title or description.
       */
      back: { label: string; onClick: VoidFunction };
      title?: never;
      description?: never;
    }
>;

export const SettingsList = ({ title, description, back, children }: Props) => {
  return (
    <div className="flex min-h-0 flex-col overflow-hidden">
      <div className="min-h-0 shrink">
        <ScrollArea stickyHeader={description ? 'bar-with-description' : 'bar'}>
          {/* 37.5rem is the column's w-150, so the title lines up with the content. */}
          <SurfaceHeader.Root inset="bar" sticky width="37.5rem">
            {back ? (
              <SurfaceHeader.BackButton label={back.label} onClick={back.onClick} />
            ) : (
              <>
                <SurfaceHeader.Title>{title}</SurfaceHeader.Title>
                {description ? <SurfaceHeader.Description>{description}</SurfaceHeader.Description> : null}
              </>
            )}
          </SurfaceHeader.Root>
          <div className="flex min-h-0 flex-col items-center">
            <div className="flex min-h-0 w-150 max-w-full flex-col px-4 py-4">{children}</div>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
};
