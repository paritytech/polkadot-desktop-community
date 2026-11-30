import { type PropsWithChildren } from 'react';

import { ChatBubble } from '@/shared/components';
import { CheckIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';

type PreviewBubbleProps = PropsWithChildren<{ direction: 'outgoing' | 'incoming'; time: string }>;

const PreviewBubble = ({ direction, time, children }: PreviewBubbleProps) => (
  <div className={cnTw('flex', direction === 'outgoing' ? 'justify-end' : 'justify-start')}>
    <ChatBubble.Root direction={direction} tail>
      <ChatBubble.Body
        meta={
          <ChatBubble.Meta>
            {time}
            {direction === 'outgoing' && <CheckIcon className="size-3" />}
          </ChatBubble.Meta>
        }
      >
        {children}
      </ChatBubble.Body>
    </ChatBubble.Root>
  </div>
);

export const ThemePreview = () => {
  const { t } = useTranslation();

  return (
    <div
      aria-hidden
      data-testid={TEST_IDS.themePreview}
      className="chrome-rim flex flex-col gap-1 overflow-hidden rounded-2xl bg-bg-surface-container p-4 select-none"
    >
      <PreviewBubble direction="outgoing" time="2:33">
        {t('feature.themeToggle.preview.outgoingFirst')}
      </PreviewBubble>
      <PreviewBubble direction="incoming" time="2:33">
        {t('feature.themeToggle.preview.incoming')}
      </PreviewBubble>
      <PreviewBubble direction="outgoing" time="12:42">
        {t('feature.themeToggle.preview.outgoingSecond')}
      </PreviewBubble>
    </div>
  );
};
