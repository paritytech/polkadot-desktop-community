import { List, SettingsList, SettingsSection, Switch } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { useHideRequestsByDefault, useSetHideRequestsByDefault } from '@/domains/chat';

export const ChatSettingsPage = () => {
  const { t } = useTranslation();
  const { data: hideByDefault } = useHideRequestsByDefault();
  const { run: setHideByDefault } = useSetHideRequestsByDefault();

  return (
    <SettingsList title={t('feature.chat.settings.title')} description={t('feature.chat.settings.subtitle')}>
      <SettingsSection title={t('feature.chat.settings.messageRequestsSection')} layout="list">
        <List.Root>
          <List.Item
            title={t('feature.chat.settings.hideByDefaultHint')}
            action={
              <Switch
                checked={hideByDefault}
                label={t('feature.chat.settings.hideByDefault')}
                onCheckedChange={value => setHideByDefault({ value })}
              />
            }
          >
            <List.Label>{t('feature.chat.settings.hideByDefault')}</List.Label>
            <List.Description>{t('feature.chat.settings.hideByDefaultHint')}</List.Description>
          </List.Item>
        </List.Root>
      </SettingsSection>
    </SettingsList>
  );
};
