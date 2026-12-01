import { SectionLabel } from '@/shared/components';
import { useTranslation } from '@/shared/translation';

import { ColorModeControl } from './ColorModeControl';
import { ThemePicker } from './ThemePicker';

export const ThemeControls = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SectionLabel>{t('feature.themeToggle.colorMode')}</SectionLabel>
        <ColorModeControl />
      </div>

      <div className="flex flex-col gap-2">
        <SectionLabel>{t('feature.themeToggle.appearance')}</SectionLabel>
        <ThemePicker />
      </div>
    </div>
  );
};
