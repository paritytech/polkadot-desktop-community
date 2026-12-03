import { type HostRendererActionSubscribeItem, type ProductRendererRenderRequest } from '@parity/truapi';
import { type RenderSink } from '@parity/truapi-host';
import { type Mock, vi } from 'vitest';

import { type ProductWorkerInstance } from '@/domains/product';
import { productWorkerRegistry } from '@/aggregates/product-workers';

// happy-dom's IntersectionObserver never reports, so `RendererTree` would never see its
// element on screen and no subscription would open. This one reports every observed
// element as visible the moment it is observed.
export class OnScreenObserver {
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }

  unobserve() {}

  disconnect() {}
}

type RenderRequest = { request: ProductRendererRenderRequest; sink: RenderSink; dispose: Mock<VoidFunction> };

export function createProvider() {
  const requests: RenderRequest[] = [];
  const provider = {
    render: vi.fn((request: ProductRendererRenderRequest, sink: RenderSink) => {
      const dispose = vi.fn<VoidFunction>();
      requests.push({ request, sink, dispose });

      return dispose;
    }),
    publishRendererAction: vi.fn<(item: HostRendererActionSubscribeItem) => Promise<void>>().mockResolvedValue(undefined),
  };

  const latest = (): RenderRequest => {
    const last = requests.at(-1);
    if (!last) throw new Error('render was never called');

    return last;
  };

  return { provider, requests, latest };
}

export function registerInstance(productId: string, provider: Partial<ProductWorkerInstance['coreProvider']>): void {
  productWorkerRegistry.register({
    productId,
    contenthash: 'cid-1',
    sandbox: {} as ProductWorkerInstance['sandbox'],
    coreProvider: provider as ProductWorkerInstance['coreProvider'],
    disposed: false,
    dispose: vi.fn(),
  });
}
