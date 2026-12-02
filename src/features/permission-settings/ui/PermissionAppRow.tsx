import { AppIcon, List } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type PermissionStatus, useDisplayedProduct } from '@/domains/product';
import { PermissionStatusControl } from '@/widgets/Permission';
import { useProductHeaderProps } from '@/widgets/ProductHeader';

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
    <List.Item
      testId={TEST_IDS.permissionRow}
      action={
        <PermissionStatusControl
          label={t('feature.permissionSettings.detail.accessFor', { permission: permissionLabel, productName: header.name })}
          value={status}
          onChange={onStatusChange}
        />
      }
      onClick={onOpen}
    >
      <List.Icon>
        <AppIcon size="40" src={header.iconSrc} alt={header.name} />
      </List.Icon>
      <List.Label>{header.name}</List.Label>
      {header.description && header.description !== header.name ? (
        <List.Description>{header.description}</List.Description>
      ) : null}
    </List.Item>
  );
};
