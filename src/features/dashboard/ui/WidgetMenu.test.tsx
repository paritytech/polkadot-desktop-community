// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';

import { WidgetMenu } from './WidgetMenu';

const renderMenu = (menuItems?: React.ReactNode, sizes: ComponentProps<typeof WidgetMenu>['sizes'] = []) =>
  render(
    <TranslationProvider>
      <WidgetMenu
        sizes={sizes}
        currentSize={{ w: 1, h: 4 }}
        removeLabel="Remove Widget"
        menuItems={menuItems}
        isOpen
        onResize={vi.fn()}
        onRemove={vi.fn()}
        onOpenChange={vi.fn()}
      />
    </TranslationProvider>,
  );

describe('WidgetMenu', () => {
  it('renders contributed menuItems above the destructive Remove item', () => {
    renderMenu(<div data-testid="reload-item">Reload widget</div>);

    const reloadItem = screen.getByTestId('reload-item');
    const removeItem = screen.getByText('Remove Widget');

    expect(reloadItem).toBeTruthy();
    // menuItems must precede Remove in DOM order (Figma: …divider → Reload → Remove).
    expect(reloadItem.compareDocumentPosition(removeItem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the only size the widget is at as text, not as a choice', () => {
    renderMenu(undefined, ['medium']);

    expect(screen.getByText('Medium')).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Medium' })).toBeNull();
  });

  it('offers every size as a choice when there are several', () => {
    renderMenu(undefined, ['medium', 'threeQuarters']);

    expect(screen.getByRole('menuitem', { name: 'Medium' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: '3/4' })).toBeTruthy();
  });

  it('omits the menuItems region when no items are contributed', () => {
    renderMenu();

    expect(screen.queryByTestId('reload-item')).toBeNull();
    expect(screen.getByText('Remove Widget')).toBeTruthy();
  });
});
