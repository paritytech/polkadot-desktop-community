import { memo } from 'react';

import { SettingsList } from '@/shared/components';
import { Slot } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { settingsApplicationSectionsSlot } from '../slots';

export const ApplicationSettings = memo(() => {
  const { t } = useTranslation();

  return (
    <SettingsList title={t('feature.settings.application.title')}>
      <div className="flex flex-col gap-6">
        <Slot id={settingsApplicationSectionsSlot} />
      </div>
    </SettingsList>
  );
});

ApplicationSettings.displayName = 'ApplicationSettings';
