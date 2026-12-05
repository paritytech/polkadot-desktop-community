import { Tooltip } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { type ReactionAggregate } from '@/domains/chat';

type ReactionPillsProps = {
  reactions: ReactionAggregate[];
  onToggleReaction: (emoji: string) => void;
};

export const ReactionPills = ({ reactions, onToggleReaction }: ReactionPillsProps) => {
  const { t } = useTranslation();

  if (reactions.length === 0) return null;

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="flex gap-1">
        {reactions.map(reaction => (
          <Tooltip.Root key={reaction.emoji}>
            <Tooltip.Trigger asChild>
              <button
                type="button"
                data-testid={TEST_IDS.chatReactionPill}
                data-no-app-focus
                className={cnTw(
                  'flex h-control-sm pressable items-center gap-1 rounded-full border border-chrome-line px-2 pressable-compact focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus',
                  reaction.reactedByMe
                    ? 'bg-chrome-fill hover:bg-chrome-fill-strong'
                    : 'bg-chrome-group hover:bg-chrome-row-hover',
                )}
                onClick={() => onToggleReaction(reaction.emoji)}
              >
                <span className="text-base leading-none">{reaction.emoji}</span>
                {reaction.count > 1 && <span className="min-w-3 text-center text-2xs text-chrome-muted">{reaction.count}</span>}
              </button>
            </Tooltip.Trigger>
            <Tooltip.Content side="top" sideOffset={4}>
              {reaction.reactors.map(r => (r.isMe ? t('feature.chat.reactions.you') : r.name)).join(', ')}
            </Tooltip.Content>
          </Tooltip.Root>
        ))}
      </div>
    </Tooltip.Provider>
  );
};
