import { useState } from 'react';

import { Button, Dialog, List, SettingsSection, SurfaceHeader, toast } from '@/shared/components';
import { PaintbrushIcon, TrashIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import { type Product, productService, useOfflineCacheSize } from '@/domains/product';
import { onProductRefreshRequestedSideEffect } from '@/aggregates/product-loading';
import { productManagementUseCase, useForgetProduct } from '@/aggregates/product-management';

type Props = {
  productId: string;
  productName: string;
  product: Nullable<Product>;
  onForgotten: VoidFunction;
};

export const ProductDataSection = ({ productId, productName, product, onForgotten }: Props) => {
  const { t } = useTranslation();
  const { forgetProduct } = useForgetProduct();
  const cacheSize = useOfflineCacheSize(productId);
  const [forgetDialogOpen, setForgetDialogOpen] = useState(false);
  const [clearCacheDialogOpen, setClearCacheDialogOpen] = useState(false);

  // Forget operates on the raw route id, not the resolved product — a
  // permission-only entry may be unresolvable (offline, expired name,
  // localhost) yet its stored permission rows must still be purgeable.
  const handleForget = () => {
    forgetProduct(productId);
    setForgetDialogOpen(false);
    toast.success({ title: t('feature.productSettings.toast.appReset', { productName }) });
    onForgotten();
  };

  const handleClearCache = async () => {
    await productManagementUseCase.clearProductData(productId);

    for (const id of productService.refreshTargetIdentifiers(productId, product)) {
      void onProductRefreshRequestedSideEffect.apply({ identifier: id });
    }

    setClearCacheDialogOpen(false);
    toast.success({ title: t('feature.productSettings.toast.cacheCleared', { productName }) });
  };

  return (
    <>
      <SettingsSection layout="list" title={t('feature.productSettings.data.title')}>
        <List.Root>
          <List.Item
            action={<Button onClick={() => setClearCacheDialogOpen(true)}>{t('feature.productSettings.clearCache')}</Button>}
          >
            <List.Icon>
              <PaintbrushIcon />
            </List.Icon>
            <List.Label>{t('feature.productSettings.data.cacheLabel')}</List.Label>
            <List.Description>{t('feature.productSettings.data.cacheDescription')}</List.Description>
            {cacheSize > 0 ? <List.Meta>{formatBytes(cacheSize)}</List.Meta> : null}
          </List.Item>
          <List.Item action={<Button onClick={() => setForgetDialogOpen(true)}>{t('feature.productSettings.forgetApp')}</Button>}>
            <List.Icon>
              <TrashIcon />
            </List.Icon>
            <List.Label>{t('feature.productSettings.forgetApp')}</List.Label>
            <List.Description>{t('feature.productSettings.data.forgetDescription')}</List.Description>
          </List.Item>
        </List.Root>
      </SettingsSection>

      <ConfirmDialog
        confirmLabel={t('feature.productSettings.clearCache')}
        confirmVariant="primary"
        description={t('feature.productSettings.clearCacheDialog.description')}
        open={clearCacheDialogOpen}
        title={t('feature.productSettings.clearCacheDialog.title', { productName })}
        cancelLabel={t('common.action.cancel')}
        onConfirm={handleClearCache}
        onOpenChange={setClearCacheDialogOpen}
      />

      <ConfirmDialog
        confirmLabel={t('feature.productSettings.forgetApp')}
        confirmVariant="danger"
        description={t('feature.productSettings.forgetDialog.description', { productName })}
        open={forgetDialogOpen}
        title={t('feature.productSettings.forgetDialog.title', { productName })}
        cancelLabel={t('common.action.cancel')}
        onConfirm={handleForget}
        onOpenChange={setForgetDialogOpen}
      />
    </>
  );
};

const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmVariant,
  cancelLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant: 'primary' | 'danger';
  cancelLabel: string;
  onConfirm: VoidFunction;
}) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Content>
      <SurfaceHeader.Root>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>{description}</Dialog.Description>
      </SurfaceHeader.Root>
      <Dialog.Footer>
        <div className="flex w-full gap-2">
          <div className="flex-1">
            <Dialog.Close asChild>
              <Button horizontalSize="fill">{cancelLabel}</Button>
            </Dialog.Close>
          </div>
          <div className="flex-1">
            <Button variant={confirmVariant} horizontalSize="fill" onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog.Root>
);
