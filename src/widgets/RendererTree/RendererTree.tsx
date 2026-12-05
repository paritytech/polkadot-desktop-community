import { useEffect, useMemo, useRef, useState } from 'react';

import { useIntersectionObserver, useLooseRef } from '@/shared/hooks';

import { TYPOGRAPHY_STYLE } from './constants';
import { type ActionHandler, type RenderStatus, type RendererTheme, type RendererTreeNode, type SubscribeToNode } from './types';
import { renderNode } from './ui/renderNode';

type Props = {
  /** The product that authored the tree. Scopes an `Image` node's archive read. */
  productId: string;
  /** Pins the design-system colours the tree draws in; absent, the tree follows the app's theme. */
  theme?: RendererTheme;
  /** Draws the tree as a still picture: it takes no press, focus, typing or text selection, and sends no action. */
  readOnly?: boolean;
  subscribe: SubscribeToNode;
  onAction: ActionHandler;
  /** Called with each status the render reports; never on a teardown the host starts. */
  onStatusChange?: (status: RenderStatus) => void;
};

/**
 * Draws a product-authored render tree, subscribed only while it is on screen.
 *
 * The visibility gate is not a rendering optimization — it gates the
 * *subscription*. A tree is live: the product pushes a new one whenever its state
 * changes, and each open subscription is work its worker is doing. A long chat
 * history or a list of candidates would otherwise hold one per row, for rows
 * nobody is looking at, so the observer starts each subscription when its element
 * scrolls in and drops it when it leaves.
 *
 * The tree's one metric is the font size it inherits: every length inside it is `em`, one em standing for the
 * 16 pt a product authors against, so the host sets the scale by the font size of the element it puts the tree in.
 * Chat and input hosts draw it from `text-base`; the Pocket card sets a font size that follows the card's width.
 *
 * Its colours are the design system's `--ds-*` properties. A host may pin them to one theme with `theme`, which
 * `src/shared/theme/designSystem.css` resolves through the `data-ds-theme` attribute.
 *
 * A host may draw the tree read-only with `readOnly`, which makes the whole tree `inert`, so the product's controls
 * do not react.
 *
 * Nothing here interprets the product's payload. The product draws; the host
 * frames what it drew and reports what the user did to it.
 */
export const RendererTree = ({ productId, theme, readOnly, subscribe, onAction, onStatusChange }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [node, setNode] = useState<RendererTreeNode | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const getOnStatusChange = useLooseRef(onStatusChange);

  useIntersectionObserver(containerRef, entry => {
    setIsVisible(entry.isIntersecting);
  });

  useEffect(() => {
    if (!isVisible) return;

    // Dropping the tree on failure is the point: a half-drawn message left on
    // screen reads as the product's finished output.
    return subscribe({
      onNode: next => {
        setNode(next);
        getOnStatusChange()?.({ status: 'drawn', node: next });
      },
      onError: () => {
        setNode(null);
        getOnStatusChange()?.({ status: 'failed' });
      },
    });
  }, [isVisible, subscribe, getOnStatusChange]);

  // The tree is walked once per node, not once per parent render: a chat list
  // re-renders on every message, and the input surface on every keystroke.
  const tree = useMemo(() => (node ? renderNode(node, 'column', productId, onAction) : null), [node, productId, onAction]);

  return (
    <div ref={containerRef} className="h-full" data-ds-theme={theme} inert={readOnly}>
      {/* The root sits in a column and hugs its content unless it fills, as on the mobile hosts.
          In a fixed-height parent the root takes its height, so a root that fills does; in an
          auto-height parent `h-full` resolves to `auto`. */}
      <div className="flex h-full flex-col items-start" style={TYPOGRAPHY_STYLE.BodyLargeRegular}>
        {tree}
      </div>
    </div>
  );
};
