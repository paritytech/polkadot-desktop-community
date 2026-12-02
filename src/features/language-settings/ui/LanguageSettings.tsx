import { List, SettingsList } from '@/shared/components';
import { SUPPORTED_LOCALES, saveLocale, useLocalePreference, useTranslation } from '@/shared/translation';

export const LanguageSettings = () => {
  const { t } = useTranslation();
  const locale = useLocalePreference();

  const handleChange = (value: string) => {
    const selected = SUPPORTED_LOCALES.find(item => item.id === value);
    if (!selected) return;

    saveLocale(selected.id);
  };

  return (
    <SettingsList title={t('feature.languageSettings.title')}>
      <List.RadioGroup label={t('feature.languageSettings.title')} value={locale} onValueChange={handleChange}>
        {SUPPORTED_LOCALES.map(({ id, nativeName }) => (
          <List.RadioItem key={id} value={id}>
            <List.Label>{t(`feature.languageSettings.locale.${id}`)}</List.Label>
            <List.Description>{nativeName}</List.Description>
          </List.RadioItem>
        ))}
      </List.RadioGroup>
    </SettingsList>
  );
};
