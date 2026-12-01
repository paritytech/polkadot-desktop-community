import { type PropsWithChildren, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';

type Props = PropsWithChildren<{
  pane: ReactNode;
  paneKey: string;
  keepPaneOnNarrow: boolean;
  actions: ReactNode;
}>;

// `h-screen`, not `min-h-screen`: `html` and `body` clip their overflow, so this root is the only element that can
// scroll the stacked narrow layout.
export const OnboardingLayout = ({ pane, paneKey, keepPaneOnNarrow, actions, children }: Props) => (
  <div className="grid h-screen w-screen grid-cols-1 overflow-y-auto bg-bg-surface-main text-fg-primary lg:grid-cols-2">
    <aside
      style={{ appRegion: 'drag' }}
      className={cnTw(
        'min-w-0 items-center justify-center border-b border-chrome-line bg-(image:--chrome-glass) py-10 lg:flex lg:border-e lg:border-b-0 lg:py-0',
        keepPaneOnNarrow ? 'flex' : 'hidden',
      )}
    >
      <div key={paneKey} className="flex motion-safe:animate-onboarding-swap">
        {pane}
      </div>
    </aside>
    <div className="flex min-w-0 flex-col px-12 pt-14 pb-10" style={{ appRegion: 'drag' }}>
      <div className="flex min-h-0 flex-1 flex-col justify-center">{children}</div>
      <div className="flex min-h-control items-center justify-end gap-2">{actions}</div>
    </div>
  </div>
);
