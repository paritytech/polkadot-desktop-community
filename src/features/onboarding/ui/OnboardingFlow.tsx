import { useNavigate } from '@tanstack/react-router';
import { type FC, useEffect, useRef } from 'react';

import { Button, LoadingScreen, PetalProgress } from '@/shared/components';
import { isProductionBuild } from '@/shared/env';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { useCompleteIntro } from '@/domains/application';
import { useOnboardingSteps } from '../hooks/useOnboardingSteps';
import { usePairing } from '../hooks/usePairing';

import { AppearanceStep } from './AppearanceStep';
import { IntroStep } from './IntroStep';
import { OnboardingLayout } from './OnboardingLayout';
import { PairingPane } from './PairingPane';
import { SignInStep } from './SignInStep';

type Props = {
  startsWithIntro: boolean;
};

export const OnboardingFlow: FC<Props> = ({ startsWithIntro }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { run: completeIntro } = useCompleteIntro();
  const steps = useOnboardingSteps({ startsWithIntro, onIntroCompleted: () => completeIntro() });

  const onSignIn = steps.step === 'signIn';
  const pairing = usePairing({ active: onSignIn, onConnected: () => void navigate({ to: '/dashboard' }) });

  const stageRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;

      return;
    }
    stageRef.current?.focus();
  }, [steps.step]);

  if (pairing.bootReconnecting) {
    return <LoadingScreen />;
  }

  const showsPairing = onSignIn && pairing.finalePetals === null;

  return (
    <OnboardingLayout
      pane={
        showsPairing ? (
          <PairingPane card={pairing.card} networkLocked={pairing.networkLocked} onRetry={pairing.retry} />
        ) : (
          <PetalProgress lit={pairing.finalePetals ?? steps.index + 1} className="size-90 text-chrome-text" />
        )
      }
      paneKey={showsPairing ? 'pairing' : 'mark'}
      keepPaneOnNarrow={showsPairing}
      actions={
        <>
          {!onSignIn ? (
            <div className="me-auto">
              <Button variant="ghost" data-testid={TEST_IDS.onboardingSkipIntro} onClick={steps.skip}>
                {t('feature.onboarding.skipIntro')}
              </Button>
            </div>
          ) : null}
          {onSignIn && !isProductionBuild() ? (
            <Button variant="ghost" data-testid={TEST_IDS.onboardingSkip} onClick={() => navigate({ to: '/dashboard' })}>
              {t('common.action.skip')}
            </Button>
          ) : null}
          {!onSignIn ? (
            <Button variant="primary" data-testid={TEST_IDS.onboardingContinue} onClick={steps.next}>
              {t('feature.onboarding.continue')}
            </Button>
          ) : null}
        </>
      }
    >
      <div
        key={steps.step}
        ref={stageRef}
        tabIndex={-1}
        data-testid={TEST_IDS.onboardingStep}
        data-step={steps.step}
        style={{ appRegion: 'no-drag' }}
        className={cnTw(
          'flex max-w-140 flex-col gap-6 outline-none',
          steps.leaving ? 'motion-safe:animate-onboarding-step-out' : 'motion-safe:animate-onboarding-step-in',
        )}
      >
        {steps.step === 'appearance' ? (
          <AppearanceStep />
        ) : steps.step === 'signIn' ? (
          <SignInStep returning={!startsWithIntro} />
        ) : (
          <IntroStep step={steps.step} />
        )}
      </div>
    </OnboardingLayout>
  );
};
