import 'fake-indexeddb/auto';

import {
  type CoreStorageKey,
  type PermissionAuthorizationRequest,
  type PermissionAuthorizationStatus,
  StoredPermissionRequest,
} from '@parity/truapi-host';
import { filter, firstValueFrom, of, timeout } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { appDatabase } from '@/shared/database';
import { coreStorageRepository } from '../core-storage/repository';
import { coreSlotService } from '../core-storage/service';
import { dotNsTldResource } from '../dotns/resource';
import { permissionsService } from '../permissions/service';
import { type GrantedAccountAccess } from '../permissions/types';

import { dotNsUseCase } from './dotns';
import { permissionsUseCase } from './permissions';

// Annotated rather than inferred: a bare object literal widens `tag` to `string`,
// which is not assignable to the discriminated union, and the spec is typechecked.
const CAMERA: PermissionAuthorizationRequest = { tag: 'Device', value: 'Camera' };

const adapter = {
  getStatus: vi.fn(),
  getStatuses: vi.fn(),
  setStatus: vi.fn(),
};

describe('permissionsUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionsUseCase._resetPermissionLookups();
    permissionsUseCase.setPermissionsAdapter(adapter);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await appDatabase.table('coreStorage').clear();
  });

  it('reads the whole catalogue in one call', async () => {
    adapter.getStatuses.mockResolvedValue(permissionsService.catalogueRequests().map(() => 'Authorized'));

    const entries = await firstValueFrom(permissionsUseCase.watchProductPermissions({ productId: 'one.dot' }));

    expect(adapter.getStatuses).toHaveBeenCalledTimes(1);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every(entry => entry.status === 'granted')).toBe(true);
  });

  it('rolls up only the products that answered', async () => {
    vi.spyOn(coreStorageRepository, 'productIdsWithPermissionSlots$').mockReturnValue(of(['one.dot', 'two.dot']));
    vi.spyOn(coreStorageRepository, 'permissionSlots$').mockReturnValue(of([]));
    adapter.getStatuses.mockImplementation((productId: string, requests: PermissionAuthorizationRequest[]) =>
      Promise.resolve(
        requests.map(request =>
          productId === 'one.dot' && request.tag === 'Device' && request.value === 'Camera' ? 'Authorized' : 'NotDetermined',
        ),
      ),
    );

    const rollup = await firstValueFrom(permissionsUseCase.watchAggregatedPermissions());

    expect(rollup).toEqual([{ id: 'Camera', grantedCount: 1, apps: [{ productId: 'one.dot', status: 'granted' }] }]);
  });

  it('fails closed when the core read rejects', async () => {
    adapter.getStatuses.mockRejectedValue(new Error('worker gone'));

    const entries = await firstValueFrom(permissionsUseCase.watchProductPermissions({ productId: 'one.dot' }));

    expect(entries.every(entry => entry.status === 'ask')).toBe(true);
  });

  it('fails closed when no adapter has been injected', async () => {
    permissionsUseCase.setPermissionsAdapter(null);

    await expect(permissionsUseCase.getPermissionStatus({ productId: 'one.dot', request: CAMERA })).resolves.toBe('ask');
  });

  it('fails closed rather than hanging when the adapter never answers', async () => {
    vi.useFakeTimers();
    adapter.getStatus.mockReturnValue(new Promise(() => {}));

    const pending = permissionsUseCase.getPermissionStatus({ productId: 'hangs.dot', request: CAMERA });
    await vi.advanceTimersByTimeAsync(5_000);

    await expect(pending).resolves.toBe('ask');
    vi.useRealTimers();
  });

  it('de-duplicates concurrent identical lookups without retaining the result', async () => {
    adapter.getStatus.mockResolvedValue('Authorized');

    await Promise.all([
      permissionsUseCase.getPermissionStatus({ productId: 'dedupe.dot', request: CAMERA }),
      permissionsUseCase.getPermissionStatus({ productId: 'dedupe.dot', request: CAMERA }),
    ]);
    expect(adapter.getStatus).toHaveBeenCalledTimes(1);

    await permissionsUseCase.getPermissionStatus({ productId: 'dedupe.dot', request: CAMERA });
    expect(adapter.getStatus).toHaveBeenCalledTimes(2);
  });

  describe('account access', () => {
    const encoder = new TextEncoder();

    async function storeAccountAccess(scope: string, target: string) {
      const coreKey: CoreStorageKey = {
        tag: 'PermissionAuthorization',
        value: { scope, request: { tag: 'AccountAccess', value: { target } } },
      };

      await coreStorageRepository.writeSlot(
        encoder.encode(`${scope}/${target}`),
        new Uint8Array([1]),
        coreSlotService.describeSlot(coreKey),
      );
    }

    // Refuses a whole batch that names a target it does not serve, as the core does.
    function answerByTarget(answers: Record<string, PermissionAuthorizationStatus>) {
      adapter.getStatuses.mockImplementation(async (_productId: string, requests: PermissionAuthorizationRequest[]) =>
        requests.map(request => {
          const answer = request.tag === 'AccountAccess' ? answers[request.value.targetProductId] : undefined;
          if (!answer) throw new Error('target not served');

          return answer;
        }),
      );
    }

    function askedTargets() {
      const asked: PermissionAuthorizationRequest[] = adapter.getStatuses.mock.calls.flatMap(([, requests]) => requests);

      return asked.flatMap(request => (request.tag === 'AccountAccess' ? [request.value.targetProductId] : []));
    }

    function readAccountAccess(productId: string) {
      return firstValueFrom(permissionsUseCase.watchGrantedAccountAccess({ productId }));
    }

    beforeEach(() => {
      dotNsTldResource.instead(() => '.paseo');
    });

    it('lists a slot stored under product labels by its full target id', async () => {
      await storeAccountAccess('x', 'a');
      answerByTarget({ 'a.paseo': 'Denied' });

      await expect(readAccountAccess('x.paseo')).resolves.toEqual([{ targetProductId: 'a.paseo', status: 'denied' }]);
      expect(askedTargets()).toEqual(['a.paseo']);
    });

    it('lists a target stored under both its label and its full id once', async () => {
      await storeAccountAccess('x', 'a');
      await storeAccountAccess('x.paseo', 'a.paseo');
      answerByTarget({ 'a.paseo': 'Authorized' });

      await expect(readAccountAccess('x.paseo')).resolves.toEqual([{ targetProductId: 'a.paseo', status: 'granted' }]);
    });

    it('leaves out a target of another network without losing the other rows', async () => {
      await storeAccountAccess('x.paseo', 'a.paseo');
      await storeAccountAccess('x.paseo', 'b.dot');
      answerByTarget({ 'a.paseo': 'Authorized' });

      await expect(readAccountAccess('x.paseo')).resolves.toEqual([{ targetProductId: 'a.paseo', status: 'granted' }]);
      expect(askedTargets()).not.toContain('b.dot');
    });

    it('lists full ids and leaves labels out when the TLD read fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(dotNsUseCase, 'getActiveTld').mockRejectedValue(new Error('unreachable chain'));
      await storeAccountAccess('x.paseo', 'a.paseo');
      await storeAccountAccess('x', 'b');
      answerByTarget({ 'a.paseo': 'Authorized', 'b.paseo': 'Authorized' });

      await expect(readAccountAccess('x.paseo')).resolves.toEqual([{ targetProductId: 'a.paseo', status: 'granted' }]);
    });

    it('waits for the TLD, but no longer than five seconds', async () => {
      vi.useFakeTimers();
      try {
        vi.spyOn(dotNsUseCase, 'getActiveTld').mockReturnValue(new Promise(() => {}));
        const request = StoredPermissionRequest.enc({ tag: 'AccountAccess', value: { target: 'a.paseo' } });
        vi.spyOn(coreStorageRepository, 'permissionSlots$').mockReturnValue(of([request]));
        answerByTarget({ 'a.paseo': 'Authorized' });
        const emitted: GrantedAccountAccess[][] = [];

        const subscription = permissionsUseCase
          .watchGrantedAccountAccess({ productId: 'x.paseo' })
          .subscribe(value => emitted.push(value));
        await vi.advanceTimersByTimeAsync(4_999);
        expect(emitted).toEqual([]);

        await vi.advanceTimersByTimeAsync(100);
        expect(emitted).toEqual([[{ targetProductId: 'a.paseo', status: 'granted' }]]);
        subscription.unsubscribe();
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not list the slot of another product', async () => {
      await storeAccountAccess('y', 'a');
      answerByTarget({ 'a.paseo': 'Authorized' });

      await expect(readAccountAccess('x.paseo')).resolves.toEqual([]);
    });

    it('names a product known only by a label with the TLD of the network', async () => {
      await storeAccountAccess('x', 'a');

      const ids = await firstValueFrom(
        permissionsUseCase.watchProductsWithPermissions().pipe(
          filter(productIds => productIds.length > 0),
          timeout(1_000),
        ),
      );

      expect(ids).toEqual(['x.paseo']);
    });

    it('lists the products stored under full ids before the TLD is known', async () => {
      vi.spyOn(dotNsUseCase, 'getActiveTld').mockReturnValue(new Promise(() => {}));
      await storeAccountAccess('x.paseo', 'a.paseo');

      const ids = await firstValueFrom(permissionsUseCase.watchProductsWithPermissions().pipe(timeout(1_000)));

      expect(ids).toEqual(['x.paseo']);
    });
  });
});
