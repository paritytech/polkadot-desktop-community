// @vitest-environment happy-dom

import { type ButtonProps, type ButtonVariant, type Modifier, type TextFieldProps, type TypographyStyle } from '@parity/truapi';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act, useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RendererTree } from './RendererTree';
import { type RenderSink, type RenderStatus, type RendererTreeNode } from './types';

// The widget subscribes only while on screen; jsdom/happy-dom report no
// intersections, so drive the observer directly.
vi.mock(import('@/shared/hooks'), async importOriginal => {
  const actual = await importOriginal();

  return {
    ...actual,
    useIntersectionObserver: (_ref: unknown, callback: (entry: IntersectionObserverEntry) => void) => {
      // Once, in an effect — calling it during render would re-enter setState on every
      // pass and blow the render limit.
      useEffect(() => {
        callback({ isIntersecting: true } as IntersectionObserverEntry);
      }, [callback]);
    },
  };
});

const textTree = (text: string): RendererTreeNode => ({ tag: 'String', value: { text } });

const text = (content: string): RendererTreeNode => ({
  tag: 'Text',
  value: { modifiers: [], props: {}, children: [textTree(content)] },
});

const box = (modifiers: Modifier[], children: RendererTreeNode[] = []): RendererTreeNode => ({
  tag: 'Box',
  value: { modifiers, props: {}, children },
});

const spacer = (modifiers: Modifier[]): RendererTreeNode => ({ tag: 'Spacer', value: { modifiers } });

const button = (props: ButtonProps, modifiers: Modifier[] = []): RendererTreeNode => ({
  tag: 'Button',
  value: { modifiers, props, children: [] },
});

const textField = (props: TextFieldProps, modifiers: Modifier[] = []): RendererTreeNode => ({
  tag: 'TextField',
  value: { modifiers, props },
});

function rootNode(container: HTMLElement): HTMLElement {
  const node = container.firstElementChild?.firstElementChild?.firstElementChild;
  if (!(node instanceof HTMLElement)) throw new Error('no root node drawn');

  return node;
}

function childAt(element: HTMLElement, index: number): HTMLElement {
  const child = element.children[index];
  if (!(child instanceof HTMLElement)) throw new Error(`no child at ${index}`);

  return child;
}

function renderWithSink({ onStatusChange }: { onStatusChange?: (status: RenderStatus) => void } = {}) {
  // A holder, not a `let`: TypeScript narrows a closure-assigned local back to its
  // initializer here and the null check below would leave it `never`.
  const holder: { current: Nullable<RenderSink> } = { current: null };
  const teardown = vi.fn();
  const onAction = vi.fn();

  const view = render(
    <RendererTree
      productId="demo.dot"
      subscribe={next => {
        holder.current = next;

        return teardown;
      }}
      onAction={onAction}
      onStatusChange={onStatusChange}
    />,
  );

  const sink = holder.current;
  if (!sink) throw new Error('subscribe was never called');

  return { sink, teardown, unmount: view.unmount, container: view.container, onAction };
}

