import { type Meta, type StoryObj } from '@storybook/react-vite';
import { type ComponentProps, useState } from 'react';

import { Button } from '../Button/Button';

import { MessageScroller } from './MessageScroller';

const meta: Meta<typeof MessageScroller.Provider> = {
  component: MessageScroller.Provider,
  title: 'Design System/kit/MessageScroller',
};

export default meta;

type Story = StoryObj<typeof MessageScroller.Provider>;

const ConversationDemo = (args: ComponentProps<typeof MessageScroller.Provider>) => {
  const [rowCount, setRowCount] = useState(40);

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex h-64 w-72 flex-col rounded-lg border border-chrome-line">
        <MessageScroller.Provider {...args}>
          <MessageScroller.Root>
            <MessageScroller.Viewport label="Messages">
              <MessageScroller.Content className="px-3 py-2">
                {Array.from({ length: rowCount }, (_, index) => (
                  <MessageScroller.Item key={index} messageId={`row-${index}`} className="py-1">
                    <p className="text-sm text-chrome-text">Message {index + 1}</p>
                  </MessageScroller.Item>
                ))}
              </MessageScroller.Content>
            </MessageScroller.Viewport>
          </MessageScroller.Root>
        </MessageScroller.Provider>
      </div>
      <Button onClick={() => setRowCount(count => count + 1)}>Append a message</Button>
    </div>
  );
};

export const Conversation: Story = {
  args: { autoScroll: true },
  render: args => <ConversationDemo {...args} />,
};
