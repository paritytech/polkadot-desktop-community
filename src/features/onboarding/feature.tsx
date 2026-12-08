import { createFeature } from '@/shared/feature';
import { settingsApplicationSectionsSlot } from '@/features/settings';

import { OnboardingRestartSection } from './ui/OnboardingRestartSection';

export const onboardingFeature = createFeature({
  name: 'application/onboarding',
});

onboardingFeature.inject(settingsApplicationSectionsSlot, {
  order: 2,
  render: () => <OnboardingRestartSection />,
});
