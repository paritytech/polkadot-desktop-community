import { type Dimensions, type Modifier, type Shape } from '@parity/truapi';
import { type CSSProperties, type ReactNode } from 'react';

import {
  ALIGN_TO_FLEX,
  ARRANGEMENT_TO_JUSTIFY,
  BASE_FONT_SIZE_PX,
  BLEND_MODE_CSS,
  COLOR_TOKEN_CSS,
  CONTENT_ALIGNMENT,
  CONTINUOUS_CORNER_RADIUS_SCALE,
  CONTINUOUS_CORNER_SHAPE,
  TYPOGRAPHY_SCALE,
  TYPOGRAPHY_STYLE,
} from '../constants';
import { type ActionHandler, type ParentKind, type RendererTreeNode } from '../types';

import { RendererButton } from './RendererButton';
import { RendererImage } from './RendererImage';
import { RendererTextField } from './RendererTextField';

// A wire length is px at the base font size. An `em` resolves against the element's own font size, so a `Text`, which
// sets its own, passes its type size as the base and every other node the tree's.
const em = (v: number | bigint, base: number) => `${Number(v) / base}em`;

function shapeToBorderRadius(shape: Shape | undefined, base: number): string | undefined {
  if (!shape) return undefined;
  // A capsule, as the mobile hosts draw a circle: `50%` makes an ellipse of a node that is not square.
  if (shape.tag === 'Circle') return '9999px';
  if (shape.tag === 'Square') return '0';

  return em(Number(shape.value) * CONTINUOUS_CORNER_RADIUS_SCALE, base);
}

// CSS shorthand order is top/right/bottom/left; the wire names the horizontal pair
// `end`/`start` and lets each optional side fall back to its opposite.
function dimensionsToCss({ top, end, bottom, start }: Dimensions, base: number): string {
  return `${em(top, base)} ${em(end, base)} ${em(bottom ?? top, base)} ${em(start ?? end, base)}`;
}

type FoldedModifiers = { [M in Modifier as M['tag']]?: M['value'] };

function foldModifiers(modifiers: Modifier[]): FoldedModifiers {
  const folded: FoldedModifiers = {};

  for (const mod of modifiers) {
    switch (mod.tag) {
      case 'Margin':
        folded.Margin = mod.value;
        break;
      case 'Padding':
        folded.Padding = mod.value;
        break;
      case 'Background':
        folded.Background = mod.value;
        break;
      case 'Border':
        folded.Border = mod.value;
        break;
      case 'Height':
        folded.Height = mod.value;
        break;
      case 'Width':
        folded.Width = mod.value;
        break;
      case 'MinWidth':
        folded.MinWidth = mod.value;
        break;
      case 'MinHeight':
        folded.MinHeight = mod.value;
        break;
      case 'FillWidth':
        folded.FillWidth = mod.value;
        break;
      case 'FillHeight':
        folded.FillHeight = mod.value;
        break;
      case 'Opacity':
        folded.Opacity = mod.value;
        break;
      case 'BlendingMode':
        folded.BlendingMode = mod.value;
        break;
      default: {
        const unhandled: never = mod;

        return unhandled;
      }
    }
  }

  return folded;
}

export function modifiersToStyle(modifiers: Modifier[], parent: ParentKind, base = BASE_FONT_SIZE_PX): CSSProperties {
  const folded = foldModifiers(modifiers);
  // The wire makes a fixed or minimum size the content's, with padding around it;
  // the Tailwind preflight would put the padding inside.
  const style: CSSProperties = { boxSizing: 'content-box' };

  if (folded.Width !== undefined) style.width = em(folded.Width, base);
  if (folded.Height !== undefined) style.height = em(folded.Height, base);
  if (folded.MinWidth !== undefined) style.minWidth = em(folded.MinWidth, base);
  if (folded.MinHeight !== undefined) style.minHeight = em(folded.MinHeight, base);
  if (folded.Margin) style.margin = dimensionsToCss(folded.Margin, base);
  if (folded.Padding) style.padding = dimensionsToCss(folded.Padding, base);
  if (folded.BlendingMode) style.mixBlendMode = BLEND_MODE_CSS[folded.BlendingMode];

  if (folded.Opacity !== undefined) {
    // The wire carries a byte; CSS wants a fraction.
    style.opacity = folded.Opacity / 255;
    // A hidden node takes no press, as on iOS.
    if (folded.Opacity === 0) style.pointerEvents = 'none';
  }

  if (folded.Background) {
    style.backgroundColor = COLOR_TOKEN_CSS[folded.Background.color];
    if (folded.Background.shape) style.overflow = 'hidden';
  }

  // An inset outline: the wire draws a border inside the node, taking no space, where a
  // CSS border would add to its size.
  if (folded.Border) {
    const width = em(folded.Border.width, base);
    style.outlineWidth = width;
    style.outlineStyle = 'solid';
    style.outlineColor = COLOR_TOKEN_CSS[folded.Border.color];
    style.outlineOffset = `-${width}`;
  }

  const radius = shapeToBorderRadius(folded.Background?.shape ?? folded.Border?.shape, base);
  if (radius) {
    style.borderRadius = radius;
    style.cornerShape = CONTINUOUS_CORNER_SHAPE;
  }

  // A fixed size wins over a fill.
  const fillsWidth = folded.FillWidth === true && folded.Width === undefined;
  const fillsHeight = folded.FillHeight === true && folded.Height === undefined;

  if (parent === 'box') {
    style.gridArea = '1 / 1';
    if (fillsWidth) style.justifySelf = 'stretch';
    if (fillsHeight) style.alignSelf = 'stretch';
  } else {
    const [fillsMain, fillsCross, mainSize] =
      parent === 'column' ? [fillsHeight, fillsWidth, folded.Height] : [fillsWidth, fillsHeight, folded.Width];
    if (fillsMain) style.flexGrow = 1;
    if (fillsCross) style.alignSelf = 'stretch';
    if (mainSize !== undefined) style.flexShrink = 0;
  }

  return style;
}

