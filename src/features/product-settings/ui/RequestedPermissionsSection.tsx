import { EmptyState, List, SettingsSection } from '@/shared/components';
import { useRetainedKeys } from '@/shared/hooks';
import { Link2Icon, ShieldIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import {
  type PermissionId,
  type PermissionStatus,
  permissionsService,
  useSetPermissionStatus,
  useWatchGrantedAccountAccess,
  useWatchGrantedPatterns,
  useWatchProductPermissions,
} from '@/domains/product';
import { PERMISSION_METADATA, PermissionStatusControl, getPermissionMeta } from '@/widgets/Permission';

import { PermissionDisclosureRow } from './PermissionDisclosureRow';

type Props = {
  productId: string;
};

export const RequestedPermissionsSection = ({ productId }: Props) => {
  const { t } = useTranslation();
  const setPermissionStatus = useSetPermissionStatus();
  const { data: entries, fulfilled } = useWatchProductPermissions(productId);
  const { data: patterns, fulfilled: patternsFulfilled } = useWatchGrantedPatterns(productId);
  const { data: accountAccess, fulfilled: accountAccessFulfilled } = useWatchGrantedAccountAccess(productId);

  // A key reset to Ask leaves its read; its row stays, with Ask pressed, until the page shows another app.
  const permissionIds = useRetainedKeys(
    entries.filter(entry => entry.status !== 'ask').map(entry => entry.permissionId),
    productId,
  );
  const domains = useRetainedKeys(
    patterns.map(entry => entry.pattern),
    productId,
  );
  const contexts = useRetainedKeys(
    accountAccess.map(entry => entry.targetProductId),
    productId,
  );

  const answered = PERMISSION_METADATA.filter(meta => permissionIds.includes(meta.id));
  const webDomainsMeta = getPermissionMeta('ExternalRequest');
  const hasRows = answered.length > 0 || domains.length > 0 || contexts.length > 0;
  const showEmpty = fulfilled && patternsFulfilled && accountAccessFulfilled && !hasRows;

  const changeStatus = (permissionId: PermissionId, status: PermissionStatus) => {
    const request = permissionsService.toAuthorizationRequest(permissionId);
    if (!request) return;

    setPermissionStatus.run({ productId, request, status });
  };

  const changeDomainStatus = (pattern: string, status: PermissionStatus) => {
    const request = permissionsService.toAuthorizationRequest('ExternalRequest', { pattern });
    if (!request) return;

    setPermissionStatus.run({ productId, request, status });
  };

  const changeContextStatus = (targetProductId: string, status: PermissionStatus) => {
    setPermissionStatus.run({ productId, request: permissionsService.toAccountAccessRequest(targetProductId), status });
  };

  return (
    <SettingsSection
      layout="list"
      title={t('feature.productSettings.requestedPermissions')}
      meta={hasRows ? t('feature.productSettings.askIsDefault') : undefined}
    >
      {hasRows || showEmpty ? (
        <List.Root>
          {showEmpty ? <EmptyState icon={<ShieldIcon />} title={t('feature.productSettings.noPermissions')} /> : null}
          {answered.map(meta => {
            const label = t(meta.labelKey);

            return (
              <List.Item
                key={meta.id}
                testId={TEST_IDS.permissionRow}
                action={
                  <PermissionStatusControl
                    label={t('feature.productSettings.permissionAccess', { permission: label })}
                    value={entries.find(entry => entry.permissionId === meta.id)?.status ?? 'ask'}
                    onChange={status => changeStatus(meta.id, status)}
                  />
                }
              >
                <List.Icon>{meta.icon}</List.Icon>
                <List.Label>{label}</List.Label>
                <List.Description>{t(meta.descriptionKey)}</List.Description>
              </List.Item>
            );
          })}
          {webDomainsMeta && domains.length > 0 ? (
            <PermissionDisclosureRow
              icon={webDomainsMeta.icon}
              label={t(webDomainsMeta.labelKey)}
              description={t(webDomainsMeta.descriptionKey)}
              countLabel={t('feature.productSettings.webDomains.count', { count: domains.length })}
              entries={domains.map(pattern => ({
                key: pattern,
                label: pattern,
                status: patterns.find(entry => entry.pattern === pattern)?.status ?? 'ask',
              }))}
              accessLabel={domain => t('feature.productSettings.webDomains.access', { domain })}
              onStatusChange={changeDomainStatus}
            />
          ) : null}
          {contexts.length > 0 ? (
            <PermissionDisclosureRow
              icon={<Link2Icon />}
              label={t('feature.productSettings.aliasPermission.label')}
              description={t('feature.productSettings.aliasPermission.description')}
              countLabel={t('feature.productSettings.aliasPermission.contextCount', { count: contexts.length })}
              entries={contexts.map(targetProductId => ({
                key: targetProductId,
                label: targetProductId,
                status: accountAccess.find(entry => entry.targetProductId === targetProductId)?.status ?? 'ask',
              }))}
              accessLabel={product => t('feature.productSettings.aliasPermission.access', { product })}
              onStatusChange={changeContextStatus}
            />
          ) : null}
        </List.Root>
      ) : null}
    </SettingsSection>
  );
};
