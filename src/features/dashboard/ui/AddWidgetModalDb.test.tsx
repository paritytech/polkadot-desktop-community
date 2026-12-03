// @vitest-environment happy-dom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Dialog } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type AddableDashboardCard, addWidgetPanelTransformer, addableDashboardCardsPipeline } from '../di';
import { clearAddWidgetCatalogSource, publishAddWidgetCatalogSource } from '../state/addWidgetCatalog';

import { AddWidgetModalDb } from './AddWidgetModalDb';

const wrapper = ({ children }: PropsWithChildren) => <TranslationProvider locale="en">{children}</TranslationProvider>;

const nativeEntry: AddableDashboardCard = {
  kind: 'native:test',
  gridId: 'test',
  displayNameKey: 'feature.dashboard.addWidget.createFolder',
  widgetCard: {
    titleKey: 'feature.dashboard.addWidget.createFolder',
    descriptionKey: 'feature.dashboard.addWidget.createFolderDescription',
    previewVariant: 'small',
    sizeVariants: ['small'],
  },
  createCard: () => ({ payload: { kind: 'native:test' }, gridSize: { w: 1, h: 1 } }),
};

const secondEntry: AddableDashboardCard = {
  ...nativeEntry,
  kind: 'native:other',
  gridId: 'other',
  displayNameKey: 'feature.dashboard.addWidget.title',
};

const renderCatalog = () => {
  render(
    <AddWidgetModalDb isOpen dashboardCards={[]} favoriteProductIds={new Set()} onClose={vi.fn()} onViewDashboard={vi.fn()} />,
    { wrapper },
  );
};

afterEach(() => {
  addableDashboardCardsPipeline.resetHandlers();
  addWidgetPanelTransformer.resetHandlers();
});

describe('AddWidgetModalDb', () => {
  it('names the catalog by its own title', async () => {
    renderCatalog();

    expect(await screen.findByRole('dialog', { name: 'Add Widget' })).toBeInTheDocument();
  });

  it('keeps its name while a panel renders a title', async () => {
    addableDashboardCardsPipeline.registerHandler({ available: () => true, body: value => value.concat(nativeEntry) });
    addWidgetPanelTransformer.registerHandler({ available: () => true, body: () => <Dialog.Title>Panel title</Dialog.Title> });
    renderCatalog();

    await screen.findByRole('heading', { name: 'Panel title' });

    expect(screen.getByRole('dialog', { name: 'Add Widget' })).toBeInTheDocument();
  });

  it('narrows the catalog to the entries matching the search', async () => {
    const user = userEvent.setup();
    addableDashboardCardsPipeline.registerHandler({
      available: () => true,
      body: value => value.concat(nativeEntry, secondEntry),
    });
    renderCatalog();

    await waitFor(() => expect(screen.getAllByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveLength(2));
    await user.type(screen.getByRole('searchbox'), 'add wid');

    await waitFor(() => expect(screen.getAllByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveLength(1));
    expect(screen.getByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveTextContent('Add Widget');
  });

  it('shows a contributed entry with its caption, and finds it by the caption', async () => {
    const user = userEvent.setup();
    addableDashboardCardsPipeline.registerHandler({ available: () => true, body: value => value.concat(nativeEntry) });
    publishAddWidgetCatalogSource('test', {
      entries: [
        { kind: 'test:widget', id: 'w1', label: 'Weather', caption: 'weather.paseo', renderIcon: () => null, payload: null },
      ],
      pending: false,
      error: false,
    });

    try {
      renderCatalog();

      expect(await screen.findByText('weather.paseo')).toBeInTheDocument();
      await user.type(screen.getByRole('searchbox'), '.paseo');

      await waitFor(() => expect(screen.getAllByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveLength(1));
      expect(screen.getByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveTextContent('Weather');
    } finally {
      clearAddWidgetCatalogSource('test');
    }
  });

  it('lists a search-only entry only while the search matches it', async () => {
    const user = userEvent.setup();
    addableDashboardCardsPipeline.registerHandler({ available: () => true, body: value => value.concat(nativeEntry) });
    publishAddWidgetCatalogSource('test', {
      entries: [
        {
          kind: 'test:widget',
          id: 'w1',
          label: 'Weather',
          caption: 'weather.paseo',
          searchOnly: true,
          renderIcon: () => null,
          payload: null,
        },
      ],
      pending: true,
      error: false,
    });

    try {
      renderCatalog();

      await waitFor(() => expect(screen.getAllByTestId(TEST_IDS.addWidgetSidebarItem)).toHaveLength(1));
      expect(screen.queryByText('Weather')).toBeNull();
      expect(screen.queryByRole('status')).toBeNull();

      await user.type(screen.getByRole('searchbox'), 'weather');

      expect(await screen.findByText('weather.paseo')).toBeInTheDocument();
    } finally {
      clearAddWidgetCatalogSource('test');
    }
  });
});
