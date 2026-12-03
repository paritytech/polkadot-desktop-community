import { memo, useCallback } from 'react';

import { type ActionHandler, type RendererTreeNode, type SubscribeToNode, RendererTree } from '@/widgets/RendererTree';

type Props = {
  productId: string;
  face: RendererTreeNode;
};

// A face drawn from a stored preview is inert: no worker sits behind it to receive the user's actions.
const ignoreAction: ActionHandler = () => {};

export const PocketStaticFace = memo(({ productId, face }: Props) => {
  const subscribe = useCallback<SubscribeToNode>(
    sink => {
      sink.onNode(face);
      return () => {};
    },
    [face],
  );

  return <RendererTree productId={productId} subscribe={subscribe} onAction={ignoreAction} />;
});
