import { type RenderContext } from '@parity/truapi';
import { toHex } from 'polkadot-api/utils';
import { memo, useCallback } from 'react';
import * as v from 'valibot';

import { hexString } from '@/shared/types';
import { useProductWorkerInstance, useWorkerDemand } from '@/aggregates/product-workers';
import {
  type ActionHandler,
  type RenderStatus,
  type RendererTheme,
  type SubscribeToNode,
  RendererTree,
} from '@/widgets/RendererTree';

type Props = {
  productId: string;
  context: RenderContext;
  payload: Uint8Array;
  theme?: RendererTheme;
  readOnly?: boolean;
  onStatusChange?: (status: RenderStatus) => void;
};

const NO_SUBSCRIPTION = () => {};

/**
 * A body the product draws itself, for any surface that names it with a `RenderContext`,
 * such as a chat message or a room footer.
 *
 * Everything about *drawing* — the render tree and the visibility gate — belongs to
 * `RendererTree`, which the input surface uses for the same purpose. What is the product
 * worker's lives here: the tree comes from the worker of the product that names the
 * context, and an action goes back to that worker naming the same context the tree was
 * drawn for. The caller memoises `context` so it keeps a stable identity across renders.
 *
 * One `RenderContext` addresses both directions. That is the point of the core's
 * addressing — the context that named the body names an action inside it, so the host
 * mints no correlation id of its own.
 *
 * Declaring worker demand is what makes a body whose product is not on screen draw at
 * all: without it there is no running worker to ask, and the core's render reference can
 * keep a worker alive but cannot start one.
 */
export const ProductRenderedBody = memo(({ productId, context, payload, theme, readOnly, onStatusChange }: Props) => {
  useWorkerDemand(productId);
  const instance = useProductWorkerInstance(productId);

  const subscribe = useCallback<SubscribeToNode>(
    sink => {
      // Optional on the provider — present only on a runtime holding a live channel
      // to the core.
      const render = instance?.coreProvider.render;
      if (!instance || !render) return NO_SUBSCRIPTION;

      // The core reports failure through the sink rather than throwing, and exactly
      // one terminal fires per render. `onComplete` is deliberately unhandled: it
      // means the stream ended and the last tree stands, so there is nothing to do.
      // Host-side teardown — the disposer below — reports neither, which is what
      // keeps a scrolled-away body from looking like a failed one.
      return render.call(
        instance.coreProvider,
        { context, payload: v.parse(hexString, toHex(payload)) },
        { onUpdate: sink.onNode, onError: () => sink.onError() },
      );
    },
    [instance, context, payload],
  );

  const onAction = useCallback<ActionHandler>(
    (actionId, value) => {
      const publish = instance?.coreProvider.publishRendererAction;
      if (!instance || !publish) return;

      publish
        // A button press carries no payload; a text field carries the UTF-8 bytes of
        // its new value, unframed.
        .call(instance.coreProvider, { context, actionId, payload: value ? v.parse(hexString, toHex(value)) : '0x' })
        .catch((error: unknown) => {
          // The action is a user gesture with no reply path; a rejection means the
          // product never heard it. Reporting beats pretending it landed.
          console.warn('[product-rendered-body] renderer action was not delivered', { productId, context, actionId, error });
        });
    },
    [instance, context, productId],
  );

  return (
    <RendererTree
      productId={productId}
      theme={theme}
      readOnly={readOnly}
      subscribe={subscribe}
      onAction={onAction}
      onStatusChange={onStatusChange}
    />
  );
});
