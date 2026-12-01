import { type ReactNode } from 'react';

import { Button, EmptyState, Spinner } from '@/shared/components';
import { ClockIcon, WifiOffIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type OnboardingConnectionState } from '../types';

type Props = {
  state: Exclude<OnboardingConnectionState, 'pairing'>;
  onRetry: VoidFunction;
};

const spinnerIcon = <Spinner size={28} />;

const ICONS: Record<Exclude<OnboardingConnectionState, 'pairing'>, ReactNode> = {
  offline: <WifiOffIcon />,
  reaching: spinnerIcon,
  restored: spinnerIcon,
  accountSetup: <ClockIcon />,
};

export const OnboardingConnectionPanel = ({ state, onRetry }: Props) => {
  const { t } = useTranslation();

  return (
    <EmptyState
      testId={TEST_IDS.onboardingConnectionPanel}
      icon={ICONS[state]}
      title={t(`feature.onboarding.connection.${state}.title`)}
      description={t(`feature.onboarding.connection.${state}.subtitle`)}
      action={
        state === 'accountSetup' ? (
          <Button variant="primary" size="sm" data-testid={TEST_IDS.onboardingRetryButton} onClick={onRetry}>
            {t('common.action.retry')}
          </Button>
        ) : undefined
      }
    />
  );
};
