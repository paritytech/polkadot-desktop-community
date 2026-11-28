import { cloneElement, memo } from 'react';

import { Button, Dialog, SurfaceHeader } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { getPermissionMeta } from '@/widgets/Permission';

type Props = {
  permission: 'Camera' | 'Microphone';
  onOpenSettings: () => void | Promise<void>;
  onClose: VoidFunction;
};

export const PermissionDeniedDialog = memo(({ permission, onOpenSettings, onClose }: Props) => {
  const { t } = useTranslation();
  // getPermissionMeta returns `PermissionMetadata | undefined` (it is a `.find`), so guard it.
  const meta = getPermissionMeta(permission);
  const icon = meta ? cloneElement(meta.icon, { className: cnTw('size-5') }) : null;
  const keyBase = `feature.productRuntime.permissionDenied.${permission}`;

  const handleOpenSettings = async () => {
    await Promise.resolve(onOpenSettings());
    onClose();
  };

  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Content showCloseButton={false} onInteractOutside={event => event.preventDefault()}>
        <SurfaceHeader.Root>
          <SurfaceHeader.Icon>
            <span className="flex size-10 items-center justify-center rounded-xl bg-bg-illustration-light text-fg-primary">
              {icon}
            </span>
          </SurfaceHeader.Icon>
          <Dialog.Title>{t(`${keyBase}.title`)}</Dialog.Title>
          <Dialog.Description>{t(`${keyBase}.description`)}</Dialog.Description>
        </SurfaceHeader.Root>

        <div className="flex w-full gap-2">
          <Button type="button" horizontalSize="fill" onClick={onClose}>
            {t('common.action.cancel')}
          </Button>
          <Button type="button" variant="primary" horizontalSize="fill" onClick={() => void handleOpenSettings()}>
            {t('feature.productRuntime.permissionDenied.systemDeviceSettings')}
          </Button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
});

PermissionDeniedDialog.displayName = 'PermissionDeniedDialog';
