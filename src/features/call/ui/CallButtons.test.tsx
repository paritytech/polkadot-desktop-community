// @vitest-environment happy-dom

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type ChatCapability, type ChatSession } from '@/domains/chat';
import { turnServerUseCase } from '@/aggregates/truapi-runtime';
import { setCallActive, setCallIdle } from '../state/callActivity';

import { CallButtons } from './CallButtons';

const openCallWindow = vi.fn().mockResolvedValue(undefined);

const TURN_SERVER = { urls: ['turn:turn.example:3478'], username: 'u', credential: 'p' };

const sessionWith = (capabilities: ChatCapability[]) =>
  ({ sessionId: 's1', name: of('mysticRiver.88'), capabilities: of(capabilities) }) as unknown as ChatSession;

const renderButtons = (capabilities: ChatCapability[] = ['audioCall', 'videoCall']) =>
  render(
    <TranslationProvider>
      <CallButtons session={sessionWith(capabilities)} />
    </TranslationProvider>,
  );

const audioButton = () => screen.getByTestId(TEST_IDS.callAudioButton);
const videoButton = () => screen.getByTestId(TEST_IDS.callVideoButton);

describe('CallButtons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // isElectron() only checks `typeof window.App === 'object'`, so a stub is enough.
    window.App = { openCallWindow } as unknown as typeof window.App;
    vi.spyOn(turnServerUseCase, 'readTurnServer').mockResolvedValue(TURN_SERVER);
  });

  afterEach(() => {
    // Reset runs while the component is still mounted (unmount is a later afterEach),
    // so the resulting re-render must be wrapped in act.
    act(() => {
      setCallIdle();
    });
    vi.restoreAllMocks();
  });

  it('enables both buttons when no call is active', () => {
    setCallIdle();
    renderButtons();
    expect(audioButton()).toBeEnabled();
    expect(videoButton()).toBeEnabled();
  });

  it('opens a call window when clicked with no call active', async () => {
    setCallIdle();
    renderButtons();
    await userEvent.click(audioButton());
    await waitFor(() => expect(openCallWindow).toHaveBeenCalledTimes(1));
    expect(openCallWindow.mock.calls[0]?.[0]).toMatchObject({ direction: 'outgoing', purpose: 'audio' });
    expect(openCallWindow.mock.calls[0]?.[1]).toStrictEqual({ turnServer: TURN_SERVER });
  });

  it('opens the call on STUN only when no TURN server is available', async () => {
    vi.spyOn(turnServerUseCase, 'readTurnServer').mockResolvedValue(null);
    setCallIdle();
    renderButtons();
    await userEvent.click(audioButton());
    await waitFor(() => expect(openCallWindow).toHaveBeenCalledTimes(1));
    expect(openCallWindow.mock.calls[0]?.[1]).toStrictEqual({ turnServer: undefined });
  });

  it('disables both buttons while a call is active', () => {
    setCallActive('mysticRiver.88', 's1');
    renderButtons();
    expect(audioButton()).toBeDisabled();
    expect(videoButton()).toBeDisabled();
  });

  // The bar is scoped to the call peer's chat, but the buttons are not.
  it('disables the buttons in a chat other than the active call peer', () => {
    setCallActive('mysticRiver.88', 'other-session');
    renderButtons();
    expect(audioButton()).toBeDisabled();
    expect(videoButton()).toBeDisabled();
  });

  it('clicking a disabled call button during a call opens nothing and fetches no credentials', async () => {
    setCallActive('mysticRiver.88', 's1');
    renderButtons();
    await userEvent.click(videoButton());
    expect(openCallWindow).not.toHaveBeenCalled();
    expect(turnServerUseCase.readTurnServer).not.toHaveBeenCalled();
  });

  it('disables the buttons while the call is starting', async () => {
    let resolveTurn: (server: typeof TURN_SERVER) => void = () => {};
    vi.spyOn(turnServerUseCase, 'readTurnServer').mockReturnValue(new Promise(resolve => (resolveTurn = resolve)));
    setCallIdle();
    renderButtons();
    await userEvent.click(audioButton());
    expect(audioButton()).toBeDisabled();
    expect(videoButton()).toBeDisabled();

    await act(async () => resolveTurn(TURN_SERVER));
    await waitFor(() => expect(openCallWindow).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(audioButton()).toBeEnabled());
    expect(videoButton()).toBeEnabled();
  });

  it('shows no call button in a session without call capabilities', () => {
    setCallIdle();
    renderButtons([]);
    expect(screen.queryByTestId(TEST_IDS.callAudioButton)).not.toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.callVideoButton)).not.toBeInTheDocument();
  });

  it('shows only the audio button when the session lists only audio calls', () => {
    setCallIdle();
    renderButtons(['audioCall']);
    expect(audioButton()).toBeEnabled();
    expect(screen.queryByTestId(TEST_IDS.callVideoButton)).not.toBeInTheDocument();
  });
});
