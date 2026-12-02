import { type FC, memo } from 'react';

import { List, SurfaceHeader } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { HEALTH_TONES } from '../constants';
import { useChainHealth } from '../hooks/useChainHealth';
import { type ChainWithHealth } from '../types';

import { ChainRow } from './ChainRow';
import { OtherChains } from './OtherChains';
import { StatusDot } from './StatusDot';

export const NetworkPanel: FC = memo(() => {
  const { t } = useTranslation();
  const { networkHealth, chains } = useChainHealth('tick');

  const knownChains = chains.filter(({ chain }) => chain.role !== null);
  const otherChains = chains.filter(({ chain }) => chain.role === null);

  const renderRow = ({ chain, health }: ChainWithHealth) => <ChainRow key={chain.genesisHash} chain={chain} health={health} />;

  return (
    <section data-testid={TEST_IDS.networkPanel} className="flex w-80 flex-col gap-2 p-3">
      <div className="px-1">
        <SurfaceHeader.Root>
          <SurfaceHeader.Title>{t('feature.networkStatus.title')}</SurfaceHeader.Title>
          <SurfaceHeader.Trailing>
            <StatusDot tone={HEALTH_TONES[networkHealth]} label={t(`feature.networkStatus.health.${networkHealth}`)} />
          </SurfaceHeader.Trailing>
        </SurfaceHeader.Root>
      </div>
      {knownChains.length > 0 && <List.Root testId={TEST_IDS.networkChainList}>{knownChains.map(renderRow)}</List.Root>}
      {otherChains.length > 0 && (
        <OtherChains count={otherChains.length}>
          <List.Root testId={TEST_IDS.networkOtherChainList}>{otherChains.map(renderRow)}</List.Root>
        </OtherChains>
      )}
    </section>
  );
});
