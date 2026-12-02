import { type GrantedAccountAccess, type GrantedPattern, type ProductPermissionEntry } from '@/domains/product';

import { type RequestedPermissionId } from './types';

function allowedPermissionIds(
  entries: ProductPermissionEntry[],
  patterns: GrantedPattern[],
  accountAccess: GrantedAccountAccess[],
): RequestedPermissionId[] {
  const ids: RequestedPermissionId[] = entries.filter(entry => entry.status === 'granted').map(entry => entry.permissionId);

  if (patterns.some(entry => entry.status === 'granted')) {
    ids.push('ExternalRequest');
  }
  if (accountAccess.some(entry => entry.status === 'granted')) {
    ids.push('AccountAccess');
  }

  return ids;
}

export const productSettingsService = { allowedPermissionIds };
