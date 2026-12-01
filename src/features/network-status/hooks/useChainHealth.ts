import { useEffect, useState } from 'react';

import { type NetworkHealth, networkHealthService } from '@/domains/network';
import { useNetworkHealth, useNetworkStatus } from '@/aggregates/network-monitor';
import { TICK_MS } from '../constants';
import { networkStatusService } from '../service';
import { type ChainWithHealth } from '../types';

// `tick` ages every reading for the panel; `nextStall` wakes only when a mark can change.
type ChainHealthClock = 'tick' | 'nextStall';

export function useChainHealth(clock: ChainHealthClock): { networkHealth: NetworkHealth; chains: ChainWithHealth[] } {
  const status = useNetworkStatus();
  const health = useNetworkHealth();
  const [now, setNow] = useState(Date.now);

  // Only a reachable chain in use ages between reads, so either clock runs only while one shows: `tick` on every
  // interval, `nextStall` once, when the first of them can turn stalled.
  const watched = status.chains.filter(chain => networkStatusService.isWatched(chain));
  const ticking = clock === 'tick' && watched.length > 0;
  const stallAt = clock === 'nextStall' ? networkHealthService.getNextStallAt(watched, status.readAt, now) : null;

  useEffect(() => {
    if (!ticking) {
      return;
    }
    const ticker = setInterval(() => setNow(Date.now()), TICK_MS);

    return () => clearInterval(ticker);
  }, [ticking]);

  // `now` re-arms the timeout after an early wake, which leaves `stallAt` unchanged.
  useEffect(() => {
    if (stallAt === null) {
      return;
    }
    const wake = setTimeout(() => setNow(Date.now()), stallAt + 1 - Date.now());

    return () => clearTimeout(wake);
  }, [stallAt, now]);

  const chains = status.chains.map(chain => ({
    chain,
    health: networkHealthService.describeChainHealth(
      chain,
      networkHealthService.readChainHealthFacts(chain, { network: status, health, now }),
    ),
  }));

  return { networkHealth: health, chains };
}
