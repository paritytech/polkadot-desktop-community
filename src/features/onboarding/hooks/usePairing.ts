import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/shared/components';
import { useLooseRef } from '@/shared/hooks';
import { useTranslation } from '@/shared/translation';
import { truapiRuntimeUseCase, useTruapiAuthState } from '@/aggregates/truapi-runtime';
import { FINALE_HOLD_MS, FINALE_LIGHT_MS } from '../constants';
import { onboardingService } from '../service';
import { type PairingCardState } from '../types';

import { useOnboardingConnection } from './useOnboardingConnection';

type Params = {
  active: boolean;
  onConnected: VoidFunction;
};

type Pairing = {
  bootReconnecting: boolean;
  card: PairingCardState;
  networkLocked: boolean;
  finalePetals: Nullable<number>;
  retry: VoidFunction;
};

export const usePairing = ({ active, onConnected }: Params): Pairing => {
  const { t } = useTranslation();
  const authState = useTruapiAuthState();
  const connectionState = useOnboardingConnection();
  const getOnConnected = useLooseRef(onConnected);

  // `sawPairing` tells a real new pairing (which reaches `Pairing`) from the silent boot
  // reconnect of an already-paired session.
  const [sawPairing, setSawPairing] = useState(false);
  useEffect(() => {
    if (authState?.tag === 'Pairing') setSawPairing(true);
  }, [authState?.tag]);

  // The core stays `Disconnected` until `Pairing` arrives, so the tag alone cannot tell a
  // request in flight from none: the effect running again meanwhile (`active` toggling) would
  // send a second request and strand the deeplink of the first.
  const loginRequested = useRef(false);
  const startLogin = useCallback((failureLabel: string) => {
    loginRequested.current = true;
    void truapiRuntimeUseCase.requestLogin().catch((error: unknown) => {
      loginRequested.current = false;
      console.error(failureLabel, error);
    });
  }, []);
  useEffect(() => {
    if (authState?.tag !== 'Disconnected') {
      loginRequested.current = false;

      return;
    }
    if (!active || loginRequested.current) return;

    startLogin('[truapi] login request failed');
  }, [active, authState?.tag, startLogin]);

  const card = onboardingService.pairingCardState(connectionState, authState);

  const genericErrorReason = card.kind === 'error' && card.error === 'generic' ? card.reason : null;
  const getT = useLooseRef(t);
  useEffect(() => {
    if (genericErrorReason === null) return;

    toast.error({ title: getT()('feature.onboarding.errorTitle') });
  }, [genericErrorReason, getT]);

  const [lastPetalLit, setLastPetalLit] = useState(false);
  const playsFinale = sawPairing && authState?.tag === 'Connected';
  useEffect(() => {
    if (authState?.tag !== 'Connected') {
      setLastPetalLit(false);

      return;
    }
    // A signed-in user replaying the intro is `Connected` from its first step, and leaves only
    // once the sign-in step is reached.
    if (!active) return;

    if (!sawPairing) {
      getOnConnected()();

      return;
    }

    const light = setTimeout(() => setLastPetalLit(true), FINALE_LIGHT_MS);
    const done = setTimeout(() => getOnConnected()(), FINALE_LIGHT_MS + FINALE_HOLD_MS);

    return () => {
      clearTimeout(light);
      clearTimeout(done);
    };
  }, [active, authState?.tag, sawPairing, getOnConnected]);

  // The core owns the device identity and mints fresh pairing material per attempt, so a
  // retry is just another login.
  const retry = useCallback(() => startLogin('[truapi] login retry failed'), [startLogin]);

  return {
    bootReconnecting: onboardingService.isBootReconnecting(connectionState, authState, sawPairing),
    card,
    networkLocked: onboardingService.isNetworkLocked(card),
    finalePetals: playsFinale ? (lastPetalLit ? 6 : 5) : null,
    retry,
  };
};
