import { type Meta, type StoryObj } from '@storybook/react-vite';
import { type PropsWithChildren } from 'react';

import { GlobeIcon, PlusIcon } from '@/shared/icons';
import { AppIcon } from '../AppIcon/AppIcon';
import { Avatar } from '../Avatar/Avatar';
import { IconButton } from '../IconButton/IconButton';
import { SectionLabel } from '../SectionLabel/SectionLabel';

import { SurfaceHeader } from './SurfaceHeader';

const meta: Meta = {
  title: 'Design System/kit/SurfaceHeader',
};

export default meta;

type Story = StoryObj;

const Example = ({ caption, children }: PropsWithChildren<{ caption: string }>) => (
  <div className="flex flex-col gap-1">
    <p className="text-xs text-chrome-muted">{caption}</p>
    {children}
  </div>
);

const StatusDot = () => <span className="size-2 rounded-full bg-fg-success" />;

const addButton = (
  <IconButton label="Add" onClick={() => {}}>
    <PlusIcon />
  </IconButton>
);

const smallIcon = (
  <SurfaceHeader.Icon>
    <AppIcon size="24" alt="">
      <GlobeIcon className="size-4" />
    </AppIcon>
  </SurfaceHeader.Icon>
);

export const Combinations: Story = {
  render: () => (
    <div className="flex w-96 flex-col gap-6 bg-bg-surface-container p-4">
      <Example caption='inset="none": title'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": title + description'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Description>Description</SurfaceHeader.Description>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": title + trailing status dot'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>
            <StatusDot />
          </SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": icon (24) + title'>
        <SurfaceHeader.Root>
          {smallIcon}
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": icon (40) + title + description'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Icon>
            <Avatar size="40" label="Alice" />
          </SurfaceHeader.Icon>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Description>Description</SurfaceHeader.Description>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": back + title'>
        <SurfaceHeader.Root>
          <SurfaceHeader.BackButton onClick={() => {}} />
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": back + icon + title + description + trailing'>
        <SurfaceHeader.Root>
          <SurfaceHeader.BackButton onClick={() => {}} />
          <SurfaceHeader.Icon>
            <Avatar size="40" label="Alice" />
          </SurfaceHeader.Icon>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Description>Description</SurfaceHeader.Description>
          <SurfaceHeader.Trailing>{addButton}</SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="bar": title'>
        <SurfaceHeader.Root inset="bar">
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="bar": back + title'>
        <SurfaceHeader.Root inset="bar">
          <SurfaceHeader.BackButton onClick={() => {}} />
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="bar": icon + title + trailing'>
        <SurfaceHeader.Root inset="bar">
          {smallIcon}
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>{addButton}</SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="bar": title + description'>
        <SurfaceHeader.Root inset="bar">
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Description>Description</SurfaceHeader.Description>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="bar": back + icon + title + trailing'>
        <SurfaceHeader.Root inset="bar">
          <SurfaceHeader.BackButton onClick={() => {}} />
          {smallIcon}
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>{addButton}</SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </Example>
      <Example caption="level 2: SectionLabel under a level 1 header">
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        </SurfaceHeader.Root>
        <SectionLabel>Section</SectionLabel>
      </Example>
    </div>
  ),
};
