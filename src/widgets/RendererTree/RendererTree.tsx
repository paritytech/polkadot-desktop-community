import { useEffect, useMemo, useRef, useState } from 'react';

import { useIntersectionObserver, useLooseRef } from '@/shared/hooks';

import { type ActionHandler, type RenderStatus, type RendererTreeNode, type SubscribeToNode } from './types';
import { renderNode } from './ui/renderNode';

type Props = {
  /** The product that authored the tree. Scopes an `Image` node's archive read. */
  productId: string;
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
 * Nothing here interprets the product's payload. The product draws; the host
 * frames what it drew and reports what the user did to it.
 */
export const RendererTree = ({ productId, subscribe, onAction, onStatusChange }: Props) => {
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

  // The root sits in a column and hugs its content unless it fills, as on the mobile hosts.
  // In a fixed-height parent the root takes its height, so a root that fills does; in an
  // auto-height parent `h-full` resolves to `auto`.
  return (
    <div ref={containerRef} className="flex h-full flex-col items-start">
      {tree}
    </div>
  );
};
