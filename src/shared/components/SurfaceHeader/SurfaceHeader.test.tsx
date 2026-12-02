// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, type ReactNode } from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';

import { SurfaceHeader } from './SurfaceHeader';

function renderSurfaceHeader(children: ReactNode) {
  return render(children, { wrapper: TranslationProvider });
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
      <SurfaceHeader.Root inset="bar">
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
        <SurfaceHeader.Description>Description</SurfaceHeader.Description>
      </SurfaceHeader.Root>,
    );

    expect(container.querySelector('[data-slot="surface-header"]')).toHaveAttribute('data-inset', 'bar');
    expect(screen.getByText('Title')).toHaveClass('group-data-[inset=bar]/surface-header:truncate');
    expect(screen.getByText('Description')).toHaveClass('group-data-[inset=bar]/surface-header:truncate');
  });

  // happy-dom applies no CSS, so the case checks the wiring: the sticky classes and their @supports guard.
  it('sticks a bar only when asked', () => {
    const stickyClasses = [
      'sticky',
      'top-0',
      'z-10',
      'backdrop-blur-xl',
      'supports-[animation-timeline:scroll()]:animate-surface-header-scroll',
      'supports-[animation-timeline:scroll()]:[animation-timeline:scroll()]',
      'supports-[animation-timeline:scroll()]:[animation-range:0_1px]',
    ];
    const { container, rerender } = renderSurfaceHeader(
      <SurfaceHeader.Root inset="bar">
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );
    const stickyClassesOnRoot = () =>
      [...(container.querySelector('[data-slot="surface-header"]')?.classList ?? [])].filter(name =>
        stickyClasses.includes(name),
      );

    expect(stickyClassesOnRoot()).toEqual([]);

    rerender(
      <SurfaceHeader.Root inset="bar" sticky>
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );

    expect(container.querySelector('[data-slot="surface-header"]')).toHaveClass(...stickyClasses);
    expect(container.querySelector('[data-slot="surface-header"]')).not.toHaveClass('bg-chrome-surface/60');
  });

  it('allows sticky on a bar only', () => {
    type RootProps = ComponentProps<typeof SurfaceHeader.Root>;

    // A padded surface would leave its padding as a gap above a stuck header.
    expectTypeOf<{ sticky: true; children: null }>().not.toExtend<RootProps>();
    expectTypeOf<{ inset: 'bar'; sticky: true; children: null }>().toExtend<RootProps>();
    expectTypeOf<{ width: string; children: null }>().not.toExtend<RootProps>();
    expectTypeOf<{ inset: 'bar'; width: string; children: null }>().toExtend<RootProps>();
  });

  // happy-dom applies no CSS, so the case checks the wiring: the custom property and the padding classes that read it.
  it("caps and centres a bar's content when given a width", () => {
    const insetClasses = [
      '[--surface-header-inset:max(0rem,(100%-var(--surface-header-width,100%))/2)]',
      'ps-[calc(var(--surface-header-inset)+--spacing(4))]',
      'pe-[calc(var(--surface-header-inset)+--spacing(2))]',
    ];
    const { container, rerender } = renderSurfaceHeader(
      <SurfaceHeader.Root inset="bar">
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );
    const root = () => container.querySelector<HTMLElement>('[data-slot="surface-header"]');

    expect(root()?.style.getPropertyValue('--surface-header-width')).toBe('');
    expect(root()).toHaveClass(...insetClasses);

    rerender(
      <SurfaceHeader.Root inset="bar" width="37.5rem">
        <SurfaceHeader.Title>Title</SurfaceHeader.Title>
      </SurfaceHeader.Root>,
    );

    expect(root()?.style.getPropertyValue('--surface-header-width')).toBe('37.5rem');
    expect(root()).toHaveClass(...insetClasses);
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

  it('shows the destination on a labelled back button', async () => {
    const onClick = vi.fn();
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.BackButton label="Permissions" onClick={onClick} />
      </SurfaceHeader.Root>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Permissions' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('pulls a labelled back button back by its start padding', () => {
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.BackButton label="Apps" onClick={() => {}} />
      </SurfaceHeader.Root>,
    );

    const wrapper = screen.getByRole('button', { name: 'Apps' }).parentElement;

    expect(wrapper).toHaveClass('-ms-3');
    expect(wrapper).not.toHaveClass('-ms-2');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('keeps the icon-only back button pulled back by its inset', () => {
    renderSurfaceHeader(
      <SurfaceHeader.Root>
        <SurfaceHeader.BackButton onClick={() => {}} />
      </SurfaceHeader.Root>,
    );

    expect(screen.getByRole('button', { name: 'Back' }).parentElement).toHaveClass('-ms-2');
  });
});
