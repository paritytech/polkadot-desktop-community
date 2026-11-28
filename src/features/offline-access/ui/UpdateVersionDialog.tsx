import { Button, Dialog, SurfaceHeader } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ExecutableKind, useDisplayedProduct, usePinExecutable, usePinProduct } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { runConfirmAction } from '../hooks/runConfirmAction';

type Props = {
  productId: string;
  // When present, confirm re-pins ONLY this modality (per-row update); otherwise
  // the whole product (the product-actions-menu "Update Version" flow).
  executableKind?: ExecutableKind;
  onClose: VoidFunction;
};

export const UpdateVersionDialog = ({ productId, executableKind, onClose }: Props) => {
  const { t } = useTranslation();
  const { data: product } = useDisplayedProduct(productId);
  const pinProduct = usePinProduct();
  const pinExecutable = usePinExecutable();

  const name = product?.displayName ?? productId;
  const header = useProductHeaderProps({ product: product, fallbackName: productId });
  const pending = executableKind ? pinExecutable.pending : pinProduct.pending;

  const handleConfirm = () => {
    const action$ = executableKind
      ? pinExecutable.run({ identifier: productId, kind: executableKind })
      : pinProduct.run(productId);
    runConfirmAction(action$, {
      successTitle: t('feature.offlineAccess.toast.updated', { name }),
      errorTitle: t('feature.offlineAccess.toast.updateError'),
      onSuccess: onClose,
    });
  };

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
          <Dialog.Title>{t('feature.offlineAccess.menu.update')}</Dialog.Title>
          <Dialog.Description>{t('feature.offlineAccess.updateDescription')}</Dialog.Description>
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
                data-testid={TEST_IDS.offlineAccessUpdateConfirm}
                variant="primary"
                horizontalSize="fill"
                disabled={pending}
                onClick={handleConfirm}
              >
                {t('feature.offlineAccess.updateDialog.confirm')}
              </Button>
            </div>
          </div>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
};
