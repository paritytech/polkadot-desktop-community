import { useEffect, useState } from 'react';

import { type ProductWorkerInstance } from '@/domains/product';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

import { productWorkerRegistry } from './state/registry';

/**
 * Declare that this surface needs `productId`'s worker running, for as long as it is
 * mounted.
 *
 * The core counts references and reports the level back to the host's demand watcher,
 * which starts and stops the executable. Nothing here waits for or observes the
 * resulting instance — read it with `useProductWorkerInstance` if you need it.
 */
export function useWorkerDemand(productId: string): void {
  useEffect(() => {
    const claim = truapiRuntimeUseCase.claimWorker(productId);

    // The claim waits for the core, which rejects when it never boots. There is no worker to run in that state, so
    // reporting it and moving on is the whole remedy.
    claim.catch((error: unknown) => console.error('[product-workers] worker demand not registered', { productId, error }));

    // Through the promise, so a claim that arrives after the unmount is released too. Its failure is reported above.
    return () => void claim.then(held => held.release()).catch(() => undefined);
  }, [productId]);
}

export function useProductWorkerInstance(productId: string): ProductWorkerInstance | null {
  const [instance, setInstance] = useState<ProductWorkerInstance | null>(() => productWorkerRegistry.get(productId));

  useEffect(() => {
    setInstance(productWorkerRegistry.get(productId));
    const sub = productWorkerRegistry.instance$(productId).subscribe(setInstance);

    return () => sub.unsubscribe();
  }, [productId]);

  return instance;
}
