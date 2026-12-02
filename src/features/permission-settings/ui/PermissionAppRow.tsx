import { ListItem } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type PermissionStatus, useDisplayedProduct } from '@/domains/product';
import { PermissionStatusControl } from '@/widgets/Permission';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';

type Props = {
  productId: string;
  permissionLabel: string;
  status: PermissionStatus;
  onStatusChange: (status: PermissionStatus) => void;
  onOpen: VoidFunction;
};

export const PermissionAppRow = ({ productId, permissionLabel, status, onStatusChange, onOpen }: Props) => {
  const { t } = useTranslation();
  const { data: product } = useDisplayedProduct(productId);
  const header = useProductHeaderProps({ product, fallbackName: productId });

  return (
    <ListItem
      testId={TEST_IDS.permissionRow}
      body={<ProductHeader {...header} iconSize="40" />}
      action={
        <PermissionStatusControl
          label={t('feature.permissionSettings.detail.accessFor', { permission: permissionLabel, productName: header.name })}
          value={status}
          onChange={onStatusChange}
        />
      }
      flush
      onClick={onOpen}
    />
  );
};
