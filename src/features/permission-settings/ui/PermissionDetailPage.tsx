import { useNavigate } from '@tanstack/react-router';

import { EmptyState, List, SettingsList, SettingsSection, SurfaceHeader } from '@/shared/components';
import { useRetainedKeys } from '@/shared/hooks';
import { CheckIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import {
  type PermissionStatus,
  permissionsService,
  useSetPermissionStatus,
  useWatchAggregatedPermissions,
} from '@/domains/product';
import { getPermissionMeta } from '@/widgets/Permission';

import { PermissionAppRow } from './PermissionAppRow';

type Props = {
  permissionId: string;
  onBack: VoidFunction;
};

export const PermissionDetailPage = ({ permissionId, onBack }: Props) => {
  const { t } = useTranslation();
  const meta = getPermissionMeta(permissionId);
  const navigate = useNavigate();
  const setPermissionStatus = useSetPermissionStatus();

  const { data: aggregated, fulfilled } = useWatchAggregatedPermissions();
  // The rollup has no entry for a permission no app answered, so a missing entry is "no apps" too.
  const apps = aggregated.find(entry => entry.id === permissionId)?.apps ?? [];
  // An app reset to Ask leaves the rollup; its row stays, with Ask pressed, until the page shows another permission.
  const productIds = useRetainedKeys(
    apps.map(app => app.productId),
    permissionId,
  );

  if (!meta) {
    return null;
  }

  const label = t(meta.labelKey);

  const changeStatus = (productId: string, status: PermissionStatus) => {
    const request = permissionsService.toAuthorizationRequest(meta.id);
    if (!request) return;

    setPermissionStatus.run({ productId, request, status });
  };

  const openApp = (productId: string) => {
    navigate({ to: '/settings/privacy/apps/$productId', params: { productId } });
  };

  return (
    <SettingsList back={{ label: t('feature.permissionSettings.heading'), onClick: onBack }}>
      <div className="flex flex-col gap-6">
        <SurfaceHeader.Root>
          <SurfaceHeader.Icon>{meta.icon}</SurfaceHeader.Icon>
          <SurfaceHeader.Title>{label}</SurfaceHeader.Title>
          <SurfaceHeader.Description>{t(meta.descriptionKey)}</SurfaceHeader.Description>
        </SurfaceHeader.Root>

        <SettingsSection title={t('feature.permissionSettings.detail.rulesTitle')}>
          <ul className="flex flex-col gap-2">
            {meta.ruleKeys.map(key => (
              <li key={key} className="flex items-start gap-2 text-sm text-chrome-text">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-chrome-muted" />
                {t(key)}
              </li>
            ))}
          </ul>
        </SettingsSection>

        <SettingsSection
          layout="list"
          title={t('feature.permissionSettings.detail.appsLabel')}
          meta={productIds.length > 0 ? t('feature.permissionSettings.appCount', { count: productIds.length }) : undefined}
        >
          <List.Root>
            {fulfilled && productIds.length === 0 ? (
              <EmptyState icon={meta.icon} title={t('feature.permissionSettings.detail.noApps')} />
            ) : null}
            {productIds.map(productId => (
              <PermissionAppRow
                key={productId}
                productId={productId}
                permissionLabel={label}
                status={apps.find(app => app.productId === productId)?.status ?? 'ask'}
                onStatusChange={status => changeStatus(productId, status)}
                onOpen={() => openApp(productId)}
              />
            ))}
          </List.Root>
        </SettingsSection>
      </div>
    </SettingsList>
  );
};
