// @vitest-environment happy-dom

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { type PocketFacePreviewResult, pocketUseCase } from '@/domains/product';
// eslint-disable-next-line boundaries/dependencies -- the renderer worker doubles live beside the widget spec that owns them; no barrel exposes test doubles
import { OnScreenObserver } from '@/widgets/ProductRenderedBody/mocks/productWorker';
import { type RendererTreeNode } from '@/widgets/RendererTree';

import { PocketFacePreview } from './PocketFacePreview';

const FACE_URL = 'https://faces.example/loyalty.json';

const text = (content: string): RendererTreeNode => ({
  tag: 'Text',
  value: { modifiers: [], props: {}, children: [{ tag: 'String', value: { text: content } }] },
});

function renderPreview() {
  return render(
    <TranslationProvider locale="en">
      <PocketFacePreview />
    </TranslationProvider>,
  );
}

function draw(url: string) {
  act(() => {
    fireEvent.change(screen.getByLabelText('Face JSON URL'), { target: { value: url } });
  });
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Draw' }));
  });
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', OnScreenObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PocketFacePreview', () => {
  it('says what to do before the first draw', () => {
    renderPreview();

    expect(screen.getByText('Enter the URL of a face JSON file and press Draw.')).toBeTruthy();
  });

  it('draws the face from the URL', async () => {
    const previewFace = vi.spyOn(pocketUseCase, 'previewFace').mockResolvedValue({ status: 'parsed', face: text('Loyalty') });
    renderPreview();

    draw(FACE_URL);

    expect(await screen.findByText('Loyalty')).toBeTruthy();
    expect(previewFace).toHaveBeenCalledWith(FACE_URL);
  });

  it.each<[PocketFacePreviewResult, string]>([
    [{ status: 'fetch-failed' }, 'The face could not be fetched'],
    [{ status: 'too-large' }, 'The face is larger than 256 KiB'],
    [{ status: 'invalid-face' }, 'This file is not a valid face'],
  ])('says why there is no face: %o', async (result, copy) => {
    vi.spyOn(pocketUseCase, 'previewFace')
      .mockResolvedValueOnce({ status: 'parsed', face: text('Loyalty') })
      .mockResolvedValueOnce(result);
    renderPreview();

    draw(FACE_URL);
    await screen.findByText('Loyalty');
    // The async `act` settles the whole redraw before the assertions, so a face drawn back after the failure is seen.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Draw' }));
    });

    expect(screen.getByText(copy)).toBeTruthy();
    expect(screen.queryByText('Loyalty')).toBeNull();
    expect(screen.queryByText('Enter the URL of a face JSON file and press Draw.')).toBeNull();
  });

  it('fetches again on each Draw', async () => {
    const previewFace = vi.spyOn(pocketUseCase, 'previewFace').mockResolvedValue({ status: 'parsed', face: text('Loyalty') });
    renderPreview();

    draw(FACE_URL);
    await screen.findByText('Loyalty');
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Draw' }));
    });

    await waitFor(() => expect(previewFace).toHaveBeenCalledTimes(2));
  });
});
