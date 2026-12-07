import { useState } from 'react';
import { useIntl } from 'react-intl';
import { useObservable } from 'react-rx';

import { IconButton } from '@/shared/components';
import { isElectron } from '@/shared/env';
import { PhoneIcon, VideoIcon } from '@/shared/icons';
import { useRxState } from '@/shared/rxstate';
import { TEST_IDS } from '@/shared/test-ids';
import { type CallPurpose, type ChatSession } from '@/domains/chat';
import { turnServerUseCase } from '@/aggregates/truapi-runtime';
import { callActivityState } from '../state/callActivity';

type Props = { session: ChatSession };

export const CallButtons = ({ session }: Props) => {
  const intl = useIntl();
  const peerName = useObservable(session.name, '');
  const capabilities = useObservable(session.capabilities, []);
  const [activity] = useRxState(callActivityState);
  // Only one call at a time — disabled in every chat, not just this peer's.
  const inCall = activity.status === 'active';

  const [starting, setStarting] = useState(false);
  const disabled = inCall || starting;

  const handleCall = async (purpose: CallPurpose) => {
    if (!isElectron()) return;
    // The disabled buttons cover pointer input; this covers programmatic calls.
    if (disabled) return;
    setStarting(true);
    try {
      const offerId = crypto.randomUUID();
      const turnServer = await turnServerUseCase.readTurnServer();
      console.info(
        '[CALL] outgoing %s call → %s (offerId=%s, sessionId=%s) turn=%s',
        purpose,
        peerName,
        offerId,
        session.sessionId,
        turnServer ? 'backend' : 'none',
      );
      await window.App.openCallWindow(
        { direction: 'outgoing', purpose, offerId, peerName, peerSessionId: session.sessionId },
        { turnServer: turnServer ?? undefined },
      );
    } finally {
      setStarting(false);
    }
  };

  if (!isElectron()) return null;

  return (
    <>
      {capabilities.includes('audioCall') && (
        <IconButton
          disabled={disabled}
          data-testid={TEST_IDS.callAudioButton}
          label={intl.formatMessage({ id: 'feature.call.audioCall' })}
          onClick={() => void handleCall('audio')}
        >
          <PhoneIcon className="size-5" strokeWidth={1.75} />
        </IconButton>
      )}
      {capabilities.includes('videoCall') && (
        <IconButton
          disabled={disabled}
          data-testid={TEST_IDS.callVideoButton}
          label={intl.formatMessage({ id: 'feature.call.videoCall' })}
          onClick={() => void handleCall('video')}
        >
          <VideoIcon className="size-5" strokeWidth={1.75} />
        </IconButton>
      )}
    </>
  );
};
