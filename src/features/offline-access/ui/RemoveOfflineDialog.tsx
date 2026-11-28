import { Button, Dialog, SurfaceHeader } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { usePersistedProductById, useUnpinProduct } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { runConfirmAction } from '../hooks/runConfirmAction';

type Props = {
  productId: string;
  onClose: VoidFunction;
};

export const RemoveOfflineDialog = ({ productId, onClose }: Props) => {
  const { t } = useTranslation();
  const { data: record } = usePersistedProductById(productId);
  const { run, pending } = useUnpinProduct();

  const name = record?.displayName ?? productId;
  const header = useProductHeaderProps({ product: record, fallbackName: productId });

  const handleConfirm = () =>
    runConfirmAction(run(productId), {
      successTitle: t('feature.offlineAccess.toast.removed', { name }),
      errorTitle: t('feature.offlineAccess.toast.error'),
      onSuccess: onClose,
    });

  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <Dialog.Content>
        <ProductHeader {...header} />
        <SurfaceHeader.Root>
          <Dialog.Title>{t('feature.offlineAccess.removeDialog.title')}</Dialog.Title>
          <Dialog.Description>{t('feature.offlineAccess.removeDialog.description', { name })}</Dialog.Description>
        </SurfaceHeader.Root>
        <Dialog.Footer>
          <div className="flex w-full gap-2">
            <div className="flex-1">
              <Button horizontalSize="fill" onClick={onClose}>
                {t('common.cancel')}
              </Button>
            </div>
            <div className="flex-1">
              <Button
                data-testid={TEST_IDS.offlineAccessRemoveConfirm}
                variant="danger"
                horizontalSize="fill"
                disabled={pending}
                onClick={handleConfirm}
              >
                {t('feature.offlineAccess.removeDialog.confirm')}
              </Button>
            </div>
          </div>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
};
