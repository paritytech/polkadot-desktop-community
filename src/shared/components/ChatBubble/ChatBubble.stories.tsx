import { type Meta, type StoryObj } from '@storybook/react-vite';
import { type PropsWithChildren } from 'react';

import { CheckIcon } from '@/shared/icons';

import { ChatBubble } from './ChatBubble';

const meta: Meta = {
  title: 'Design System/kit/ChatBubble',
};

export default meta;

type Story = StoryObj;

const Example = ({ caption, children }: PropsWithChildren<{ caption: string }>) => (
  <div className="flex flex-col gap-1">
    <p className="text-xs text-chrome-muted">{caption}</p>
    {children}
  </div>
);

const outgoingMeta = (
  <ChatBubble.Meta>
    12:42
    <CheckIcon className="size-3" />
  </ChatBubble.Meta>
);

const incomingMeta = <ChatBubble.Meta>2:33</ChatBubble.Meta>;

export const Combinations: Story = {
  render: () => (
    <div className="flex w-120 flex-col gap-6 bg-bg-surface-main p-4">
      <Example caption="outgoing">
        <div className="flex justify-end">
          <ChatBubble.Root direction="outgoing">
            <ChatBubble.Body meta={outgoingMeta}>Hey, are we still on for tonight?</ChatBubble.Body>
          </ChatBubble.Root>
        </div>
      </Example>
      <Example caption="outgoing + tail">
        <div className="flex justify-end">
          <ChatBubble.Root direction="outgoing" tail>
            <ChatBubble.Body meta={outgoingMeta}>See you at eight.</ChatBubble.Body>
          </ChatBubble.Root>
        </div>
      </Example>
      <Example caption="incoming">
        <div className="flex justify-start">
          <ChatBubble.Root direction="incoming">
            <ChatBubble.Body meta={incomingMeta}>Yes, still on.</ChatBubble.Body>
          </ChatBubble.Root>
        </div>
      </Example>
      <Example caption="incoming + tail">
        <div className="flex justify-start">
          <ChatBubble.Root direction="incoming" tail>
            <ChatBubble.Body meta={incomingMeta}>
              A longer reply that wraps onto a second line, so the time sits on the baseline of the last one.
            </ChatBubble.Body>
          </ChatBubble.Root>
        </div>
      </Example>
    </div>
  ),
};
