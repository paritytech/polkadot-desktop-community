import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { type ComponentProps, type PropsWithChildren } from 'react';

import { FloatingSurface } from '../FloatingSurface/FloatingSurface';
import { MenuDivider } from '../MenuRow/MenuDivider';
import { MenuRow } from '../MenuRow/MenuRow';
import { SectionLabel } from '../SectionLabel/SectionLabel';

type DropdownMenuContentProps = Omit<ComponentProps<typeof DropdownMenuPrimitive.Content>, 'className' | 'asChild'>;

type DropdownMenuItemProps = Omit<ComponentProps<typeof DropdownMenuPrimitive.Item>, 'className' | 'asChild'> & {
  variant?: 'default' | 'danger';
};

type DropdownMenuSeparatorProps = Omit<ComponentProps<typeof DropdownMenuPrimitive.Separator>, 'className' | 'asChild'>;

const DropdownMenuContent = ({ sideOffset = 8, collisionPadding = 8, style, children, ...props }: DropdownMenuContentProps) => {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        asChild
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        style={{
          transformOrigin: 'var(--radix-dropdown-menu-content-transform-origin)',
          maxHeight: 'var(--radix-dropdown-menu-content-available-height)',
          ...style,
        }}
        {...props}
      >
        <FloatingSurface inset="menu">{children}</FloatingSurface>
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
};

const DropdownMenuItem = ({ variant, children, ...props }: DropdownMenuItemProps) => {
  return (
    <DropdownMenuPrimitive.Item asChild {...props}>
      <MenuRow variant={variant}>{children}</MenuRow>
    </DropdownMenuPrimitive.Item>
  );
};

const DropdownMenuSeparator = (props: DropdownMenuSeparatorProps) => {
  return (
    <DropdownMenuPrimitive.Separator asChild {...props}>
      <MenuDivider />
    </DropdownMenuPrimitive.Separator>
  );
};

// A row that shows a value instead of offering an action: a row's look, not focusable or selectable.
const DropdownMenuText = ({ children }: PropsWithChildren) => <MenuRow interactive={false}>{children}</MenuRow>;

// The menu surface's `p-1`, this `px-2` and the label's `px-1` start the text 16 px in, where a row's icon starts.
const DropdownMenuLabel = ({ children }: PropsWithChildren) => (
  <DropdownMenuPrimitive.Label className="px-2 pt-2 pb-1">
    <SectionLabel as="div">{children}</SectionLabel>
  </DropdownMenuPrimitive.Label>
);

/**
 * dot.li's glass dropdown menu over Radix: rows on the shared menu surface, 8 from its trigger and from the window edge
 * by default.
 */
export const DropdownMenu = {
  Root: DropdownMenuPrimitive.Root,
  Trigger: DropdownMenuPrimitive.Trigger,
  Content: DropdownMenuContent,
  Item: DropdownMenuItem,
  Label: DropdownMenuLabel,
  Text: DropdownMenuText,
  Separator: DropdownMenuSeparator,
};
