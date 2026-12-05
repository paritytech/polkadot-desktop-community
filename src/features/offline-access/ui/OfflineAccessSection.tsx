import { type FC, type SVGProps } from 'react';

import { Button, List, SettingsSection } from '@/shared/components';
import { Grid2x2Icon, ImportIcon, MessageCircleIcon, ScanIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ExecutableKind, type SemVer, manifestService, useDisplayedProduct, useIsPinned } from '@/domains/product';
import { useAvailableUpdates } from '../hooks/useNewerVersionAvailable';
import { openOfflineAccessDialog } from '../state/dialogState';

type Props = {
  productId: string;
};

function showVersion(version: SemVer) {
  return version.some(part => part !== 0);
}

// Per-modality glyph for the update rows — mirrors the Figma design (app = scan
// viewfinder, widget = grid, background services = chat bubble).
const MODALITY_ICON: Record<ExecutableKind, FC<SVGProps<SVGSVGElement>>> = {
  app: ScanIcon,
  widget: Grid2x2Icon,
  worker: MessageCircleIcon,
};

type UpdateRowProps = {
  productId: string;
  kind: ExecutableKind;
  fromVersion: SemVer;
  toVersion: SemVer;
};

const UpdateRow = ({ productId, kind, fromVersion, toVersion }: UpdateRowProps) => {
  const { t } = useTranslation();

  // Confirm before any re-download: the button opens the update dialog rather
  // than re-pinning inline (an accidental click stays cancelable).
  const handleUpdate = () => openOfflineAccessDialog({ kind: 'updateExecutable', productId, executableKind: kind });

  const Icon = MODALITY_ICON[kind];

  return (
    <List.Item
      action={
        <Button data-testid={TEST_IDS.offlineAccessUpdateButton} variant="primary" size="sm" onClick={handleUpdate}>
          {t('feature.offlineAccess.section.update')}
        </Button>
      }
    >
      <List.Icon>
        <Icon />
      </List.Icon>
      <List.Label>
        <span className="flex items-center gap-2">
          <span className="size-1.5 shrink-0 rounded-full bg-chrome-info" aria-hidden />
          <span className="min-w-0 truncate">
            {t('feature.offlineAccess.section.updateTitle', {
              modality: t(`feature.offlineAccess.section.modality.${kind}`),
            })}
          </span>
        </span>
      </List.Label>
      {showVersion(fromVersion) && showVersion(toVersion) ? (
        <List.Description>
          {t('feature.offlineAccess.section.updateReady', {
            fromVersion: manifestService.formatVersion(fromVersion),
            toVersion: manifestService.formatVersion(toVersion),
          })}
        </List.Description>
      ) : null}
    </List.Item>
  );
};

export const OfflineAccessSection = ({ productId }: Props) => {
  const { t } = useTranslation();
  const { data: product } = useDisplayedProduct(productId);
  const pinned = useIsPinned(productId);
  const updates = useAvailableUpdates(productId);

  if (!product) return null;

  return (
    <SettingsSection layout="list" title={t('feature.offlineAccess.section.title')}>
      <List.Root>
        <List.Item
          action={
            <Button onClick={() => openOfflineAccessDialog({ kind: pinned ? 'remove' : 'enable', productId })}>
              {pinned ? t('feature.offlineAccess.section.remove') : t('feature.offlineAccess.section.enable')}
            </Button>
          }
        >
          <List.Icon>
            <ImportIcon />
          </List.Icon>
          <List.Label>{t('feature.offlineAccess.section.title')}</List.Label>
          <List.Description>{t('feature.offlineAccess.section.description')}</List.Description>
        </List.Item>
        {updates.map(({ kind, fromVersion, toVersion }) => (
          <UpdateRow key={kind} productId={productId} kind={kind} fromVersion={fromVersion} toVersion={toVersion} />
        ))}
      </List.Root>
    </SettingsSection>
  );
};
