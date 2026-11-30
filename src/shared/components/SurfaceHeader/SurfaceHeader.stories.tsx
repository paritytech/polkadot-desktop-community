import { type Meta, type StoryObj } from '@storybook/react-vite';
import { type PropsWithChildren } from 'react';

import { GlobeIcon, PlusIcon } from '@/shared/icons';
import { Avatar } from '../Avatar/Avatar';
import { DropdownMenu } from '../DropdownMenu/DropdownMenu';
import { FloatingSurface } from '../FloatingSurface/FloatingSurface';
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

const Nothing = () => null;

const unbreakableTitle = 'Averyveryverylongproductnamethatcarriesnospacesanywhereatall';
const unbreakableDescription = 'averyveryverylongdescriptionthatcarriesnospacesanywhereatall';

const addButton = (
  <IconButton label="Add" onClick={() => {}}>
    <PlusIcon />
  </IconButton>
);

const smallIcon = (
  <SurfaceHeader.Icon>
    <GlobeIcon />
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
      <Example caption='inset="none": glyph (20) + title'>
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
      <Example caption='inset="none": glyph (32) + title + description'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Icon>
            <GlobeIcon />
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
      <Example caption='inset="none": icon + title + empty trailing (collapses)'>
        <SurfaceHeader.Root>
          {smallIcon}
          <SurfaceHeader.Title>A product title long enough to run to the right edge</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>
            <Nothing />
          </SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </Example>
      <Example caption='inset="none": long unbreakable title + description (wraps)'>
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>{unbreakableTitle}</SurfaceHeader.Title>
          <SurfaceHeader.Description>{unbreakableDescription}</SurfaceHeader.Description>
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
      <Example caption="level 2 in a menu: DropdownMenu.Label">
        <FloatingSurface inset="menu">
          <DropdownMenu.Label>Size</DropdownMenu.Label>
        </FloatingSurface>
      </Example>
    </div>
  ),
};

const stickyRows = Array.from({ length: 30 }, (_, i) => i + 1);

export const Sticky: Story = {
  render: () => (
    <FloatingSurface>
      <div className="flex h-80 w-89 scroll-below-header-12 flex-col overflow-y-auto rounded-surface">
        <SurfaceHeader.Root inset="bar" sticky>
          {smallIcon}
          <SurfaceHeader.Title>Sticky bar</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>{addButton}</SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
        {stickyRows.map(n => (
          <p key={n} className="shrink-0 px-4 py-2 text-base text-chrome-text">
            Row {n}
          </p>
        ))}
      </div>
    </FloatingSurface>
  ),
};
