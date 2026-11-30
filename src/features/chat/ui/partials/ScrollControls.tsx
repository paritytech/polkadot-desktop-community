import { type PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { IconButton, useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility } from '@/shared/components';
import { ChevronDownIcon, HeartIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ChatMessage, type ReactionAggregate } from '@/domains/chat';
import { chatService } from '../../service';

type UseScrollControlsParams = {
  messages: ChatMessage[];
  reactions: Map<string, ReactionAggregate[]>;
};

// Must be called inside `MessageScroller.Provider`: it reads the scroller's edge, visibility and scroll commands.
const useScrollControls = ({ messages, reactions }: UseScrollControlsParams) => {
  const { scrollToEnd, scrollToMessage } = useMessageScroller();
  const { end } = useMessageScrollerScrollable();
  const { visibleMessageIds } = useMessageScrollerVisibility();

  const [unreadCount, setUnreadCount] = useState(0);
  // messageId -> set of unread reaction keys on that message.
  const [unreadReactions, setUnreadReactions] = useState<Map<string, Set<string>>>(() => new Map());

  // Both refs stay null until the first non-empty `messages`, a snapshot in which no message and no reaction is new.
  // The second holds the reaction keys already accounted for (seen or recorded as unread), so a re-aggregation never
  // re-triggers them.
  const knownMessageIdsRef = useRef<Set<string> | null>(null);
  const processedReactionKeysRef = useRef<Set<string> | null>(null);

  const scrollToBottom = useCallback(() => {
    scrollToEnd({ behavior: 'smooth' });
  }, [scrollToEnd]);

  useEffect(() => {
    if (!end) setUnreadCount(prev => (prev === 0 ? prev : 0));
  }, [end]);

  // At the bottom the scroller follows new rows by itself; scrolled up, my own message jumps to the bottom and
  // anything else surfaces through the counter.
  useEffect(() => {
    if (messages.length === 0) return;

    const knownIds = knownMessageIdsRef.current;
    knownMessageIdsRef.current = new Set(messages.map(m => m.messageId));
    if (knownIds === null) return;

    const newMessages = messages.filter(m => !knownIds.has(m.messageId));
    if (newMessages.length === 0 || !end) return;

    const newestNew = newMessages.reduce((latest, m) => (m.timestamp >= latest.timestamp ? m : latest));
    if (newestNew.status.direction === 'outgoing') {
      scrollToEnd({ behavior: 'smooth' });
    } else {
      setUnreadCount(prev => prev + newMessages.length);
    }
  }, [messages, end, scrollToEnd]);

  const reactionKeys = useMemo(() => chatService.reactionKeysOnOwnMessages(messages, reactions), [messages, reactions]);

  // A new reaction on one of my messages is unread unless its message is on screen; an entry clears once its message
  // is on screen, or on the heart click.
  useEffect(() => {
    if (processedReactionKeysRef.current === null) {
      if (messages.length > 0) processedReactionKeysRef.current = reactionKeys;
      return;
    }

    const processed = processedReactionKeysRef.current;
    const newKeys = [...reactionKeys].filter(key => !processed.has(key));
    processedReactionKeysRef.current = reactionKeys;
    const visibleIds = new Set(visibleMessageIds);

    setUnreadReactions(prev => {
      if (prev.size === 0 && newKeys.length === 0) return prev;

      const next = new Map<string, Set<string>>();
      let changed = false;

      // Keep only still-present reactions on rows still off screen: a removed reaction drops from the counter.
      for (const [messageId, set] of prev) {
        if (visibleIds.has(messageId)) {
          changed = true;
          continue;
        }
        const kept = new Set([...set].filter(key => reactionKeys.has(key)));
        if (kept.size !== set.size) changed = true;
        if (kept.size > 0) next.set(messageId, kept);
      }

      for (const key of newKeys) {
        const messageId = chatService.messageIdOfReactionKey(key);
        if (visibleIds.has(messageId)) continue;
        const set = new Set(next.get(messageId) ?? []);
        if (!set.has(key)) {
          set.add(key);
          changed = true;
        }
        next.set(messageId, set);
      }

      return changed ? next : prev;
    });
  }, [messages, reactionKeys, visibleMessageIds]);

  const unreadReactionCount = useMemo(() => {
    let total = 0;
    for (const set of unreadReactions.values()) total += set.size;
    return total;
  }, [unreadReactions]);

  const scrollToOldestUnreadReaction = useCallback(() => {
    if (unreadReactions.size === 0) return;

    const timestampById = new Map(messages.map(m => [m.messageId, m.timestamp]));
    let oldestId: string | null = null;
    let oldestTimestamp = Number.POSITIVE_INFINITY;
    for (const messageId of unreadReactions.keys()) {
      const timestamp = timestampById.get(messageId);
      if (timestamp === undefined) continue;
      if (timestamp < oldestTimestamp) {
        oldestTimestamp = timestamp;
        oldestId = messageId;
      }
    }
    if (oldestId === null) return;

    const newestTimestamp = messages.reduce((newest, m) => Math.max(newest, m.timestamp), Number.NEGATIVE_INFINITY);
    if (oldestTimestamp === newestTimestamp) {
      // Centring the newest row leaves the scroller in jump mode, which stops following.
      scrollToEnd({ behavior: 'smooth' });
    } else {
      // A row that is not mounted cannot be reached; its entry clears anyway so the heart never sticks on it.
      scrollToMessage(oldestId, { align: 'center', behavior: 'smooth' });
    }

    const clearedId = oldestId;
    setUnreadReactions(prev => {
      if (!prev.has(clearedId)) return prev;
      const next = new Map(prev);
      next.delete(clearedId);
      return next;
    });
  }, [messages, unreadReactions, scrollToEnd, scrollToMessage]);

  return { isAtBottom: !end, unreadCount, unreadReactionCount, scrollToBottom, scrollToOldestUnreadReaction };
};

type ScrollControlsProps = {
  messages: ChatMessage[];
  reactions: Map<string, ReactionAggregate[]>;
};

export const ScrollControls = ({ messages, reactions }: ScrollControlsProps) => {
  const { t } = useTranslation();
  const { isAtBottom, unreadCount, unreadReactionCount, scrollToBottom, scrollToOldestUnreadReaction } = useScrollControls({
    messages,
    reactions,
  });

  const showChevron = !isAtBottom;
  const showHeart = unreadReactionCount > 0;

  if (!showChevron && !showHeart) return null;

  return (
    <div className="pointer-events-none absolute end-6 bottom-4 flex flex-col items-center gap-3">
      {showHeart && (
        <FabButton
          testId={TEST_IDS.chatUnreadReactionsButton}
          label={t('feature.chat.scroll.toReaction')}
          count={unreadReactionCount}
          onClick={scrollToOldestUnreadReaction}
        >
          <HeartIcon />
        </FabButton>
      )}
      {showChevron && (
        <FabButton
          testId={TEST_IDS.chatScrollToBottomButton}
          label={t('feature.chat.scroll.toBottom')}
          count={unreadCount}
          onClick={scrollToBottom}
        >
          <ChevronDownIcon />
        </FabButton>
      )}
    </div>
  );
};

type FabButtonProps = PropsWithChildren<{
  testId: string;
  label: string;
  count: number;
  onClick: VoidFunction;
}>;

const FabButton = ({ testId, label, count, onClick, children }: FabButtonProps) => (
  <span className="pointer-events-auto relative flex">
    <IconButton variant="raised" label={label} data-testid={testId} onClick={onClick}>
      {children}
    </IconButton>
    {count > 0 && (
      <span className="pointer-events-none absolute end-1 -top-1 min-w-4 rounded-full bg-bg-action-primary px-1 text-center text-2xs font-medium text-fg-primary-inverted">
        {count}
      </span>
    )}
  </span>
);
