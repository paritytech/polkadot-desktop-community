import { BlurhashCanvas } from '@/shared/components';
import { ImageIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';

type Props = {
  isMe: boolean;
  // Wolt-spec blurhash for image/video attachments that carry a thumbnail.
  // Painted as a blurred preview behind the card — it travels inline in the
  // statement, never over HOP, so showing it claims nothing.
  blurhash?: string;
};

// Desktop cannot obtain chat media: claiming it over HOP would burn the
// one-shot entry the mobile recipient needs. We render this card instead of
// downloading anything — see docs/_plans/chat-media-placeholder-plan.md. When a
// blurhash is present we paint it (blurred) behind the card; the icon + text
// stay overlaid on a scrim. See docs/_plans/chat-media-blurhash-plan.md.
export const MediaPlaceholder = ({ isMe, blurhash }: Props) => {
  const { t } = useTranslation();

  // A blurhash card draws under a scrim, so its foreground takes the inverted tone
  // of an outgoing bubble; the chip takes the opposite tone of the card so the
  // icon never blends in.
  const isDarkCard = isMe || Boolean(blurhash);

  return (
    <div
      data-testid={TEST_IDS.chatMediaPlaceholder}
      className={cnTw(
        'relative flex w-60 max-w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-xl px-6 py-8 text-center',
        isDarkCard ? 'bg-chrome-surface-nested-inverted' : 'bg-chrome-surface',
      )}
    >
      {blurhash ? (
        <div data-testid={TEST_IDS.chatMediaPlaceholderBlurhash} className="absolute inset-0" aria-hidden>
          <BlurhashCanvas hash={blurhash} className="size-full object-cover" />
          {/* Scrim keeps the icon + text legible over an arbitrarily bright preview. */}
          <div className="absolute inset-0 bg-chrome-scrim" />
        </div>
      ) : null}
      <span
        className={cnTw(
          'relative flex size-12 items-center justify-center rounded-xl',
          // Chip tone is inverted vs the card so the icon never blends in
          // (no white-on-white / black-on-black).
          isDarkCard ? 'bg-chrome-surface' : 'bg-chrome-surface-inverted',
        )}
      >
        <ImageIcon className={cnTw('size-6', isDarkCard ? 'text-chrome-subtle' : 'text-chrome-on-inverted-subtle')} />
      </span>
      <span className={cnTw('relative text-sm', isDarkCard ? 'text-chrome-on-inverted-muted' : 'text-chrome-muted')}>
        {t('feature.chat.mediaMobileOnly')}
      </span>
    </div>
  );
};
