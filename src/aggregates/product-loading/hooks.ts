import { useEffect, useState } from 'react';

import { useSideEffect } from '@/shared/di';
import { useRxState } from '@/shared/rxstate';

import { onProductRefreshRequestedSideEffect } from './refresh';
import { productLoading } from './state/loading';

/** Whether the product is loading right now. */
export function useIsProductLoading(productId: Nullable<string>): boolean {
  const [isLoading] = useRxState(productLoading.identifiers$, identifiers => productId != null && identifiers.has(productId));

  return isLoading;
}

// True from the moment a refresh is requested for `productId` until that
// product finishes (re)loading. Combines the refresh side effect with the
// shared loading state — drives the spinning refresh icon.
export function useProductRefreshing(productId: string) {
  const isLoading = useIsProductLoading(productId);
  const [refreshRequested, setRefreshRequested] = useState(false);
  const isRefreshing = refreshRequested && isLoading;

  useSideEffect(onProductRefreshRequestedSideEffect, ({ identifier }) => {
    if (identifier === productId) setRefreshRequested(true);
  });

  useEffect(() => {
    if (!isLoading) setRefreshRequested(false);
  }, [isLoading]);

  return { isRefreshing };
}
