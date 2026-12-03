import { useCallback } from 'react';

import { Button, Dialog, SurfaceHeader, toast } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { type PocketCardOffer, useAddPocketCard } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { type ActionHandler, type SubscribeToNode, RendererTree } from '@/widgets/RendererTree';

type Props = {
  offer: PocketCardOffer;
  onClose: VoidFunction;
};

// A face drawn from a stored preview is inert: no worker sits behind it to receive the user's actions.
const ignoreAction: ActionHandler = () => {};

export const AddPocketCardDialog = ({ offer, onClose }: Props) => {
  const { t } = useTranslation();
  const header = useProductHeaderProps({ product: offer.product });
  const addCard = useAddPocketCard();
  const { face } = offer;

  const subscribe = useCallback<SubscribeToNode>(
    sink => {
      sink.onNode(face);
      return () => {};
    },
    [face],
  );

  const handleAdd = () => {
    addCard.run(offer).subscribe({
      complete: () => {
        toast.success({ title: t('feature.pocket.addCard.added') });
        onClose();
      },
      error: (error: unknown) => {
        console.warn('[pocket] add failed', { error });
        toast.error({ title: t('feature.pocket.addCard.addFailed') });
      },
    });
  };

  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open && !addCard.pending) onClose();
      }}
    >
      <Dialog.Content onInteractOutside={event => event.preventDefault()}>
        <ProductHeader {...header} />
        <SurfaceHeader.Root>
          <Dialog.Title>{offer.definition.title}</Dialog.Title>
          <Dialog.Description>
            {t('feature.pocket.addCard.description', { product: offer.product.displayName })}
          </Dialog.Description>
        </SurfaceHeader.Root>
        <div
          data-fixed-theme="berlin-dark"
          className="w-full rounded-lg border border-stroke-primary bg-bg-surface-main p-3 text-fg-primary scheme-dark"
        >
          <RendererTree productId={offer.product.baseName} subscribe={subscribe} onAction={ignoreAction} />
        </div>
        <Dialog.Footer>
          <Button horizontalSize="fill" disabled={addCard.pending} onClick={onClose}>
            {t('feature.pocket.addCard.cancel')}
          </Button>
          <Button variant="primary" horizontalSize="fill" disabled={addCard.pending} onClick={handleAdd}>
            {t('feature.pocket.addCard.add')}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
};
