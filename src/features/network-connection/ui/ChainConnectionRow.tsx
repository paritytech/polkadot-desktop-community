import { Badge, List, SegmentedControl } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type Environment } from '@/domains/application';
import { type Chain, type ConnectionMode, connectionService, useChainConnectionMode } from '@/domains/network';
import { networkConnectionService } from '../service';

type Props = {
  chain: Chain;
  environment: Environment | null;
  onModeRequested: (chain: Chain, mode: ConnectionMode) => void;
};

export const ChainConnectionRow = ({ chain, environment, onModeRequested }: Props) => {
  const { t } = useTranslation();
  const mode = useChainConnectionMode(chain.genesisHash);

  const roles = networkConnectionService.rolesForChain(chain.genesisHash, environment);

  const handleChange = (raw: string) => {
    if (!connectionService.isConnectionMode(raw) || raw === mode.effective) return;

    onModeRequested(chain, raw);
  };

  const showNote = !mode.lightClientAvailable;

  return (
    <List.Item
      testId={TEST_IDS.networkConnectionChainRow}
      action={
        // `effective`, not `requested`: a network that cannot serve a light client
        // must show the option it is actually on, not the one it asked for.
        <SegmentedControl.Root label={chain.name} value={mode.effective} onChange={handleChange}>
          <SegmentedControl.Item value="light-client" disabled={!mode.lightClientAvailable}>
            {t('feature.networkConnection.mode.lightClient')}
          </SegmentedControl.Item>
          <SegmentedControl.Item value="rpc">{t('feature.networkConnection.mode.rpc')}</SegmentedControl.Item>
        </SegmentedControl.Root>
      }
    >
      <List.Label>{chain.name}</List.Label>
      {(roles.length > 0 || showNote) && (
        <List.Description>
          <span>
            <span className="inline-flex max-w-full items-center gap-1">
              {roles.map(role => (
                <Badge key={role}>{t(`feature.networkConnection.role.${role}`)}</Badge>
              ))}
              {/* A network the active stack lists no light spec for cannot serve a light client — say so rather than leaving an
                  option that silently resolves to the other one. */}
              {showNote && <span className="min-w-0 truncate">{t('feature.networkConnection.noLightClient')}</span>}
            </span>
          </span>
        </List.Description>
      )}
    </List.Item>
  );
};
