// @vitest-environment happy-dom

import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject, firstValueFrom, of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useActiveEnvironment } from '@/domains/application';
import { useDotNsTld } from '../dotns/hooks';

import { useDisplayedProduct } from './hooks';
import { type PersistedProduct } from './repository';
import { chainResolveResource, productsResource } from './resource';
import { type Product } from './types';

function product(baseName: string): Product {
  return { baseName, displayName: 'App', description: '', icon: { cid: '', format: 'png' }, executables: {} };
}

function persisted(baseName: string): PersistedProduct {
  return { ...product(baseName), pinned: false, createdAt: 1000, updatedAt: 1000 };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useDisplayedProduct', () => {
  // The chain entry goes stale after a minute; a screen that mounts the product again
  // re-reads it, and must keep naming the product it already knows meanwhile.
  it('keeps an uncommitted product while its stale chain entry is re-read', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    productsResource.instead(() => of([]));
    let reads = 0;
    chainResolveResource.instead(() => (reads++ === 0 ? product('a.dot') : new Promise<Product>(() => {})));
    const first = renderHook(() => useDisplayedProduct('a.dot'));
    await waitFor(() => expect(first.result.current.data?.baseName).toBe('a.dot'));
    first.unmount();

    vi.setSystemTime(Date.now() + 61_000);
    const { result } = renderHook(() => useDisplayedProduct('a.dot'));

    await waitFor(() => expect(reads).toBe(2));
    await waitFor(() => expect(result.current.data?.baseName).toBe('a.dot'));
    expect(result.current.pending).toBe(true);
  });

  it("never shows the previous identifier's product while a new one resolves", async () => {
    productsResource.instead(() => of([]));
    chainResolveResource.instead(({ identifier }) =>
      identifier === 'a.dot' ? product('a.dot') : new Promise<Product>(() => {}),
    );
    const seen: (string | undefined)[] = [];
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => {
        const state = useDisplayedProduct(id);
        seen.push(state.data?.baseName);

        return state;
      },
      { initialProps: { id: 'a.dot' } },
    );
    await waitFor(() => expect(result.current.data?.baseName).toBe('a.dot'));

    seen.length = 0;
    rerender({ id: 'b.dot' });

    await waitFor(() => expect(result.current.pending).toBe(true));
    expect(seen).not.toContain('a.dot');
  });

  // Committing drops the chain entry a render before the live DB row arrives. The gap
  // must not read as "no such product" — every screen showing it would tear down.
  it('keeps the product through its commit', async () => {
    const products = new Subject<PersistedProduct[]>();
    productsResource.instead(() => products);
    chainResolveResource.instead(() => product('a.dot'));
    const seen: { data: Product | null; pending: boolean }[] = [];
    const { result } = renderHook(() => {
      const state = useDisplayedProduct('a.dot');
      seen.push(state);

      return state;
    });
    act(() => products.next([]));
    await waitFor(() => expect(result.current.data?.baseName).toBe('a.dot'));

    seen.length = 0;
    act(() => chainResolveResource.invalidateAll());
    act(() => products.next([persisted('a.dot')]));

    expect(seen.map(state => state.data?.baseName)).not.toContain(undefined);
    expect(result.current.data?.baseName).toBe('a.dot');
  });

  it('shows the new product when a stale entry re-resolves to a different one', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    productsResource.instead(() => of([]));
    let reads = 0;
    chainResolveResource.instead(() => (reads++ === 0 ? product('a.dot') : { ...product('a.dot'), displayName: 'Renamed' }));
    const first = renderHook(() => useDisplayedProduct('a.dot'));
    await waitFor(() => expect(first.result.current.data?.displayName).toBe('App'));
    first.unmount();

    vi.setSystemTime(Date.now() + 61_000);
    const { result } = renderHook(() => useDisplayedProduct('a.dot'));

    await waitFor(() => expect(result.current.data?.displayName).toBe('Renamed'));
  });

  // Every chain resolve writes the one cache all identifiers share; a screen showing
  // `a.dot` must not re-render because `b.dot` resolved elsewhere.
  it('keeps the same product object while other identifiers resolve', async () => {
    productsResource.instead(() => of([]));
    chainResolveResource.instead(({ identifier }) => product(identifier));
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;

      return {
        product: useDisplayedProduct('a.dot'),
        environment: useActiveEnvironment().data,
        tld: useDotNsTld().data,
      };
    });
    await waitFor(() => expect(result.current.product.data?.baseName).toBe('a.dot'));
    const { environment, tld } = result.current;
    if (!environment) throw new Error('no active environment');
    const resolveOther = async (identifier: string) => {
      await act(() => firstValueFrom(chainResolveResource.read$({ identifier, environment, tld })));
    };
    const data = result.current.product.data;

    await resolveOther('b.dot');
    const baseline = renders;
    await resolveOther('c.dot');

    expect(renders).toBe(baseline);
    expect(result.current.product.data).toBe(data);
  });

  it('never sends a localhost id to chain resolution', async () => {
    productsResource.instead(() => of([]));
    const resolve = vi.fn(async () => product('localhost:5173'));
    chainResolveResource.instead(resolve);

    const { result } = renderHook(() => useDisplayedProduct('localhost:5173'));
    await waitFor(() => expect(result.current.pending).toBe(false));

    expect(resolve).not.toHaveBeenCalled();
    expect(result.current.data).toBeNull();
  });
});
