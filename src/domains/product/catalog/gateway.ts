import { type DotnsBrowser, createDotnsBrowser } from '@/shared/dotns-browse';
import { type Environment } from '@/domains/application';
import { chainRegistry } from '@/domains/network';

/**
 * Opens a dotNS browser on the environment's dotNS chain, over a connection of its own from the chain pool. The
 * caller owns it and destroys it, which hands the connection back.
 */
function openBrowser(environment: Environment, tld: string): DotnsBrowser {
  return createDotnsBrowser({
    provider: chainRegistry.getProvider(environment.dotnsChain),
    registry: environment.dotnsRegistryContract,
    // The network TLD carries its leading dot; the browser takes the bare label.
    tld: tld.replace(/^\./, ''),
  });
}

export const catalogGateway = {
  openBrowser,
};
