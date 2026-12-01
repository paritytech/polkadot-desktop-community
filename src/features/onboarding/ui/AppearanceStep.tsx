import { Slot } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { onboardingAppearanceSlot } from '../di';

import { StepCopy } from './StepCopy';

export const AppearanceStep = () => {
  const { t } = useTranslation();

  return (
    <>
      <StepCopy title={t('feature.onboarding.appearance.title')} description={t('feature.onboarding.appearance.description')} />
      <Slot id={onboardingAppearanceSlot} />
    </>
  );
};
