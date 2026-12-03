import { Button, Dialog, SurfaceHeader, toast } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { type PocketCardOffer, useAddPocketCard } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';

import { PocketCardFrame } from './PocketCardFrame';
import { PocketStaticFace } from './PocketStaticFace';

type Props = {
  offer: PocketCardOffer;
  onClose: VoidFunction;
};

export const AddPocketCardDialog = ({ offer, onClose }: Props) => {
  const { t } = useTranslation();
  const header = useProductHeaderProps({ product: offer.product });
  const addCard = useAddPocketCard();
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
        <PocketCardFrame>
          <PocketStaticFace productId={offer.product.baseName} face={offer.face} />
        </PocketCardFrame>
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
