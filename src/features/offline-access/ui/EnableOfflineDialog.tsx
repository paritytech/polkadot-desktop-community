import { Button, Dialog, SurfaceHeader } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { useDisplayedProduct, usePinProduct } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { runConfirmAction } from '../hooks/runConfirmAction';

type Props = {
  productId: string;
  onClose: VoidFunction;
};

export const EnableOfflineDialog = ({ productId, onClose }: Props) => {
  const { t } = useTranslation();
  const { data: product } = useDisplayedProduct(productId);
  const { run, pending } = usePinProduct();

  const name = product?.displayName ?? productId;
  const header = useProductHeaderProps({ product: product, fallbackName: productId });

  const handleConfirm = () =>
    runConfirmAction(run(productId), {
      successTitle: t('feature.offlineAccess.toast.enabled', { name }),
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
          <Dialog.Title>{t('feature.offlineAccess.enableDialog.title')}</Dialog.Title>
          <Dialog.Description>{t('feature.offlineAccess.enableDialog.description')}</Dialog.Description>
        </SurfaceHeader.Root>
        <Dialog.Footer>
          <div className="flex w-full gap-2">
            <div className="flex-1">
              <Button data-testid={TEST_IDS.offlineAccessDialogCancel} horizontalSize="fill" onClick={onClose}>
                {t('common.cancel')}
              </Button>
            </div>
            <div className="flex-1">
              <Button
                data-testid={TEST_IDS.offlineAccessEnableConfirm}
                variant="primary"
                horizontalSize="fill"
                disabled={pending}
                onClick={handleConfirm}
              >
                {t('feature.offlineAccess.enableDialog.confirm')}
              </Button>
            </div>
          </div>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
};
