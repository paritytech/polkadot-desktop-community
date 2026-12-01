import { SegmentedControl } from '@/shared/components';
import { isProductionBuild, reloadApp } from '@/shared/env';
import { useRxState } from '@/shared/rxstate';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type EnvironmentId, environmentService } from '@/domains/application';
import { networkSettings } from '@/aggregates/network-settings';
import { type PairingCardState } from '../types';

import { PairingCard } from './PairingCard';

type Props = {
  card: PairingCardState;
  networkLocked: boolean;
  onRetry: VoidFunction;
};

export const PairingPane = ({ card, networkLocked, onRetry }: Props) => {
  const { t } = useTranslation();
  const [settings] = useRxState(networkSettings.settings$);

  const environments = environmentService.list();

  const handleEnvironmentChange = (value: EnvironmentId) => {
    if (value === settings.environmentId) return;

    networkSettings.setValue('environmentId', value);
    reloadApp();
  };

  return (
    <div className="flex flex-col items-center gap-2" style={{ appRegion: 'no-drag' }}>
      {!isProductionBuild() && environments.length > 1 && (
        <div className="flex justify-center">
          <SegmentedControl.Root
            label={t('feature.onboarding.networkLabel')}
            value={settings.environmentId}
            onChange={handleEnvironmentChange}
          >
            {environments.map(env => (
              <SegmentedControl.Item
                key={env.id}
                value={env.id}
                testId={`${TEST_IDS.networkButton}-${env.id}`}
                disabled={networkLocked}
              >
                {env.name}
              </SegmentedControl.Item>
            ))}
          </SegmentedControl.Root>
        </div>
      )}
      <PairingCard card={card} onRetry={onRetry} />
    </div>
  );
};
