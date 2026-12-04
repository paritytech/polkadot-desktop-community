import { type Meta, type StoryObj } from '@storybook/react-vite';

import { Button } from '../Button/Button';
import { SurfaceHeader } from '../SurfaceHeader/SurfaceHeader';

import { Popover } from './Popover';

const meta: Meta<typeof Popover.Root> = {
  component: Popover.Root,
  title: 'Design System/kit/Popover',
};

export default meta;

type Story = StoryObj<typeof Popover.Root>;

export const Default: Story = {
  render: args => (
    <Popover.Root {...args}>
      <Popover.Trigger asChild>
        <Button>Open popover</Button>
      </Popover.Trigger>
      <Popover.Content>
        <p className="w-64 p-4 text-sm text-chrome-text">Popover content floats on the shared surface.</p>
      </Popover.Content>
    </Popover.Root>
  ),
};

export const Open: Story = {
  ...Default,
  args: { defaultOpen: true },
  decorators: [
    Story => (
      <div className="pb-32">
        <Story />
      </div>
    ),
  ],
};

const panelRows = Array.from({ length: 30 }, (_, i) => i + 1);

export const Panel: Story = {
  args: { defaultOpen: true },
  render: args => (
    <Popover.Root {...args}>
      <Popover.Trigger asChild>
        <Button>Open panel</Button>
      </Popover.Trigger>
      <Popover.Content>
        <Popover.Panel>
          <Popover.PanelScroll>
            <SurfaceHeader.Root inset="bar" sticky>
              <SurfaceHeader.Title>Panel</SurfaceHeader.Title>
            </SurfaceHeader.Root>
            {panelRows.map(n => (
              <p key={n} className="shrink-0 px-4 py-2 text-base text-chrome-text">
                Row {n}
              </p>
            ))}
          </Popover.PanelScroll>
        </Popover.Panel>
      </Popover.Content>
    </Popover.Root>
  ),
};
