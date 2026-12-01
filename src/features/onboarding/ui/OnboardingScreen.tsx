import { LoadingScreen } from '@/shared/components';
import { useIntroCompleted } from '@/domains/application';
import { useStartsWithIntro } from '../hooks/useStartsWithIntro';

import { OnboardingFlow } from './OnboardingFlow';

export const OnboardingScreen = () => {
  const startsWithIntro = useStartsWithIntro(useIntroCompleted());

  if (startsWithIntro == null) {
    return <LoadingScreen />;
  }

  return <OnboardingFlow startsWithIntro={startsWithIntro} />;
};
