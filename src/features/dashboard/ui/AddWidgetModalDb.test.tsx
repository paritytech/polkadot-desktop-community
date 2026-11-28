// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Dialog } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import { type AddableDashboardCard, addWidgetPanelTransformer, addableDashboardCardsPipeline } from '../di';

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

const renderCatalog = () => {
  render(
    <AddWidgetModalDb
      isOpen
      dashboardPages={[]}
      favoriteProductIds={new Set()}
      onClose={vi.fn()}
      onNavigateToDashboardPage={vi.fn()}
    />,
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
});
