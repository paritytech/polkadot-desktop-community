import { useEffect, useRef, useState } from 'react';

import { useLooseRef } from '@/shared/hooks';
import { ONBOARDING_STEPS, STEP_LEAVE_MS } from '../constants';
import { type OnboardingStep } from '../types';

type Params = {
  startsWithIntro: boolean;
  onIntroCompleted: VoidFunction;
};

type OnboardingSteps = {
  step: OnboardingStep;
  index: number;
  leaving: boolean;
  canBack: boolean;
  canContinue: boolean;
  back: VoidFunction;
  next: VoidFunction;
};

export const useOnboardingSteps = ({ startsWithIntro, onIntroCompleted }: Params): OnboardingSteps => {
  const [index, setIndex] = useState(() => (startsWithIntro ? 0 : ONBOARDING_STEPS.length - 1));
  const [leaving, setLeaving] = useState(false);
  // The pending leave lives in a ref, not in `leaving`: a second click handled from a stale
  // closure would still read `leaving` as false and schedule a second move.
  const leaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introRecorded = useRef(false);
  const getOnIntroCompleted = useLooseRef(onIntroCompleted);

  const step = ONBOARDING_STEPS[index] ?? 'signIn';

  useEffect(() => {
    return () => {
      if (leaveTimeout.current !== null) {
        clearTimeout(leaveTimeout.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!startsWithIntro || step !== 'signIn' || introRecorded.current) return;

    introRecorded.current = true;
    getOnIntroCompleted()();
  }, [startsWithIntro, step, getOnIntroCompleted]);

  const go = (target: number) => {
    if (leaveTimeout.current !== null || target < 0 || target >= ONBOARDING_STEPS.length) return;

    setLeaving(true);
    leaveTimeout.current = setTimeout(() => {
      leaveTimeout.current = null;
      setIndex(target);
      setLeaving(false);
    }, STEP_LEAVE_MS);
  };

  return {
    step,
    index,
    leaving,
    canBack: startsWithIntro && index > 0,
    canContinue: index < ONBOARDING_STEPS.length - 1,
    back: () => go(index - 1),
    next: () => go(index + 1),
  };
};