describe('RendererTree', () => {
  it('draws the tree the product pushes', () => {
    const { sink } = renderWithSink();

    act(() => sink.onNode(textTree('hello')));

    expect(screen.getByText('hello')).toBeInTheDocument();
  });

  it('draws a labelled text field and a button as host controls', () => {
    const { sink } = renderWithSink();

    act(() =>
      sink.onNode({
        tag: 'Column',
        value: {
          modifiers: [],
          props: {},
          children: [
            {
              tag: 'TextField',
              value: { modifiers: [], props: { text: 'draft', label: 'Amount' } },
            },
            {
              tag: 'Button',
              value: { modifiers: [], props: { text: 'Send' }, children: [] },
            },
          ],
        },
      }),
    );

    expect(screen.getByLabelText('Amount')).toHaveValue('draft');
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('replaces the tree on each update rather than patching', () => {
    const { sink } = renderWithSink();

    act(() => sink.onNode(textTree('first')));
    act(() => sink.onNode(textTree('second')));

    expect(screen.queryByText('first')).not.toBeInTheDocument();
    expect(screen.getByText('second')).toBeInTheDocument();
  });

  // The contract that matters: a product that fails halfway must not leave what it
  // managed to draw on screen, where it reads as its finished output.
  it('drops the partial tree when the render fails', () => {
    const { sink } = renderWithSink();

    act(() => sink.onNode(textTree('half a message')));
    expect(screen.getByText('half a message')).toBeInTheDocument();

    act(() => sink.onError());

    expect(screen.queryByText('half a message')).not.toBeInTheDocument();
  });

  // A live tree is work the product's worker is doing; a message scrolled off or a
  // list unmounted has to stop paying for it.
  it('tears the subscription down on unmount', () => {
    const { teardown, unmount } = renderWithSink();

    expect(teardown).not.toHaveBeenCalled();

    act(() => unmount());

    expect(teardown).toHaveBeenCalledTimes(1);
  });

  it('reports drawn when a tree arrives', () => {
    const onStatusChange = vi.fn();
    const { sink } = renderWithSink({ onStatusChange });

    act(() => sink.onNode(text('hi')));

    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'drawn' }));
  });

  it('reports the tree it drew', () => {
    const onStatusChange = vi.fn();
    const { sink } = renderWithSink({ onStatusChange });

    act(() => sink.onNode(text('hi')));

    expect(onStatusChange).toHaveBeenLastCalledWith({ status: 'drawn', node: text('hi') });
  });

  it('reports failed when the render fails', () => {
    const onStatusChange = vi.fn();
    const { sink } = renderWithSink({ onStatusChange });

    act(() => sink.onNode(text('hi')));
    act(() => sink.onError());

    expect(onStatusChange).toHaveBeenLastCalledWith({ status: 'failed' });
    expect(screen.queryByText('hi')).not.toBeInTheDocument();
  });

  // Cancellation is the host's own doing, so it must not read as the product failing.
  it('reports nothing when the host tears the subscription down', () => {
    const onStatusChange = vi.fn();
    const { sink, teardown, unmount } = renderWithSink({ onStatusChange });

    act(() => sink.onNode(text('hi')));
    act(() => unmount());

    expect(teardown).toHaveBeenCalledTimes(1);
    expect(onStatusChange.mock.calls).toEqual([[{ status: 'drawn', node: expect.anything() }]]);
  });

  describe('theme', () => {
    it('pins the colours to the theme it is given', () => {
      const { container } = render(
        <RendererTree productId="demo.dot" theme="berlin-night" subscribe={() => () => {}} onAction={() => {}} />,
      );

      expect(container.firstElementChild).toHaveAttribute('data-ds-theme', 'berlin-night');
    });

    it("follows the app's theme without one", () => {
      const { container } = render(<RendererTree productId="demo.dot" subscribe={() => () => {}} onAction={() => {}} />);

      expect(container.firstElementChild).not.toHaveAttribute('data-ds-theme');
    });
  });

  describe('readOnly', () => {
    const controls: RendererTreeNode = {
      tag: 'Column',
      value: {
        modifiers: [],
        props: {},
        children: [
          button({ text: 'Vote', clickAction: 'vote' }),
          textField({ text: '', label: 'Amount', valueChangeAction: 'amount' }),
        ],
      },
    };

    function renderControls(readOnly?: boolean) {
      render(
        <RendererTree
          productId="demo.dot"
          readOnly={readOnly}
          subscribe={sink => {
            sink.onNode(controls);

            return () => {};
          }}
          onAction={() => {}}
        />,
      );
    }

    it('lets no control take focus in a read-only tree', () => {
      renderControls(true);

      const vote = screen.getByRole('button', { name: 'Vote' });
      const amount = screen.getByLabelText('Amount');
      act(() => vote.focus());
      expect(vote).not.toHaveFocus();
      act(() => amount.focus());
      expect(amount).not.toHaveFocus();
    });

    it('lets its controls take focus in a tree that is not read-only', () => {
      renderControls();

      const vote = screen.getByRole('button', { name: 'Vote' });
      const amount = screen.getByLabelText('Amount');
      act(() => vote.focus());
      expect(vote).toHaveFocus();
      act(() => amount.focus());
      expect(amount).toHaveFocus();
    });
  });

  describe('layout', () => {
    it("gives the root the parent's height", () => {
      const { container } = renderWithSink();

      expect(container.firstElementChild).toHaveClass('h-full');
    });

    it('scales the tree from the font size its host sets', () => {
      const { container } = renderWithSink();

      const inner = container.firstElementChild?.firstElementChild;
      expect(container.firstElementChild).not.toHaveClass('@container');
      if (!(inner instanceof HTMLElement)) throw new Error('no inner tree element');
      expect(inner.style.fontSize).toBe('1em');
      expect(inner.style.lineHeight).toBe('1.22');
      expect(inner.style.fontFamily).toContain('Inter');
      expect(inner).toHaveClass('flex', 'h-full', 'flex-col', 'items-start');
    });

    it('draws a bare string root', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(textTree('hi')));
      expect(screen.getByText('hi')).toBeInTheDocument();

      act(() => sink.onNode({ tag: 'Nil' }));
      expect(container.firstElementChild?.firstElementChild?.firstElementChild).toBeNull();
    });

    it('stacks Box children in one cell at the top start', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(box([], [text('a'), text('b')])));

      const root = rootNode(container);
      expect(root).toHaveStyle({ alignItems: 'start', justifyItems: 'start' });
      expect(childAt(root, 0).style.gridArea).toBe('1 / 1');
      expect(childAt(root, 1).style.gridArea).toBe('1 / 1');
    });

    it('aligns Column children to the start and Row children to the top', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode({ tag: 'Column', value: { modifiers: [], props: {}, children: [] } }));
      expect(rootNode(container)).toHaveStyle({ alignItems: 'flex-start' });

      act(() => sink.onNode({ tag: 'Row', value: { modifiers: [], props: {}, children: [] } }));
      expect(rootNode(container)).toHaveStyle({ alignItems: 'flex-start' });
    });

    it('hugs the root unless it fills', () => {
      const { sink, container } = renderWithSink();

      expect(container.firstElementChild?.firstElementChild).toHaveClass('items-start');

      act(() => sink.onNode(box([{ tag: 'FillWidth', value: true }])));
      expect(rootNode(container)).toHaveStyle({ alignSelf: 'stretch' });
    });

    it('keeps padding outside a fixed size', () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode(
          box([
            { tag: 'Width', value: 100 },
            { tag: 'Padding', value: { top: 8, end: 16 } },
          ]),
        ),
      );

      const root = rootNode(container);
      expect(root.style.boxSizing).toBe('content-box');
      expect(root.style.width).toBe('6.25em');
      expect(root.style.padding).toBe('0.5em 1em');
    });

    it('draws a border inside the node', () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode(box([{ tag: 'Border', value: { width: 2, color: 'FgPrimary', shape: { tag: 'Rounded', value: 8 } } }])),
      );

      const root = rootNode(container);
      expect(root.style.outlineWidth).toBe('0.125em');
      expect(root.style.outlineStyle).toBe('solid');
      expect(root.style.outlineOffset).toBe('-0.125em');
      expect(root.style.borderRadius).toBe('0.625em');
      expect(root.style.outlineColor).toBe('var(--ds-fg-primary)');
      expect(root.style.borderWidth).toBe('');
    });

    it('clips to a shaped background and draws a circle as a capsule', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(box([{ tag: 'Background', value: { color: 'BgSurfaceContainer', shape: { tag: 'Circle' } } }])));

      const root = rootNode(container);
      expect(root.style.overflow).toBe('hidden');
      expect(root.style.borderRadius).toBe('9999px');
      expect(root.style.backgroundColor).toBe('var(--ds-bg-surface-container)');
    });

    // The background comes first, so a plain "last one wins" fails here.
    it("takes the background's radius over the border's", () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode(
          box([
            { tag: 'Background', value: { color: 'BgSurfaceNested', shape: { tag: 'Rounded', value: 12 } } },
            { tag: 'Border', value: { width: 1, color: 'FgSecondary', shape: { tag: 'Rounded', value: 4 } } },
          ]),
        ),
      );

      expect(rootNode(container).style.borderRadius).toBe('0.9375em');
      expect(rootNode(container).style.getPropertyValue('corner-shape')).toBe('superellipse(1.4)');
    });

    it("fills along the parent's axis unless sized", () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Row',
          value: {
            modifiers: [],
            props: {},
            children: [
              box([{ tag: 'FillWidth', value: true }]),
              box([
                { tag: 'FillWidth', value: true },
                { tag: 'Width', value: 40 },
              ]),
              box([{ tag: 'FillHeight', value: true }]),
            ],
          },
        }),
      );

      const row = rootNode(container);
      expect(childAt(row, 0)).toHaveStyle({ flexGrow: '1' });
      expect(childAt(row, 1).style.width).toBe('2.5em');
      expect(childAt(row, 1).style.flexShrink).toBe('0');
      expect(childAt(row, 1).style.flexGrow).toBe('');
      expect(childAt(row, 2)).toHaveStyle({ alignSelf: 'stretch' });

      act(() =>
        sink.onNode({
          tag: 'Column',
          value: {
            modifiers: [],
            props: {},
            children: [box([{ tag: 'FillWidth', value: true }]), box([{ tag: 'FillHeight', value: true }])],
          },
        }),
      );

      const column = rootNode(container);
      expect(childAt(column, 0)).toHaveStyle({ alignSelf: 'stretch' });
      expect(childAt(column, 1)).toHaveStyle({ flexGrow: '1' });

      act(() =>
        sink.onNode(
          box(
            [],
            [
              box([
                { tag: 'FillWidth', value: true },
                { tag: 'FillHeight', value: true },
              ]),
            ],
          ),
        ),
      );

      expect(childAt(rootNode(container), 0)).toHaveStyle({ justifySelf: 'stretch', alignSelf: 'stretch' });
    });

    it('grows a Spacer only when unsized along its stack', () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Column',
          value: { modifiers: [], props: {}, children: [spacer([]), spacer([{ tag: 'Height', value: 8 }])] },
        }),
      );

      const column = rootNode(container);
      expect(childAt(column, 0)).toHaveStyle({ flexGrow: '1' });
      expect(childAt(column, 1).style.height).toBe('0.5em');
      expect(childAt(column, 1).style.flexShrink).toBe('0');
      expect(childAt(column, 1).style.flexGrow).toBe('');

      act(() =>
        sink.onNode({
          tag: 'Row',
          value: { modifiers: [], props: {}, children: [spacer([{ tag: 'Width', value: 8 }])] },
        }),
      );

      expect(childAt(rootNode(container), 0).style.flexGrow).toBe('');
    });

    it('distributes a stack only when it has a size of its own', () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Column',
          value: { modifiers: [{ tag: 'MinHeight', value: 100 }], props: { verticalArrangement: 'SpaceBetween' }, children: [] },
        }),
      );
      expect(rootNode(container).style.justifyContent).toBe('');

      act(() =>
        sink.onNode({
          tag: 'Column',
          value: { modifiers: [{ tag: 'Height', value: 100 }], props: { verticalArrangement: 'SpaceBetween' }, children: [] },
        }),
      );
      expect(rootNode(container)).toHaveStyle({ justifyContent: 'space-between' });

      act(() =>
        sink.onNode({
          tag: 'Row',
          value: { modifiers: [{ tag: 'FillWidth', value: true }], props: { horizontalArrangement: 'Center' }, children: [] },
        }),
      );
      expect(rootNode(container)).toHaveStyle({ justifyContent: 'center' });
    });

    it('takes no press when fully transparent', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(box([{ tag: 'Opacity', value: 0 }])));

      expect(rootNode(container)).toHaveStyle({ opacity: '0', pointerEvents: 'none' });
    });

    it('places Materials like a Box', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(box([], [text('a'), { tag: 'Materials', value: { props: { layers: [] }, children: [text('b')] } }])));

      const materials = childAt(rootNode(container), 1);
      expect(materials).toHaveStyle({ alignItems: 'start', justifyItems: 'start' });
      expect(materials.style.gridArea).toBe('1 / 1');
    });

    it('stacks a bare string in a Box with its siblings', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(box([], [textTree('a'), text('b')])));

      const holder = screen.getByText('a');
      expect(holder.tagName).toBe('SPAN');
      expect(holder.style.gridArea).toBe('1 / 1');
    });
  });

  describe('nodes', () => {
    it('draws text in the body style and primary colour by default', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(text('hi')));

      const element = screen.getByText('hi');
      expect(element.style).toMatchObject({ fontSize: '1em', lineHeight: '1.22', fontWeight: '400' });
      expect(element.style.color).toBe('var(--ds-fg-primary)');
    });

    it('draws only the text runs of a Text', () => {
      const { sink } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Text',
          value: { modifiers: [], props: {}, children: [textTree('a'), button({ text: 'nested' }), textTree('b')] },
        }),
      );

      expect(screen.getByText('ab')).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
    });

    it.each<[TypographyStyle, Record<string, string>]>([
      ['HeadlineLarge', { fontSize: '2em', lineHeight: '1.337', fontWeight: '700', letterSpacing: '-0.015625em' }],
      ['TitleMediumRegular', { fontSize: '1em', lineHeight: '1.3995', fontWeight: '600' }],
      ['BodyLargeRegular', { fontSize: '1em', lineHeight: '1.22', fontWeight: '400' }],
      ['BodyMediumRegular', { fontSize: '0.875em', lineHeight: '1.264643', fontWeight: '400' }],
      ['BodySmallRegular', { fontSize: '0.75em', lineHeight: '1.2825', fontWeight: '400' }],
    ])("draws each typography style in the iOS host's type: %s", (style, expected) => {
      const { sink } = renderWithSink();

      act(() => sink.onNode({ tag: 'Text', value: { modifiers: [], props: { style }, children: [textTree('hi')] } }));

      const element = screen.getByText('hi');
      expect(element.style).toMatchObject(expected);
      expect(element.className).toBe('');
    });

    it('keeps the type scale beside the colour and modifiers', () => {
      const { sink } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Text',
          value: {
            modifiers: [{ tag: 'Padding', value: { top: 8, end: 8 } }],
            props: { style: 'BodySmallRegular', color: 'FgSecondary' },
            children: [textTree('hi')],
          },
        }),
      );

      const element = screen.getByText('hi');
      expect(element.style).toMatchObject({ fontSize: '0.75em', lineHeight: '1.2825', padding: '0.666667em' });
      expect(element.style.color).toBe('var(--ds-fg-secondary)');
    });

    it('draws an unstyled button as primary, filling its width', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send' })));

      const control = screen.getByRole('button', { name: 'Send' });
      expect(control).toHaveClass(
        'h-[2.75em]',
        'rounded-[0.9375em]',
        'px-[1.5em]',
        'active:opacity-50',
        'bg-ds-bg-action-primary',
        'text-ds-fg-primary-inverted',
      );
      expect(control.parentElement).toHaveStyle({ alignSelf: 'stretch' });
    });

    it.each<[ButtonVariant, string[]]>([
      ['Primary', ['bg-ds-bg-action-primary', 'text-ds-fg-primary-inverted']],
      ['Secondary', ['bg-ds-bg-action-tertiary', 'text-ds-fg-primary']],
      ['Text', ['bg-transparent', 'text-ds-fg-primary']],
    ])('maps each button variant: %s', (variant, classes) => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send', variant })));

      expect(screen.getByRole('button', { name: 'Send' })).toHaveClass(...classes);
    });

    it('takes no press on a disabled button', () => {
      const { sink, onAction } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send', variant: 'Primary', enabled: false, clickAction: 'send' })));

      const control = screen.getByRole('button', { name: 'Send' });
      expect(control).toBeDisabled();

      fireEvent.click(control);
      expect(onAction).not.toHaveBeenCalled();
    });

    it('reports nothing when a button has no action', () => {
      const { sink, onAction } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send' })));

      const control = screen.getByRole('button', { name: 'Send' });
      expect(control).toBeEnabled();

      fireEvent.click(control);
      expect(onAction).not.toHaveBeenCalled();
    });

    it('labels the button in the system font at 17 pt, as the iOS host does', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send' })));

      const label = screen.getByText('Send');
      expect(label.style).toMatchObject({ fontSize: '1.0625em', fontWeight: '400' });
      expect(label.style.fontFamily).toContain('system-ui');
      expect(screen.getByRole('button', { name: 'Send' }).style.fontSize).toBe('');
    });

    it('lets a product size a button', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send' }, [{ tag: 'FillWidth', value: false }])));
      expect(screen.getByRole('button', { name: 'Send' }).parentElement?.style.alignSelf).toBe('');

      act(() => sink.onNode(button({ text: 'Send' }, [{ tag: 'Width', value: 120 }])));
      const frame = screen.getByRole('button', { name: 'Send' }).parentElement;
      expect(frame?.style.width).toBe('7.5em');
      expect(frame?.style.alignSelf).toBe('');
    });

    it("frames a button with the product's padding", () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send' }, [{ tag: 'Padding', value: { top: 8, end: 8 } }])));

      const control = screen.getByRole('button', { name: 'Send' });
      expect(control.parentElement?.style.padding).toBe('0.5em');
      expect(control.style.padding).toBe('');
    });

    it('spins and takes no press while loading', () => {
      const { sink, onAction } = renderWithSink();

      act(() => sink.onNode(button({ text: 'Send', loading: true, clickAction: 'send' })));

      const control = screen.getByRole('button', { name: 'Send' });
      expect(control).toBeDisabled();
      expect(control.querySelector('svg')).toHaveClass('animate-spin', 'size-[1.25em]');
      expect(screen.getByText('Send')).toHaveClass('opacity-0');
      expect(control).toHaveClass('text-ds-fg-primary-inverted');

      fireEvent.click(control);
      expect(onAction).not.toHaveBeenCalled();
    });

    it('fills its width with a text field by default', () => {
      const { sink, container } = renderWithSink();

      act(() => sink.onNode(textField({ text: '' })));

      expect(rootNode(container)).toHaveStyle({ alignSelf: 'stretch' });
    });

    it('keeps what the person typed and reports it', () => {
      const { sink, onAction } = renderWithSink();
      // A fresh object per push, as a product sends: the same object again would not re-render.
      const tree = () => textField({ text: 'draft', label: 'Amount', valueChangeAction: 'amount' });

      act(() => sink.onNode(tree()));
      const input = screen.getByLabelText('Amount');
      fireEvent.change(input, { target: { value: 'draft 2' } });

      expect(onAction).toHaveBeenCalledWith('amount', new TextEncoder().encode('draft 2'));

      act(() => sink.onNode(tree()));
      expect(screen.getByLabelText('Amount')).toHaveValue('draft 2');
    });

    it('takes input without an action', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(textField({ text: '', label: 'Note' })));
      const input = screen.getByLabelText('Note');
      fireEvent.change(input, { target: { value: 'x' } });

      expect(input).toHaveValue('x');
    });

    it('draws the field the mobile hosts draw', () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(textField({ text: '', label: 'Amount', placeholder: 'DOT' })));
      const input = screen.getByLabelText('Amount');
      const label = screen.getByText('Amount');

      expect(input).toHaveClass(
        'h-[2.75em]',
        'px-[1em]',
        'rounded-[0.75em]',
        'bg-ds-bg-surface-container',
        'border-[0.0625em]',
        'border-ds-stroke-primary',
        'text-ds-fg-primary',
        'placeholder:text-ds-fg-tertiary',
      );
      expect(input).toHaveAttribute('placeholder', 'DOT');
      expect(input.style).toMatchObject({ fontSize: '1em', lineHeight: '1.22', fontWeight: '400' });
      expect(label).toHaveClass('text-ds-fg-secondary');
      expect(label.style).toMatchObject({ fontSize: '0.75em', lineHeight: '1.333333' });
      expect(label.nextElementSibling).toBe(input);
    });

    it("keeps a disabled field's text and takes no input", () => {
      const { sink } = renderWithSink();

      act(() => sink.onNode(textField({ text: 'draft', label: 'Amount', enabled: false })));
      const input = screen.getByLabelText('Amount');

      expect(input).toBeDisabled();
      expect(input).toHaveValue('draft');
    });

    it("keeps an unresolved image's space", async () => {
      const { sink, container } = renderWithSink();

      act(() =>
        sink.onNode({
          tag: 'Image',
          value: {
            modifiers: [
              { tag: 'Width', value: 40 },
              { tag: 'Height', value: 30 },
            ],
            props: { source: { tag: 'Inline', value: '0x00' } },
          },
        }),
      );

      await waitFor(() => {
        const root = rootNode(container);
        expect(root.tagName).toBe('DIV');
        expect(root.style.width).toBe('2.5em');
        expect(root.style.height).toBe('1.875em');
        expect(container.querySelector('img')).toBeNull();
      });
    });
  });
});
