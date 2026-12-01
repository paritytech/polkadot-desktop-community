import { SettingsList } from '@/shared/components';
import { useTranslation } from '@/shared/translation';

import { ThemeControls } from './ThemeControls';
import { ThemePreview } from './ThemePreview';

export const ThemeSettings = () => {
  const { t } = useTranslation();

  return (
    <SettingsList title={t('feature.themeToggle.title')}>
      <div className="flex flex-col gap-6">
        <ThemePreview />
        <ThemeControls />
      </div>
    </SettingsList>
  );
};