/**
 * One node of a product-authored render tree, as host UI.
 *
 * The tree is a closed vocabulary — the product names layouts and tokens, never
 * markup, styles or URLs — so everything it can express is drawn here with the
 * design system's tokens and the widget's own controls. That keeps a product's
 * drawing inside what the host lets it express.
 */
export function renderNode(
  node: RendererTreeNode,
  parent: ParentKind,
  productId: string,
  onAction: ActionHandler,
  key?: string | number,
): ReactNode {
  switch (node.tag) {
    case 'Nil':
      return null;

    case 'String':
      // A bare text node cannot take a grid placement, so in a box it would get a cell of its own.
      if (parent === 'box') {
        return (
          <span key={key} style={{ gridArea: '1 / 1' }}>
            {node.value.text}
          </span>
        );
      }
      return node.value.text;

    case 'Box': {
      const { modifiers, props, children } = node.value;
      const [alignItems, justifyItems] = CONTENT_ALIGNMENT[props.contentAlignment ?? 'TopStart'];
      const style: CSSProperties = { alignItems, justifyItems, ...modifiersToStyle(modifiers, parent) };
      return (
        <div key={key} className="grid" style={style}>
          {children.map((child, i) => renderNode(child, 'box', productId, onAction, i))}
        </div>
      );
    }

    case 'Column': {
      const { modifiers, props, children } = node.value;
      const folded = foldModifiers(modifiers);
      // A column with no height of its own hugs its children: there is nothing to distribute.
      const hasHeight = folded.Height !== undefined || folded.FillHeight === true;
      const style: CSSProperties = {
        alignItems: ALIGN_TO_FLEX[props.horizontalAlignment ?? 'Start'],
        justifyContent: hasHeight && props.verticalArrangement ? ARRANGEMENT_TO_JUSTIFY[props.verticalArrangement] : undefined,
        ...modifiersToStyle(modifiers, parent),
      };
      return (
        <div key={key} className="flex flex-col" style={style}>
          {children.map((child, i) => renderNode(child, 'column', productId, onAction, i))}
        </div>
      );
    }

    case 'Row': {
      const { modifiers, props, children } = node.value;
      const folded = foldModifiers(modifiers);
      // A row with no width of its own hugs its children: there is nothing to distribute.
      const hasWidth = folded.Width !== undefined || folded.FillWidth === true;
      const style: CSSProperties = {
        justifyContent: hasWidth && props.horizontalArrangement ? ARRANGEMENT_TO_JUSTIFY[props.horizontalArrangement] : undefined,
        alignItems: ALIGN_TO_FLEX[props.verticalAlignment ?? 'Top'],
        ...modifiersToStyle(modifiers, parent),
      };
      return (
        <div key={key} className="flex flex-row" style={style}>
          {children.map((child, i) => renderNode(child, 'row', productId, onAction, i))}
        </div>
      );
    }

    case 'Spacer': {
      const { modifiers } = node.value;
      const folded = foldModifiers(modifiers);
      const grows = (parent === 'column' && folded.Height === undefined) || (parent === 'row' && folded.Width === undefined);
      const style = modifiersToStyle(modifiers, parent);
      return <div key={key} style={grows ? { ...style, flexGrow: 1 } : style} />;
    }

    case 'Text': {
      const { modifiers, props, children } = node.value;
      const typography = props.style ?? 'BodyLargeRegular';
      const style: CSSProperties = {
        ...TYPOGRAPHY_STYLE[typography],
        color: COLOR_TOKEN_CSS[props.color ?? 'FgPrimary'],
        ...modifiersToStyle(modifiers, parent, TYPOGRAPHY_SCALE[typography].size),
      };
      // Only the text runs, as the iOS host draws a `Text`: a nested node has no stack to lay out in.
      const content = children.map(child => (child.tag === 'String' ? child.value.text : '')).join('');
      return (
        <span key={key} style={style}>
          {content}
        </span>
      );
    }

    case 'Button': {
      const { modifiers, props } = node.value;
      const clickAction = props.clickAction;
      // A frame takes the product's size and padding, so they wrap the control instead of
      // resizing it: the control keeps its own height, centred in a taller frame.
      return (
        <div
          key={key}
          className="grid items-center"
          style={modifiersToStyle([{ tag: 'FillWidth', value: true }, ...modifiers], parent)}
        >
          <RendererButton
            text={props.text}
            variant={props.variant ?? 'Primary'}
            enabled={props.enabled !== false}
            loading={props.loading === true}
            onPress={clickAction ? () => onAction(clickAction) : undefined}
          />
        </div>
      );
    }

    case 'TextField': {
      const { modifiers, props } = node.value;
      return <RendererTextField key={key} parent={parent} modifiers={modifiers} props={props} onAction={onAction} />;
    }

    case 'Image': {
      const { modifiers, props } = node.value;
      return <RendererImage key={key} productId={productId} parent={parent} modifiers={modifiers} props={props} />;
    }

    case 'Materials': {
      // The host draws no materials and answers the `Materials` feature probe `false`,
      // so every node takes the RFC's fallback: its children, placed like a `Box`,
      // with the layers skipped.
      const { children } = node.value;
      const [alignItems, justifyItems] = CONTENT_ALIGNMENT.TopStart;
      const style: CSSProperties = { alignItems, justifyItems, ...modifiersToStyle([], parent) };
      return (
        <div key={key} className="grid" style={style}>
          {children.map((child, i) => renderNode(child, 'box', productId, onAction, i))}
        </div>
      );
    }
  }
}
