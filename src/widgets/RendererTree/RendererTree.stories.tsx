import { type ColorToken, type Modifier, type TypographyStyle } from '@parity/truapi';
import { type Meta, type StoryObj } from '@storybook/react-vite';

import { RendererTree } from './RendererTree';
import { type RendererTreeNode, type SubscribeToNode } from './types';

function subscribeTo(tree: RendererTreeNode): SubscribeToNode {
  return sink => {
    sink.onNode(tree);

    return () => {};
  };
}

type TextOptions = { style?: TypographyStyle; color?: ColorToken; modifiers?: Modifier[] };

function text(content: string, { style, color, modifiers = [] }: TextOptions = {}): RendererTreeNode {
  return {
    tag: 'Text',
    value: { modifiers, props: { style, color }, children: [{ tag: 'String', value: { text: content } }] },
  };
}

function spacerOf(height: number): RendererTreeNode {
  return { tag: 'Spacer', value: { modifiers: [{ tag: 'Height', value: height }] } };
}

const transferCard: RendererTreeNode = {
  tag: 'Column',
  value: {
    modifiers: [
      { tag: 'Padding', value: { top: 12, end: 16 } },
      { tag: 'Background', value: { color: 'BgSurfaceContainer', shape: { tag: 'Rounded', value: 16 } } },
      { tag: 'FillWidth', value: true },
    ],
    props: {},
    children: [
      text('Transfer DOT', { style: 'TitleMediumRegular' }),
      text('Send tokens to another account', { style: 'BodySmallRegular', color: 'FgSecondary' }),
      spacerOf(8),
      text('Connected', {
        style: 'BodySmallRegular',
        modifiers: [
          { tag: 'Padding', value: { top: 4, end: 8 } },
          { tag: 'Background', value: { color: 'BgSurfaceNested', shape: { tag: 'Rounded', value: 8 } } },
        ],
      }),
      spacerOf(8),
      {
        tag: 'TextField',
        value: {
          modifiers: [],
          props: { text: '', label: 'Recipient', placeholder: 'Enter address', valueChangeAction: 'address' },
        },
      },
      spacerOf(12),
      {
        tag: 'Row',
        value: {
          modifiers: [{ tag: 'FillWidth', value: true }],
          props: { verticalAlignment: 'Center', horizontalArrangement: 'SpaceBetween' },
          children: [
            { tag: 'Button', value: { modifiers: [], props: { text: 'Cancel', variant: 'Secondary' }, children: [] } },
            { tag: 'Button', value: { modifiers: [], props: { text: 'Send', variant: 'Primary' }, children: [] } },
          ],
        },
      },
      spacerOf(8),
      {
        tag: 'Button',
        value: { modifiers: [], props: { text: 'Processing...', variant: 'Primary', loading: true }, children: [] },
      },
    ],
  },
};

const vocabulary: RendererTreeNode = {
  tag: 'Column',
  value: {
    modifiers: [],
    props: {},
    children: [
      text('HeadlineLarge', { style: 'HeadlineLarge' }),
      text('BodyLargeRegular', { style: 'BodyLargeRegular' }),
      text('BodyMediumRegular', { style: 'BodyMediumRegular' }),
      text('FgError', { color: 'FgError' }),
      text('FgSuccess', { color: 'FgSuccess' }),
      text('FgWarning', { color: 'FgWarning' }),
      text('FgTertiary', { color: 'FgTertiary' }),
      {
        tag: 'Box',
        value: {
          modifiers: [
            { tag: 'Width', value: 96 },
            { tag: 'Height', value: 64 },
            { tag: 'Background', value: { color: 'BgSurfaceNested', shape: { tag: 'Rounded', value: 12 } } },
          ],
          props: { contentAlignment: 'Center' },
          children: [
            text('Stacked'),
            {
              tag: 'Box',
              value: {
                modifiers: [
                  { tag: 'Width', value: 24 },
                  { tag: 'Height', value: 24 },
                  { tag: 'Background', value: { color: 'BgSurfaceMain', shape: { tag: 'Circle' } } },
                ],
                props: {},
                children: [],
              },
            },
          ],
        },
      },
      {
        tag: 'Box',
        value: {
          modifiers: [
            { tag: 'Border', value: { width: 2, color: 'FgSecondary', shape: { tag: 'Rounded', value: 8 } } },
            { tag: 'Padding', value: { top: 8, end: 8 } },
          ],
          props: {},
          children: [text('Bordered')],
        },
      },
      {
        tag: 'Row',
        value: {
          modifiers: [{ tag: 'FillWidth', value: true }],
          props: {},
          children: [text('Start'), { tag: 'Spacer', value: { modifiers: [] } }, text('End')],
        },
      },
      text('Opacity 128', { modifiers: [{ tag: 'Opacity', value: 128 }] }),
      text('Multiply', { modifiers: [{ tag: 'BlendingMode', value: 'Multiply' }] }),
      { tag: 'Button', value: { modifiers: [], props: { text: 'Text button', variant: 'Text' }, children: [] } },
      { tag: 'Button', value: { modifiers: [], props: { text: 'Disabled', enabled: false }, children: [] } },
      text('Margin', { modifiers: [{ tag: 'Margin', value: { top: 8, end: 0 } }] }),
      {
        tag: 'Box',
        value: {
          modifiers: [
            { tag: 'MinWidth', value: 120 },
            { tag: 'MinHeight', value: 40 },
            { tag: 'Background', value: { color: 'BgSurfaceNested', shape: { tag: 'Rounded', value: 8 } } },
          ],
          props: {},
          children: [text('Min size')],
        },
      },
      {
        tag: 'Row',
        value: {
          modifiers: [{ tag: 'Height', value: 48 }],
          props: {},
          children: [
            text('Fill height'),
            {
              tag: 'Box',
              value: {
                modifiers: [
                  { tag: 'Width', value: 8 },
                  { tag: 'FillHeight', value: true },
                  { tag: 'Background', value: { color: 'FgTertiary', shape: { tag: 'Square' } } },
                ],
                props: {},
                children: [],
              },
            },
          ],
        },
      },
      { tag: 'Materials', value: { props: { layers: [] }, children: [text('Materials one'), text('Materials two')] } },
      {
        tag: 'Image',
        value: {
          modifiers: [
            { tag: 'Width', value: 32 },
            { tag: 'Height', value: 32 },
          ],
          props: {
            fit: 'Cover',
            source: {
              tag: 'Inline',
              value:
                '0x89504e470d0a1a0a0000000d49484452000000080000000808020000004b6d29dc0000001b49444154789c6378c65025222282493260157dc650c530287500002d743381f52dc8f70000000049454e44ae426082',
            },
          },
        },
      },
    ],
  },
};

const meta: Meta<typeof RendererTree> = {
  component: RendererTree,
  title: 'Widgets/RendererTree',
  args: { productId: 'demo.dot', onAction: () => {} },
  decorators: [
    Story => (
      <div className="w-full max-w-90.25">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof RendererTree>;

export const TransferCard: Story = {
  args: { subscribe: subscribeTo(transferCard) },
};

export const Vocabulary: Story = {
  args: { subscribe: subscribeTo(vocabulary) },
};
