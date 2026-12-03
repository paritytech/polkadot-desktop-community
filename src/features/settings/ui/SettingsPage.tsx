import { Outlet } from '@tanstack/react-router';
import { memo } from 'react';

import { Sidebar, SurfaceHeader, widgetSpanWidthCss } from '@/shared/components';
import { Slot } from '@/shared/di';
import { isProductionBuild } from '@/shared/env';
import { CogIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { useSettingsHistoryTracker } from '../hooks/useSettingsHistoryTracker';
import { settingsDevelopmentNavSlot, settingsPreferencesNavSlot, settingsPrivacyNavSlot } from '../slots';

// The side menu is one board column wide and stops at 240 px so a narrow window keeps it legible.
const sideMenuStyle = { width: widgetSpanWidthCss(1) };

export const SettingsPage = memo(() => {
  const { t } = useTranslation();
  useSettingsHistoryTracker();

  return (
    <div className="flex size-full h-full gap-2 p-2">
      <aside
        style={sideMenuStyle}
        className="chrome-rim flex min-w-60 shrink-0 flex-col overflow-hidden rounded-surface bg-chrome-surface"
      >
        <div className="flex min-h-0 flex-1 scroll-below-header-12 flex-col overflow-y-auto">
          <SurfaceHeader.Root inset="bar" sticky>
            <SurfaceHeader.Icon>
              <CogIcon />
            </SurfaceHeader.Icon>
            <SurfaceHeader.Title>{t('feature.settings.title')}</SurfaceHeader.Title>
          </SurfaceHeader.Root>
          <div className="p-2">
            <Sidebar.Group title={t('feature.settings.group.preferences')}>
              <Slot id={settingsPreferencesNavSlot} />
            </Sidebar.Group>
            <Sidebar.Group title={t('feature.settings.group.privacy')}>
              <Slot id={settingsPrivacyNavSlot} />
            </Sidebar.Group>
            {!isProductionBuild() && (
              <Sidebar.Group title={t('feature.settings.group.development')}>
                <Slot id={settingsDevelopmentNavSlot} />
              </Sidebar.Group>
            )}
          </div>
        </div>
      </aside>
      <div className="chrome-rim flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-surface bg-chrome-surface">
        <Outlet />
      </div>
    </div>
  );
});

SettingsPage.displayName = 'SettingsPage';
