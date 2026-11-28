// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';

import { SurfaceHeader } from './SurfaceHeader';

function renderSurfaceHeader(children: ReactNode) {
  return render(<TranslationProvider>{children}</TranslationProvider>);
}

describe('SurfaceHeader', () => {
  it('renders the title as a level 2 heading and the description as a paragraph', () => {
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        <SurfaceHeader.Description>Description</SurfaceHeader.Description>
      </SurfaceHeader.Root>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByText('Description').tagName).toBe('P');
  });

  it('renders a div, not a banner landmark', () => {
    const { container } = renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );

    expect(container.querySelector('[data-slot="surface-header"]')?.tagName).toBe('DIV');
    expect(screen.queryByRole('banner')).toBeNull();
  });

  // happy-dom applies no CSS, so the case checks the wiring: the inset marker and the classes keyed to it.
  it('marks a bar so its title and description truncate', () => {
    const { container, rerender } = renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );

    expect(container.querySelector('[data-slot="surface-header"]')).toHaveAttribute('data-inset', 'none');

    rerender(
      <TranslationProvider>
        <SurfaceHeader.Root inset="bar">
          <SurfaceHeader.Title>Title</SurfaceHeader.Title>
          <SurfaceHeader.Description>Description</SurfaceHeader.Description>
        </SurfaceHeader.Root>
      </TranslationProvider>,
    );

    expect(container.querySelector('[data-slot="surface-header"]')).toHaveAttribute('data-inset', 'bar');
    expect(screen.getByText('Title')).toHaveClass('group-data-[inset=bar]/surface-header:truncate');
    expect(screen.getByText('Description')).toHaveClass('group-data-[inset=bar]/surface-header:truncate');
  });

  it('places each part in its own column whatever the child order', () => {
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.Trailing>
          <span>Trailing</span>
        </SurfaceHeader.Trailing>
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        <SurfaceHeader.Icon>
          <span>Icon</span>
        </SurfaceHeader.Icon>
        <SurfaceHeader.BackButton onClick={vi.fn()} />
      </SurfaceHeader.Root>,
    );

    const backWrapper = screen.getByRole('button', { name: 'Back' }).parentElement;

    expect(backWrapper).toHaveClass('col-start-1', 'row-span-full');
    expect(screen.getByText('Icon').parentElement).toHaveClass('col-start-2');
    expect(screen.getByText('Title')).toHaveClass('col-start-3');
    expect(screen.getByText('Trailing').parentElement).toHaveClass('col-start-4');
  });

  it('labels the back button and calls onClick', async () => {
    const onClick = vi.fn();
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.BackButton onClick={onClick} />
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders the actions after the title', () => {
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.Title>A very long room name</SurfaceHeader.Title>
        <SurfaceHeader.Description>Subtitle</SurfaceHeader.Description>
        <SurfaceHeader.Trailing>
          <button type="button">Expand</button>
        </SurfaceHeader.Trailing>
      </SurfaceHeader.Root>,
    );

    const title = screen.getByText('A very long room name');
    const action = screen.getByRole('button', { name: 'Expand' });

    expect(title.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
