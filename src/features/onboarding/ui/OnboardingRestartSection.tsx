import { useNavigate } from '@tanstack/react-router';

import { Box, Button, SettingsSection } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { useResetIntro } from '@/domains/application';

export const OnboardingRestartSection = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { run, pending } = useResetIntro();

  const restart = () => {
    run().subscribe({
      complete: () => navigate({ to: '/onboarding' }),
      error: error => console.error('[onboarding] could not restart the intro', error),
    });
  };

  return (
    <SettingsSection title={t('feature.onboarding.restart.title')}>
      <Box gap={3}>
        <span className="text-xs text-chrome-muted">{t('feature.onboarding.restart.hint')}</span>
        <Button size="sm" disabled={pending} onClick={restart}>
          {t('feature.onboarding.restart.action')}
        </Button>
      </Box>
    </SettingsSection>
  );
};
