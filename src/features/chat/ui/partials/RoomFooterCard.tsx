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
    // The tree draws from the reading text size, and is at most as wide as the phone's 361 px.
    <div data-testid={TEST_IDS.chatRoomFooterCard} className="w-full max-w-90.25 text-base">
      <ProductRenderedBody productId={footer.productId} context={context} payload={footer.payload} />
    </div>
  );
};
