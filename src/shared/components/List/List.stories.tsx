import { type Meta, type StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { GlobeIcon, TrashIcon } from '@/shared/icons';
import { IconButton } from '../IconButton/IconButton';

import { List } from './List';

const meta: Meta<typeof List.Root> = {
  component: List.Root,
  title: 'Design System/kit/List',
  parameters: { controls: { disable: true } },
  decorators: [
    Story => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof List.Root>;

export const Rows: Story = {
  render: () => (
    <List.Root>
      <List.Item onClick={() => {}}>
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>Navigable</List.Label>
        <List.Description>Opens a page</List.Description>
        <List.Chevron />
      </List.Item>
      <List.Item onClick={() => {}}>
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>With meta</List.Label>
        <List.Meta>12 items</List.Meta>
      </List.Item>
      <List.Item selected onClick={() => {}}>
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>Selected</List.Label>
      </List.Item>
      <List.Item disabled onClick={() => {}}>
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>Disabled</List.Label>
        <List.Description>Not available</List.Description>
      </List.Item>
      <List.Item
        action={
          <IconButton label="Delete" onClick={() => {}}>
            <TrashIcon />
          </IconButton>
        }
        onClick={() => {}}
      >
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>With action</List.Label>
        <List.Description>Action keeps its own clicks</List.Description>
      </List.Item>
      <List.Item>
        <List.Icon>
          <GlobeIcon />
        </List.Icon>
        <List.Label>Static</List.Label>
        <List.Description>No click handler</List.Description>
      </List.Item>
    </List.Root>
  ),
};

export const Disclosure: Story = {
  render: () => (
    <List.Root>
      <List.Disclosure
        details={
          <>
            <List.Item>
              <List.Label>Polkadot</List.Label>
              <List.Description>Relay chain</List.Description>
            </List.Item>
            <List.Item
              action={
                <IconButton label="Delete" onClick={() => {}}>
                  <TrashIcon />
                </IconButton>
              }
            >
              <List.Label>Kusama</List.Label>
              <List.Description>Canary network</List.Description>
            </List.Item>
          </>
        }
      >
        <List.Label>Networks</List.Label>
        <List.Meta>2</List.Meta>
      </List.Disclosure>
    </List.Root>
  ),
};

const RadioRows = () => {
  const [value, setValue] = useState('light');

  return (
    <List.RadioGroup label="Appearance" value={value} onValueChange={setValue}>
      <List.RadioItem value="light">
        <List.Label>Light</List.Label>
        <List.Description>Bright surfaces.</List.Description>
      </List.RadioItem>
      <List.RadioItem value="dark">
        <List.Label>Dark</List.Label>
        <List.Description>
          Dim surfaces for low light, with a description long enough that it has to wrap onto a second line inside the text
          column.
        </List.Description>
      </List.RadioItem>
      <List.RadioItem value="system">
        <List.Label>System</List.Label>
      </List.RadioItem>
    </List.RadioGroup>
  );
};

export const Radio: Story = {
  render: () => <RadioRows />,
};

export const Bare: Story = {
  render: () => (
    <div className="flex flex-col">
      <List.Item onClick={() => {}}>
        <List.Label>Alice</List.Label>
        <List.Description>Last message</List.Description>
      </List.Item>
      <List.Item onClick={() => {}}>
        <List.Label>Bob</List.Label>
        <List.Description>Last message</List.Description>
      </List.Item>
    </div>
  ),
};
