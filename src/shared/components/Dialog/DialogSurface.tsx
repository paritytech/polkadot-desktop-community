import { type ComponentProps } from 'react';

import { cnTw } from '@/shared/utils';

type DialogScrimProps = Omit<ComponentProps<'div'>, 'className'>;

// A press on the scrim over the window's drag region must close the dialog, not drag the window.
export const DialogScrim = ({ style, ...rest }: DialogScrimProps) => {
  return (
    <div
      {...rest}
      className="fixed inset-0 z-50 animate-scrim-in bg-chrome-scrim data-[state=closed]:animate-scrim-out motion-reduce:[animation-duration:0.01ms] motion-reduce:data-[state=closed]:[animation-duration:0.01ms]"
      style={{ ...style, appRegion: 'no-drag' }}
    />
  );
};

type DialogCardProps = Omit<ComponentProps<'div'>, 'className'> & {
  width?: 'sm' | 'md' | 'lg' | 'xl';
  height?: 'content' | 'tall';
};

// Centred by `inset-0 m-auto` with a definite or fit height, so the entry animation's `translate` never fights a
// centring translate.
export const DialogCard = ({ width = 'sm', height = 'content', style, ...rest }: DialogCardProps) => {
  return (
    <div
      {...rest}
      className={cnTw(
        'group/dialog chrome-rim fixed inset-0 z-50 m-auto flex max-h-[calc(100dvh-3rem)] w-[calc(100%-2rem)] animate-dialog-in flex-col gap-4 rounded-surface bg-(image:--chrome-glass) p-5 text-chrome-text shadow-chrome-pop backdrop-blur-2xl backdrop-saturate-150 outline-none data-[state=closed]:animate-dialog-out motion-reduce:[animation-duration:0.01ms] motion-reduce:data-[state=closed]:[animation-duration:0.01ms]',
        width === 'sm' && 'max-w-100',
        width === 'md' && 'max-w-140',
        width === 'lg' && 'max-w-180',
        width === 'xl' && 'max-w-224',
        height === 'content' && 'h-fit overflow-y-auto',
        height === 'tall' && 'h-150 overflow-hidden',
      )}
      style={{ ...style, appRegion: 'no-drag' }}
    />
  );
};

type DialogFooterProps = Omit<ComponentProps<'div'>, 'className'>;

export const DialogFooter = (props: DialogFooterProps) => {
  return <div {...props} className="grid auto-cols-fr grid-flow-col gap-2" />;
};
