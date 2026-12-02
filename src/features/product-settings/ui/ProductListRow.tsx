import { type ReactNode } from 'react';

import { ListItem } from '@/shared/components';
import { Link2Icon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import {
  type Product,
  isLocalhostUrl,
  useDisplayedProduct,
  useOfflineCacheSize,
  useWatchGrantedAccountAccess,
  useWatchGrantedPatterns,
  useWatchProductPermissions,
} from '@/domains/product';
import { getPermissionMeta } from '@/widgets/Permission';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { productSettingsService } from '../service';

const VISIBLE_PERMISSION_ICONS = 4;

type Props = {
  productId: string;
  product: Nullable<Product>;
  onClick: VoidFunction;
};

type AllowedPermission = { id: string; icon: ReactNode; label: string };

export const ProductListRow = ({ productId, product, onClick }: Props) => {
  const { t } = useTranslation();
  // A committed product is already resolved; localhost identifiers are never on chain, so their resolution is skipped.
  const { data: displayed } = useDisplayedProduct(product || isLocalhostUrl(productId) ? null : productId);
  const header = useProductHeaderProps({ product: product ?? displayed, fallbackName: productId });
  const { data: entries } = useWatchProductPermissions(productId);
  const { data: patterns } = useWatchGrantedPatterns(productId);
  const { data: accountAccess } = useWatchGrantedAccountAccess(productId);
  const cacheSize = useOfflineCacheSize(productId);

  const allowed = productSettingsService
    .allowedPermissionIds(entries, patterns, accountAccess)
    .flatMap((id): AllowedPermission[] => {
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
    <ListItem
      body={<ProductHeader {...header} />}
      meta={
        <span className="flex items-center gap-3">
          {icons}
          <span className="w-16 text-end tabular-nums">{cacheSize > 0 ? formatBytes(cacheSize) : null}</span>
        </span>
      }
      chevron
      onClick={onClick}
    />
  );
};

export const ProductListRowSkeleton = () => (
  <ListItem
    body={
      <span className="flex items-center gap-4">
        <span className="size-11 animate-pulse rounded-lg bg-chrome-fill" />
        <span className="flex flex-col gap-1">
          <span className="h-3 w-40 animate-pulse rounded bg-chrome-fill" />
          <span className="h-2 w-24 animate-pulse rounded bg-chrome-fill" />
        </span>
      </span>
    }
  />
);
