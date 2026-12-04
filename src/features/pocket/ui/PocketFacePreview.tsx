import { type FormEvent, memo, useState } from 'react';

import { Button, Input, SettingsList, SettingsSection } from '@/shared/components';
import { LoaderCircleIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type PocketFacePreviewResult, usePreviewPocketFace } from '@/domains/product';

import { PocketCardFrame } from './PocketCardFrame';
import { PocketStaticFace } from './PocketStaticFace';

export const PocketFacePreview = memo(() => {
  const { t } = useTranslation();
  const preview = usePreviewPocketFace();
  const [url, setUrl] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    preview.run(url);
  };

  const reasonOf = (result: Exclude<PocketFacePreviewResult, { status: 'parsed' }>) => {
    switch (result.status) {
      case 'fetch-failed':
        return t('feature.pocket.facePreview.fetchFailed');
      case 'too-large':
        return t('feature.pocket.facePreview.tooLarge');
      case 'invalid-face':
        return t('feature.pocket.facePreview.invalidFace');
    }
  };

  const renderResult = () => {
    if (preview.pending) {
      return <LoaderCircleIcon className="size-4 animate-spin text-chrome-subtle" />;
    }

    if (!preview.data) {
      return <p className="text-sm text-chrome-muted">{t('feature.pocket.facePreview.empty')}</p>;
    }

    if (preview.data.status === 'parsed') {
      return (
        <PocketCardFrame>
          {/* The face names no product, so its archive images draw as empty space. */}
          <PocketStaticFace productId="" face={preview.data.face} />
        </PocketCardFrame>
      );
    }

    return <p className="text-sm text-chrome-muted">{reasonOf(preview.data)}</p>;
  };

  return (
    <SettingsList title={t('feature.pocket.facePreview.title')}>
      <SettingsSection>
        <div className="flex flex-col gap-4">
          <form className="flex gap-2" onSubmit={handleSubmit}>
            <Input
              type="url"
              aria-label={t('feature.pocket.facePreview.urlLabel')}
              value={url}
              onChange={event => setUrl(event.target.value)}
            />
            <Button type="submit" variant="primary" disabled={preview.pending || url === ''}>
              {t('feature.pocket.facePreview.draw')}
            </Button>
          </form>
          {renderResult()}
        </div>
      </SettingsSection>
    </SettingsList>
  );
});
