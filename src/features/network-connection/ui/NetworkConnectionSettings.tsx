import { memo, useMemo } from 'react';

import { EmptyState, List, SettingsList } from '@/shared/components';
import { GlobeIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { useActiveEnvironment } from '@/domains/application';
import {
  type Chain,
  type ConnectionMode,
  connectionService,
  useAllChainsMap,
  useConnectionSettings,
  useSetChainConnectionMode,
  useSetConnectionPreference,
} from '@/domains/network';

import { ChainConnectionRow } from './ChainConnectionRow';

export const NetworkConnectionSettings = memo(() => {
  const { t } = useTranslation();
  const { data: settings } = useConnectionSettings();
  const setPreference = useSetConnectionPreference();
  const setChainMode = useSetChainConnectionMode();
  const { data: chains, pending: chainsPending } = useAllChainsMap();
  const { data: environment } = useActiveEnvironment();

  const chainList = useMemo(() => Object.values(chains).sort((a, b) => a.name.localeCompare(b.name)), [chains]);

  // Both writes apply straight away: the open connections are moved onto the new
  // transport in place, so there is nothing to confirm and nothing to restart.
  const handlePreferenceChange = (raw: string) => {
    if (!connectionService.isConnectionPreference(raw) || raw === settings.preference) return;

    setPreference.run({ preference: raw });
  };

  const handleChainModeRequested = (chain: Chain, mode: ConnectionMode) => {
    setChainMode.run({ chainId: chain.genesisHash, mode });
  };

  return (
    <SettingsList title={t('feature.networkConnection.title')}>
      <div className="flex flex-col gap-2">
        <List.RadioGroup
          label={t('feature.networkConnection.title')}
          value={settings.preference}
          onValueChange={handlePreferenceChange}
        >
          <List.RadioItem value="light-client">
            <List.Label>{t('feature.networkConnection.mode.lightClient')}</List.Label>
            <List.Description>{t('feature.networkConnection.mode.lightClientHint')}</List.Description>
          </List.RadioItem>
          <List.RadioItem value="rpc">
            <List.Label>{t('feature.networkConnection.mode.rpc')}</List.Label>
            <List.Description>{t('feature.networkConnection.mode.rpcHint')}</List.Description>
          </List.RadioItem>
          <List.RadioItem value="advanced">
            <List.Label>{t('feature.networkConnection.advanced.title')}</List.Label>
            <List.Description>{t('feature.networkConnection.advanced.description')}</List.Description>
          </List.RadioItem>
        </List.RadioGroup>

        {settings.preference === 'advanced' && (
          <List.Root>
            {chainList.map(chain => (
              <ChainConnectionRow
                key={chain.genesisHash}
                chain={chain}
                environment={environment}
                onModeRequested={handleChainModeRequested}
              />
            ))}
            {chainList.length === 0 && (
              <EmptyState
                icon={<GlobeIcon />}
                title={chainsPending ? t('feature.networkConnection.chainsLoading') : t('feature.networkConnection.chainsEmpty')}
              />
            )}
          </List.Root>
        )}
      </div>
    </SettingsList>
  );
});

NetworkConnectionSettings.displayName = 'NetworkConnectionSettings';
