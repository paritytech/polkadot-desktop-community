import { createFileRoute, redirect } from '@tanstack/react-router';
import { firstValueFrom } from 'rxjs';

import { introCompletedResource } from '@/domains/application';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
import { OnboardingScreen } from '@/features/onboarding';

export const Route = createFileRoute('/_app/onboarding')({
  component: () => <OnboardingScreen />,
  // Block the onboarding mount until the core has reported auth at least once.
  // Without this an already-paired user briefly hits /onboarding on cold start
  // and the screen kicks off a spurious pairing.
  // A signed-in user normally has the intro completed. With the flag cleared (by the development
  // settings restart, or on an install that signed in before the flag existed) they stay to see the intro.
  loader: async () => {
    const auth = await truapiRuntimeUseCase.whenAuthResolved();
    if (auth.tag === 'Connected' && (await firstValueFrom(introCompletedResource.read$()))) {
      redirect({ to: '/dashboard', throw: true });
    }
  },
});
