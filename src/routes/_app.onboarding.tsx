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
  // A signed-in user always has the intro completed, unless they restarted the intro from the
  // development settings: only then may they stay here to replay it.
  loader: async () => {
    const auth = await truapiRuntimeUseCase.whenAuthResolved();
    if (auth.tag === 'Connected' && (await firstValueFrom(introCompletedResource.read$()))) {
      redirect({ to: '/dashboard', throw: true });
    }
  },
});
