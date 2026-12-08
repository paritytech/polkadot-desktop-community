// @vitest-environment happy-dom

import { type AuthState } from '@parity/truapi-host';
import { act, renderHook, waitFor } from '@testing-library/react';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import { chainConnectionStatusResource } from '@/domains/network';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

import { usePairing } from './usePairing';

const disconnected: AuthState = { tag: 'Disconnected', value: undefined };
const pairing: AuthState = { tag: 'Pairing', value: { deeplink: 'polkadotapp://pair?handshake=0x00' } };
const authenticating: AuthState = { tag: 'Authenticating', value: undefined };
const connected: AuthState = { tag: 'Connected', value: { publicKey: `0x${'00'.repeat(32)}` } };
const loginFailed: AuthState = { tag: 'LoginFailed', value: { kind: 'Other', reason: 'boom' } };

const publish = (state: AuthState) => act(() => truapiRuntimeUseCase.publishAuthState(state));

const renderPairing = (active: boolean, onConnected: VoidFunction = vi.fn()) =>
  renderHook((props: { active: boolean }) => usePairing({ active: props.active, onConnected }), {
    initialProps: { active },
    wrapper: TranslationProvider,
  });

const settle = async (result: { current: ReturnType<typeof usePairing> }) => {
  await waitFor(() => expect(result.current.card.kind).not.toBe('connection'));
};

beforeEach(() => {
  vi.spyOn(truapiRuntimeUseCase, 'requestLogin').mockResolvedValue('');
  chainConnectionStatusResource.instead(() => of('connected'));
});

afterEach(() => {
  act(() => truapiRuntimeUseCase.dispose());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('usePairing', () => {
  it('does not request a login while inactive', async () => {
    const { result } = renderPairing(false);
    await settle(result);

    publish(disconnected);

    expect(truapiRuntimeUseCase.requestLogin).not.toHaveBeenCalled();
    expect(result.current.bootReconnecting).toBe(false);
  });

  it('requests a login on the sign-in step', async () => {
    const { result } = renderPairing(true);
    await settle(result);

    publish(disconnected);

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  it('does not request again while pairing', async () => {
    const { result, rerender } = renderPairing(true);
    await settle(result);

    publish(pairing);
    rerender({ active: false });
    rerender({ active: true });

    expect(truapiRuntimeUseCase.requestLogin).not.toHaveBeenCalled();
  });

  it('does not request twice for one wait', async () => {
    const { result, rerender } = renderPairing(true);
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);

    rerender({ active: false });
    rerender({ active: true });

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  it('asks again after a rejected request', async () => {
    vi.mocked(truapiRuntimeUseCase.requestLogin).mockRejectedValueOnce(new Error('x'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result, rerender } = renderPairing(true);
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(consoleError).toHaveBeenCalled());

    rerender({ active: false });
    rerender({ active: true });

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(2);
  });

  it('requests again after the core returns to Disconnected', async () => {
    const { result } = renderPairing(true);
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);

    publish(pairing);
    publish(disconnected);

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(2);
  });

  it('gates a session restored at boot', async () => {
    const onConnected = vi.fn();
    const { result } = renderPairing(true, onConnected);
    await settle(result);

    publish(authenticating);
    expect(result.current.bootReconnecting).toBe(true);

    publish(connected);

    expect(onConnected).toHaveBeenCalledTimes(1);
    expect(result.current.finalePetals).toBeNull();
  });

  it('waits for the sign-in step before leaving a signed-in session', async () => {
    const onConnected = vi.fn();
    const { result, rerender } = renderPairing(false, onConnected);
    await settle(result);

    publish(connected);
    expect(onConnected).not.toHaveBeenCalled();

    rerender({ active: true });
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('plays the finale after a shown QR', async () => {
    const onConnected = vi.fn();
    const { result } = renderPairing(true, onConnected);
    await settle(result);
    vi.useFakeTimers();

    publish(pairing);
    publish(connected);

    expect(result.current.finalePetals).toBe(5);
    expect(onConnected).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.finalePetals).toBe(6);
    expect(onConnected).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('restarts the finale at 5 petals on a second Connected', async () => {
    const { result } = renderPairing(true);
    await settle(result);
    vi.useFakeTimers();

    publish(pairing);
    publish(connected);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.finalePetals).toBe(6);

    publish(disconnected);
    expect(result.current.finalePetals).toBeNull();

    publish(connected);
    expect(result.current.finalePetals).toBe(5);
  });

  it('clears the finale on unmount', async () => {
    const onConnected = vi.fn();
    const { result, unmount } = renderPairing(true, onConnected);
    await settle(result);
    vi.useFakeTimers();

    publish(pairing);
    publish(connected);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    unmount();
    vi.advanceTimersByTime(2000);

    expect(onConnected).not.toHaveBeenCalled();
  });

  it('locks the network while waiting and completing', async () => {
    const { result } = renderPairing(true);
    await settle(result);

    publish(disconnected);
    expect(result.current.networkLocked).toBe(true);

    publish(pairing);
    expect(result.current.networkLocked).toBe(false);

    publish(authenticating);
    expect(result.current.networkLocked).toBe(true);

    publish(loginFailed);
    expect(result.current.networkLocked).toBe(false);
  });

  it('retry requests a login', async () => {
    const { result } = renderPairing(false);
    await settle(result);

    act(() => result.current.retry());

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  describe('error toast', () => {
    const noFreeSlots: AuthState = { tag: 'LoginFailed', value: { kind: 'NoFreeAllowanceSlots', reason: 'full' } };

    it('toasts a generic failure once', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing(true);
      await settle(result);

      publish(loginFailed);

      expect(toastError).toHaveBeenCalledTimes(1);
    });

    it('does not toast again for the same failure re-published', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing(true);
      await settle(result);

      publish(loginFailed);
      publish({ ...loginFailed });

      expect(toastError).toHaveBeenCalledTimes(1);
    });

    it('does not toast when no allowance slot is free', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing(true);
      await settle(result);

      publish(noFreeSlots);

      expect(toastError).not.toHaveBeenCalled();
    });

    it('does not toast while the connection state is not pairing', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing(true);
      await settle(result);

      publish({ tag: 'LoginFailed', value: { kind: 'Other', reason: 'Individuality: no account' } });

      expect(result.current.card.kind).toBe('connection');
      expect(toastError).not.toHaveBeenCalled();
    });
  });
});
