import { type RenderContext } from '@parity/truapi';
import { useMemo } from 'react';

import { TEST_IDS } from '@/shared/test-ids';
import { type RoomFooter } from '@/domains/chat';
import { ProductRenderedBody } from '@/widgets/ProductRenderedBody';

type Props = {
  roomId: string;
  footer: Extract<RoomFooter, { type: 'card' }>;
};

export const RoomFooterCard = ({ roomId, footer }: Props) => {
  const context = useMemo<RenderContext>(
    () => ({ tag: 'ChatRoomFooter', value: { roomId, messageType: footer.messageType } }),
    [roomId, footer.messageType],
  );

  return (
    // The tree scales with its container, which takes its width from here: at most the phone's 361 px, so a product
    // draws 1:1 at most.
    <div data-testid={TEST_IDS.chatRoomFooterCard} className="w-full max-w-90.25">
      <ProductRenderedBody productId={footer.productId} context={context} payload={footer.payload} />
    </div>
  );
};
