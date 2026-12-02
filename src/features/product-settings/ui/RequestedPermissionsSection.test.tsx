// @vitest-environment happy-dom

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import {
  type GrantedAccountAccess,
  type GrantedPattern,
  type ProductPermissionEntry,
  PERMISSION_IDS,
  permissionsService,
  permissionsUseCase,
} from '@/domains/product';

import { RequestedPermissionsSection } from './RequestedPermissionsSection';

const PRODUCT_ID = 'tickets.dot';

const MICROPHONE_GRANTED: ProductPermissionEntry[] = PERMISSION_IDS.map(permissionId => ({
  permissionId,
  status: permissionId === 'Microphone' ? 'granted' : 'ask',
}));

const ALL_ASK: ProductPermissionEntry[] = PERMISSION_IDS.map(permissionId => ({ permissionId, status: 'ask' }));

let entries$: BehaviorSubject<ProductPermissionEntry[]>;
let patterns$: BehaviorSubject<GrantedPattern[]>;
let accountAccess$: BehaviorSubject<GrantedAccountAccess[]>;

// The permission reads and the write are core-backed, not resource-backed, so the use-case methods behind the hooks are
// spied in place; the hooks themselves stay real.
beforeEach(() => {
  entries$ = new BehaviorSubject<ProductPermissionEntry[]>([]);
  patterns$ = new BehaviorSubject<GrantedPattern[]>([]);
  accountAccess$ = new BehaviorSubject<GrantedAccountAccess[]>([]);
  vi.spyOn(permissionsUseCase, 'watchProductPermissions').mockImplementation(() => entries$);
  vi.spyOn(permissionsUseCase, 'watchGrantedPatterns').mockImplementation(() => patterns$);
  vi.spyOn(permissionsUseCase, 'watchGrantedAccountAccess').mockImplementation(() => accountAccess$);
  vi.spyOn(permissionsUseCase, 'setPermissionStatus').mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const renderSection = () =>
  render(
    <TranslationProvider>
      <RequestedPermissionsSection productId={PRODUCT_ID} />
    </TranslationProvider>,
  );

const isPressed = (control: HTMLElement, name: string) =>
  within(control).getByRole('button', { name }).getAttribute('aria-pressed') === 'true';

describe('RequestedPermissionsSection', () => {
  it('lists the answered permissions with their answer', async () => {
    entries$.next(MICROPHONE_GRANTED);

    renderSection();

    const control = await screen.findByRole('group', { name: 'Microphone access' });

    expect(isPressed(control, 'Allow')).toBe(true);
    expect(screen.queryByRole('group', { name: 'Camera access' })).toBeNull();
    expect(screen.getByText('Ask is the default')).toBeTruthy();
  });

  it('writes a catalogue answer', async () => {
    const user = userEvent.setup();
    entries$.next(MICROPHONE_GRANTED);

    renderSection();

    const control = await screen.findByRole('group', { name: 'Microphone access' });
    await user.click(within(control).getByRole('button', { name: 'Deny' }));

    await waitFor(() =>
      expect(permissionsUseCase.setPermissionStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: PRODUCT_ID,
          request: { tag: 'Device', value: 'Microphone' },
          status: 'denied',
        }),
      ),
    );
  });

  it('keeps a reset permission with Ask pressed', async () => {
    entries$.next(MICROPHONE_GRANTED);

    renderSection();
    await screen.findByRole('group', { name: 'Microphone access' });

    act(() => entries$.next(ALL_ASK));

    const control = await screen.findByRole('group', { name: 'Microphone access' });

    await waitFor(() => expect(isPressed(control, 'Ask')).toBe(true));
  });

  it('opens the domains of Web Domains', async () => {
    const user = userEvent.setup();
    patterns$.next([{ pattern: 'api.example.net', status: 'granted' }]);

    renderSection();

    const toggle = await screen.findByRole('button', { name: /1 domain$/ });

    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    await user.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const control = screen.getByRole('group', { name: 'Access to api.example.net' });

    expect(isPressed(control, 'Allow')).toBe(true);

    await user.click(within(control).getByRole('button', { name: 'Deny' }));

    await waitFor(() =>
      expect(permissionsUseCase.setPermissionStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: PRODUCT_ID,
          request: permissionsService.toAuthorizationRequest('ExternalRequest', { pattern: 'api.example.net' }),
          status: 'denied',
        }),
      ),
    );
  });

  it('keeps a reset domain with Ask pressed', async () => {
    const user = userEvent.setup();
    patterns$.next([{ pattern: 'api.example.net', status: 'granted' }]);

    renderSection();
    await user.click(await screen.findByRole('button', { name: /1 domain$/ }));
    await screen.findByRole('group', { name: 'Access to api.example.net' });

    act(() => patterns$.next([]));

    const control = await screen.findByRole('group', { name: 'Access to api.example.net' });

    await waitFor(() => expect(isPressed(control, 'Ask')).toBe(true));
  });

  it('opens the contexts of Alias', async () => {
    const user = userEvent.setup();
    accountAccess$.next([
      { targetProductId: 'wallet.dot', status: 'granted' },
      { targetProductId: 'pay.dot', status: 'ask' },
    ]);

    renderSection();
    await user.click(await screen.findByRole('button', { name: /2 contexts$/ }));

    expect(isPressed(screen.getByRole('group', { name: 'Access for wallet.dot' }), 'Allow')).toBe(true);
    expect(isPressed(screen.getByRole('group', { name: 'Access for pay.dot' }), 'Ask')).toBe(true);

    act(() => accountAccess$.next([]));

    await waitFor(() => expect(isPressed(screen.getByRole('group', { name: 'Access for wallet.dot' }), 'Ask')).toBe(true));
    expect(isPressed(screen.getByRole('group', { name: 'Access for pay.dot' }), 'Ask')).toBe(true);
  });

  it('says when nothing was requested', async () => {
    entries$.next(ALL_ASK);

    renderSection();

    const empty = await screen.findByText('No permissions requested');
    expect(empty.closest('[data-slot="list-root"]')).not.toBeNull();
    expect(screen.queryByText('Ask is the default')).toBeNull();
  });
});
