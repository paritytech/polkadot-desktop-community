import { describe, expect, it } from 'vitest';

import { productSettingsService } from './service';

const { allowedPermissionIds } = productSettingsService;

describe('productSettingsService.allowedPermissionIds', () => {
  it('lists granted catalogue entries in order', () => {
    expect(
      allowedPermissionIds(
        [
          { permissionId: 'Camera', status: 'granted' },
          { permissionId: 'Clipboard', status: 'granted' },
        ],
        [],
        [],
      ),
    ).toEqual(['Camera', 'Clipboard']);
  });

  it('skips asked and denied entries', () => {
    expect(
      allowedPermissionIds(
        [
          { permissionId: 'Camera', status: 'ask' },
          { permissionId: 'Clipboard', status: 'denied' },
          { permissionId: 'Motion', status: 'granted' },
        ],
        [],
        [],
      ),
    ).toEqual(['Motion']);
  });

  it('adds Web Domains when a domain is allowed', () => {
    expect(
      allowedPermissionIds(
        [{ permissionId: 'Camera', status: 'granted' }],
        [
          { pattern: 'a.example', status: 'denied' },
          { pattern: 'b.example', status: 'granted' },
        ],
        [],
      ),
    ).toEqual(['Camera', 'ExternalRequest']);
  });

  it('adds account access when a context is allowed', () => {
    expect(allowedPermissionIds([], [], [{ targetProductId: 'other.dot', status: 'granted' }])).toEqual(['AccountAccess']);
  });

  it('returns nothing for an app with no allowed permission', () => {
    expect(
      allowedPermissionIds(
        [{ permissionId: 'Camera', status: 'ask' }],
        [{ pattern: 'a.example', status: 'denied' }],
        [{ targetProductId: 'other.dot', status: 'ask' }],
      ),
    ).toEqual([]);
  });
});
