import { useNavigate } from '@tanstack/react-router';
import { FormattedMessage } from 'react-intl';

import { List, SettingsList, SettingsSection } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { type PermissionId, useWatchAggregatedPermissions } from '@/domains/product';
import { PERMISSION_CATEGORIES, PERMISSION_METADATA } from '@/widgets/Permission';

import { PermissionAppsStack } from './PermissionAppsStack';

export const PermissionListPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: aggregated } = useWatchAggregatedPermissions();

  const handleClick = (id: PermissionId) => {
    navigate({ to: '/settings/privacy/permissions/$permissionId', params: { permissionId: id } });
  };

  return (
    <SettingsList title={t('feature.permissionSettings.heading')} description={t('feature.permissionSettings.subheading')}>
      <div className="flex flex-col gap-6">
        {PERMISSION_CATEGORIES.map(category => {
          const items = PERMISSION_METADATA.filter(m => m.category === category.key);
          const aggregatedByCategory = items.map(item => ({
            meta: item,
            agg: aggregated.find(a => a.id === item.id),
          }));

          return (
            <SettingsSection layout="list" key={category.key} title={t(category.labelKey)}>
              <List.Root>
                {aggregatedByCategory.map(({ meta, agg }) => {
                  const productIds = agg?.apps.map(app => app.productId) ?? [];
                  const hasApps = productIds.length > 0;

                  return (
                    <List.Item key={meta.id} onClick={() => handleClick(meta.id)}>
                      <List.Icon>{meta.icon}</List.Icon>
                      <List.Label>
                        {hasApps ? t(meta.labelKey) : <span className="font-medium text-chrome-muted">{t(meta.labelKey)}</span>}
                      </List.Label>
                      <List.Description>{t(meta.descriptionKey)}</List.Description>
                      {hasApps ? (
                        <List.Meta>
                          <span className="flex items-center gap-3">
                            <PermissionAppsStack productIds={productIds.slice(0, 3)} />
                            <span className="tabular-nums">
                              <FormattedMessage id="feature.permissionSettings.appCount" values={{ count: productIds.length }} />
                            </span>
                          </span>
                        </List.Meta>
                      ) : null}
                      <List.Chevron />
                    </List.Item>
                  );
                })}
              </List.Root>
            </SettingsSection>
          );
        })}
      </div>
    </SettingsList>
  );
};
