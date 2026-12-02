import { type ReactNode } from 'react';

import { AppIcon, List } from '@/shared/components';
import { Link2Icon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import {
  type Product,
  permissionsService,
  useDisplayedProduct,
  useOfflineCacheSize,
  useWatchGrantedAccountAccess,
  useWatchGrantedPatterns,
  useWatchProductPermissions,
} from '@/domains/product';
import { getPermissionMeta } from '@/widgets/Permission';
import { useProductHeaderProps } from '@/widgets/ProductHeader';

const VISIBLE_PERMISSION_ICONS = 4;

type Props = {
  productId: string;
  product: Nullable<Product>;
  onClick: VoidFunction;
};

type AllowedPermission = { id: string; icon: ReactNode; label: string };

export const ProductListRow = ({ productId, product, onClick }: Props) => {
  const { t } = useTranslation();
  // A committed product is already resolved.
  const { data: displayed } = useDisplayedProduct(product ? null : productId);
  const header = useProductHeaderProps({ product: product ?? displayed, fallbackName: productId });
  const { data: entries } = useWatchProductPermissions(productId);
  const { data: patterns } = useWatchGrantedPatterns(productId);
  const { data: accountAccess } = useWatchGrantedAccountAccess(productId);
  const cacheSize = useOfflineCacheSize(productId);

  const allowed = permissionsService.grantedPermissionIds(entries, patterns, accountAccess).flatMap((id): AllowedPermission[] => {
    if (id === 'AccountAccess') {
      return [{ id, icon: <Link2Icon />, label: t('feature.productSettings.aliasPermission.label') }];
    }
    const meta = getPermissionMeta(id);

    return meta ? [{ id, icon: meta.icon, label: t(meta.labelKey) }] : [];
  });
  const hidden = allowed.length - VISIBLE_PERMISSION_ICONS;

  const icons =
    allowed.length > 0 ? (
      <span
        role="img"
        aria-label={t('feature.productSettings.allowedPermissions', {
          permissions: allowed.map(permission => permission.label).join(', '),
        })}
        className="flex items-center gap-2"
      >
        {allowed.slice(0, VISIBLE_PERMISSION_ICONS).map(permission => (
          <span key={permission.id} className="flex [&>svg]:size-4">
            {permission.icon}
          </span>
        ))}
        {hidden > 0 ? t('feature.productSettings.morePermissions', { count: hidden }) : null}
      </span>
    ) : null;

  return (
    <List.Item onClick={onClick}>
      <List.Icon>
        <AppIcon size="40" src={header.iconSrc} alt={header.name} />
      </List.Icon>
      <List.Label>{header.name}</List.Label>
      {header.description && header.description !== header.name ? (
        <List.Description>{header.description}</List.Description>
      ) : null}
      {icons || cacheSize > 0 ? (
        <List.Meta>
          <span className="flex items-center gap-3">
            {icons}
            {cacheSize > 0 ? <span className="tabular-nums">{formatBytes(cacheSize)}</span> : null}
          </span>
        </List.Meta>
      ) : null}
      <List.Chevron />
    </List.Item>
  );
};

export const ProductListRowSkeleton = () => (
  <List.Item>
    <List.Icon>
      <span className="block size-10 animate-pulse rounded-lg bg-chrome-fill" />
    </List.Icon>
    <List.Label>
      <span className="block h-3 w-40 animate-pulse rounded bg-chrome-fill" />
    </List.Label>
    <List.Description>
      <span className="block h-2 w-24 animate-pulse rounded bg-chrome-fill" />
    </List.Description>
  </List.Item>
);
