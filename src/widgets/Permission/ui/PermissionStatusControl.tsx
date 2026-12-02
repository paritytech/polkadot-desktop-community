import { SegmentedControl } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { type PermissionStatus } from '@/domains/product';

const STATUS_ACTION_KEYS: Record<PermissionStatus, string> = {
  ask: 'feature.permissionSettings.statusAction.ask',
  granted: 'feature.permissionSettings.statusAction.granted',
  denied: 'feature.permissionSettings.statusAction.denied',
};

const STATUSES: PermissionStatus[] = ['ask', 'granted', 'denied'];

type Props = {
  label: string;
  value: PermissionStatus;
  onChange: (value: PermissionStatus) => void;
};

export const PermissionStatusControl = ({ label, value, onChange }: Props) => {
  const { t } = useTranslation();

  const handleChange = (picked: string) => {
    const status = STATUSES.find(candidate => candidate === picked);
    if (status) onChange(status);
  };

  return (
    <SegmentedControl.Root label={label} value={value} onChange={handleChange}>
      {STATUSES.map(status => (
        <SegmentedControl.Item key={status} value={status}>
          {t(STATUS_ACTION_KEYS[status])}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
};
