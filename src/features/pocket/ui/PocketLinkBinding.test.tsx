// @vitest-environment happy-dom

import { type RendererNode } from '@parity/truapi';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmationProvider, toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import { type PocketCardOffer, type PocketLink, type Product, pocketUseCase } from '@/domains/product';
import { openPocketLinkSideEffect } from '../di';
import { pocketPopoverOpen } from '../state/pocketPopover';

import { PocketLinkBinding } from './PocketLinkBinding';

// happy-dom's IntersectionObserver never reports, so `RendererTree` would never see its
// element on screen and would never draw the face. This one reports every observed
// element as visible the moment it is observed.
class OnScreenObserver {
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

const product: Product = {
  baseName: 'game.dot',
  displayName: 'Game',
  description: '',
  icon: { cid: '', format: 'png' },
  executables: {},
};

const face = (content: string): RendererNode => ({
  tag: 'Text',
  value: { modifiers: [], props: {}, children: [{ tag: 'String', value: { text: content } }] },
});

const offerOf = (id: string, title: string): PocketCardOffer => ({
  product,
  definition: { id, title, preview: `pocket/${id}.json` },
  face: face(`${title} face`),
});

const loyalty = offerOf('loyalty', 'Loyalty');
const gift = offerOf('gift', 'Gift');

const addLink = (cardId: string): PocketLink => ({ action: 'add', productId: 'game.dot', cardId });

function renderBinding() {
  render(
    <TranslationProvider locale="en">
      <ConfirmationProvider>
        <PocketLinkBinding />
      </ConfirmationProvider>
    </TranslationProvider>,
  );
}

async function openLink(link: PocketLink) {
  await act(() => openPocketLinkSideEffect.apply(link));
}

function deferred() {
  let resolve: VoidFunction = () => {};
  const promise = new Promise<void>(done => {
    resolve = done;
  });

  return { promise, resolve };
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', OnScreenObserver);
  vi.spyOn(pocketUseCase, 'offerCard').mockResolvedValue({ status: 'offered', offer: loyalty });
  vi.spyOn(pocketUseCase, 'addCard').mockResolvedValue();
  vi.spyOn(toast, 'success');
  vi.spyOn(toast, 'error');
  vi.spyOn(toast, 'info');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PocketLinkBinding', () => {
  it('opens the dialog with the card title and the face for an offered card', async () => {
    renderBinding();
    await openLink(addLink('loyalty'));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Loyalty')).toBeInTheDocument();
    const drawn = await screen.findByText('Loyalty face');
    expect(screen.getByRole('dialog')).toContainElement(drawn);
    expect(pocketUseCase.offerCard).toHaveBeenCalledWith(addLink('loyalty'));
  });

  it('adds the card, shows the success toast and closes the dialog', async () => {
    renderBinding();
    await openLink(addLink('loyalty'));

    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(pocketUseCase.addCard).toHaveBeenCalledWith(loyalty);
    expect(toast.success).toHaveBeenCalledWith({ title: 'Card added to your Pocket' });
  });

  it('keeps the dialog open with the error toast when the write fails', async () => {
    vi.mocked(pocketUseCase.addCard).mockRejectedValue(new Error('dexie'));
    renderBinding();
    await openLink(addLink('loyalty'));

    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith({ title: 'The card could not be added. Try again.' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('closes the dialog on Cancel without adding the card', async () => {
    renderBinding();
    await openLink(addLink('loyalty'));

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(pocketUseCase.addCard).not.toHaveBeenCalled();
  });

  it('shows an info toast and no dialog for a card already in the collection', async () => {
    vi.mocked(pocketUseCase.offerCard).mockResolvedValue({ status: 'present' });
    renderBinding();
    await openLink(addLink('loyalty'));

    expect(toast.info).toHaveBeenCalledWith({ title: 'This card is already in your Pocket' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    [{ status: 'unknown-product' } as const, 'This Pocket link names a product that could not be found'],
    [{ status: 'no-cards', productName: 'Game' } as const, 'Game has no Pocket cards'],
    [{ status: 'unknown-card', productName: 'Game', cardId: 'gift' } as const, 'Game has no card named “gift”'],
    [{ status: 'preview-unavailable' } as const, "The card's preview could not be loaded. Try the link again."],
  ])('shows an error toast and no dialog for %o', async (outcome, title) => {
    vi.mocked(pocketUseCase.offerCard).mockResolvedValue(outcome);
    renderBinding();
    await openLink(addLink('gift'));

    expect(toast.error).toHaveBeenCalledWith({ title });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the unsupported toast without offering a card', async () => {
    renderBinding();
    await openLink({ action: 'unsupported' });

    expect(toast.error).toHaveBeenCalledWith({ title: "This Pocket link isn't supported" });
    expect(pocketUseCase.offerCard).not.toHaveBeenCalled();
  });

  it('shows the failed toast when the offer rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(pocketUseCase.offerCard).mockRejectedValue(new Error('collection read'));
    renderBinding();
    await openLink(addLink('loyalty'));

    expect(toast.error).toHaveBeenCalledWith({ title: 'This Pocket link could not be opened. Try again.' });
    expect(warn).toHaveBeenCalledWith('[pocket] could not open a Pocket link', expect.any(Error));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('replaces the open dialog with the second offered card', async () => {
    renderBinding();
    await openLink(addLink('loyalty'));
    expect(await screen.findByText('Loyalty')).toBeInTheDocument();

    vi.mocked(pocketUseCase.offerCard).mockResolvedValue({ status: 'offered', offer: gift });
    await openLink(addLink('gift'));

    expect(await screen.findByText('Gift')).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByText('Loyalty')).not.toBeInTheDocument();
  });

  it('keeps the second dialog open when the replaced dialog’s write finishes', async () => {
    const write = deferred();
    vi.mocked(pocketUseCase.addCard).mockReturnValue(write.promise);
    renderBinding();
    await openLink(addLink('loyalty'));
    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));

    vi.mocked(pocketUseCase.offerCard).mockResolvedValue({ status: 'offered', offer: gift });
    await openLink(addLink('gift'));
    expect(await screen.findByText('Gift')).toBeInTheDocument();

    await act(async () => {
      write.resolve();
      await write.promise;
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Gift')).toBeInTheDocument();
  });

  it('disables Cancel and ignores Escape while the write is pending, then closes when it finishes', async () => {
    const write = deferred();
    vi.mocked(pocketUseCase.addCard).mockReturnValueOnce(write.promise);
    renderBinding();
    await openLink(addLink('loyalty'));
    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));

    expect(await screen.findByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => {
      write.resolve();
      await write.promise;
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith({ title: 'Card added to your Pocket' });
  });

  it('logs the cause when the write fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('dexie');
    vi.mocked(pocketUseCase.addCard).mockRejectedValue(error);
    renderBinding();
    await openLink(addLink('loyalty'));
    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));

    await waitFor(() => expect(warn).toHaveBeenCalledWith('[pocket] add failed', { error }));
  });

  it('keeps the newer dialog when an older link resolves after it', async () => {
    const slowOffer = deferred();
    vi.mocked(pocketUseCase.offerCard).mockImplementation(async link => {
      if (link.cardId === 'loyalty') {
        await slowOffer.promise;
        return { status: 'offered', offer: loyalty };
      }
      return { status: 'offered', offer: gift };
    });
    renderBinding();
    const first = openPocketLinkSideEffect.apply(addLink('loyalty'));
    await openLink(addLink('gift'));
    expect(await screen.findByText('Gift')).toBeInTheDocument();

    await act(async () => {
      slowOffer.resolve();
      await first;
    });

    expect(screen.getByText('Gift')).toBeInTheDocument();
    expect(screen.queryByText('Loyalty')).not.toBeInTheDocument();
  });

  it('opens the Pocket popover for the collection link', async () => {
    renderBinding();
    await openLink({ action: 'collection' });

    expect(pocketPopoverOpen.get()).toBe(true);
    expect(pocketUseCase.offerCard).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('opens no dialog for an add link that resolves after a collection link', async () => {
    const slowOffer = deferred();
    vi.mocked(pocketUseCase.offerCard).mockImplementation(async () => {
      await slowOffer.promise;

      return { status: 'offered', offer: loyalty };
    });
    renderBinding();
    const first = openPocketLinkSideEffect.apply(addLink('loyalty'));
    await openLink({ action: 'collection' });

    await act(async () => {
      slowOffer.resolve();
      await first;
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
