import { type Meta, type StoryObj } from '@storybook/react-vite';

import { GlobeIcon } from '@/shared/icons';
import { List } from '../List/List';

import { SettingsSection } from './SettingsSection';

const meta: Meta<typeof SettingsSection> = {
  component: SettingsSection,
  title: 'Design System/kit/SettingsSection',
  decorators: [
    Story => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof SettingsSection>;

export const Plain: Story = {
  args: { title: 'Appearance', layout: 'plain', children: <p className="text-sm text-chrome-text">Section content</p> },
};

export const ListLayout: Story = {
  args: {
    layout: 'list',
    children: (
      <List.Root>
        <List.Item onClick={() => {}}>
          <List.Icon>
            <GlobeIcon />
          </List.Icon>
          <List.Label>Polkadot</List.Label>
          <List.Chevron />
        </List.Item>
        <List.Item onClick={() => {}}>
          <List.Icon>
            <GlobeIcon />
          </List.Icon>
          <List.Label>Kusama</List.Label>
          <List.Chevron />
        </List.Item>
      </List.Root>
    ),
  },
};
