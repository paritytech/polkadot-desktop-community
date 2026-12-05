import { memo, useCallback } from 'react';

import { type ActionHandler, type RendererTreeNode, type SubscribeToNode, RendererTree } from '@/widgets/RendererTree';
import { POCKET_CARD_THEME } from '../constants';

type Props = {
  productId: string;
  face: RendererTreeNode;
  readOnly?: boolean;
};

// A face drawn from a stored tree ignores the user's actions: no worker sits behind it to receive them.
const ignoreAction: ActionHandler = () => {};

export const PocketStaticFace = memo(({ productId, face, readOnly }: Props) => {
  const subscribe = useCallback<SubscribeToNode>(
    sink => {
      sink.onNode(face);
      return () => {};
    },
    [face],
  );

  return (
    <RendererTree
      productId={productId}
      theme={POCKET_CARD_THEME}
      readOnly={readOnly}
      subscribe={subscribe}
      onAction={ignoreAction}
    />
  );
});
