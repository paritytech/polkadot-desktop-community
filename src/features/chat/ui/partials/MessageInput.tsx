import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from 'react';

import { IconButton } from '@/shared/components';
import { ArrowUpIcon, LoaderCircleIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

import { type SelectedAttachment, AttachmentPreview } from './AttachmentPreview';
import { QuotedMessage } from './QuotedMessage';

// Reply/edit context card above the textarea (Figma "_Edit or Reply Message").
type ComposerPreview = {
  testId?: string;
  title: string;
  text: string;
  onClose: () => void;
};

type Props = {
  ref?: Ref<HTMLTextAreaElement>;
  initialText?: string;
  preview?: ComposerPreview;
  submitAction(message: string, attachments?: SelectedAttachment[]): Promise<void>;
};

const MAX_ROWS = 5;

// The row owns the padding around a one-line textarea, so a press there would otherwise land on a non-focusable box.
// The reply card sits outside the row, and the send button is neither the row nor the text box, so both keep their press.
const focusField = (event: MouseEvent<HTMLDivElement>) => {
  const field = event.currentTarget.querySelector('textarea');
  if (!field || (event.target !== event.currentTarget && event.target !== field.parentElement)) {
    return;
  }

  event.preventDefault();
  field.focus();
};

// Resetting the height to `auto` first lets `scrollHeight` shrink back when text is removed. Overflow stays hidden until
// the cap, because `auto` on a field that fits still reserves a scrollbar track in some engines.
const fitToContent = (field: HTMLTextAreaElement) => {
  const maxHeight = MAX_ROWS * parseFloat(getComputedStyle(field).lineHeight);
  field.style.height = 'auto';
  field.style.height = `${Math.min(field.scrollHeight, maxHeight)}px`;
  field.style.overflowY = field.scrollHeight > maxHeight ? 'auto' : 'hidden';
};

export const MessageInput = ({ ref, initialText, preview, submitAction }: Props) => {
  const { t } = useTranslation();
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<SelectedAttachment[]>([]);

  useEffect(() => {
    setText(initialText ?? '');
  }, [initialText]);

  // A controlled value can change without an input event (a send clears it, an edit seeds it), so the size follows
  // `text` too; a layout effect measures before paint, so the height never flickers.
  useLayoutEffect(() => {
    if (fieldRef.current) fitToContent(fieldRef.current);
  }, [text]);

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !pending;

  const send = () => {
    if (!canSend) return;
    startTransition(async () => {
      try {
        await submitAction(text, attachments.length > 0 ? attachments : undefined);
      } catch {
        // Keep the draft: clearing on a failed send would lose the user's
        // text on top of the failure (e.g. a paste rejected as too large for
        // a statement). Surfacing the error is the submitAction owner's job.
        return;
      }
      setText('');
      setAttachments([]);
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Chromium inserts no line break for Cmd+Enter on its own; Shift+Enter gets the textarea's. The input event lets
    // React's onChange see a value written outside its setter.
    if (e.key === 'Enter' && e.metaKey) {
      e.preventDefault();
      e.currentTarget.setRangeText('\n', e.currentTarget.selectionStart, e.currentTarget.selectionEnd, 'end');
      e.currentTarget.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => {
      const removed = prev.find(a => a.id === id);
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter(a => a.id !== id);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {attachments.length > 0 && <AttachmentPreview attachments={attachments} onRemove={removeAttachment} />}
      {/* Concentric with the surface: its 16px radius less the 8px padding of the footer that holds the composer. */}
      <div
        style={{ appRegion: 'no-drag' }}
        className="flex w-full flex-col rounded-lg bg-chrome-well shadow-chrome-inset transition-shadow has-[textarea:focus-visible]:shadow-chrome-field-focus"
      >
        {preview && (
          <div className="px-1 pt-1">
            <QuotedMessage
              frame="composer"
              testId={preview.testId}
              title={preview.title}
              text={preview.text}
              onDismiss={preview.onClose}
            />
          </div>
        )}
        <div className="flex min-h-12 items-end gap-2 py-2 ps-4 pe-2" onMouseDown={focusField}>
          <div className="flex min-h-8 flex-1 items-center">
            <textarea
              ref={field => {
                fieldRef.current = field;
                if (typeof ref === 'function') ref(field);
                else if (ref) ref.current = field;
              }}
              rows={1}
              data-testid={TEST_IDS.chatMessageInput}
              data-no-app-focus
              style={{ appRegion: 'no-drag' }}
              className="w-full resize-none overflow-y-hidden bg-transparent text-base text-chrome-text outline-none placeholder:text-chrome-muted"
              value={text}
              placeholder={t('common.action.writeMessage')}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onInput={event => fitToContent(event.currentTarget)}
            />
          </div>
          <IconButton
            variant="primary"
            label={t('feature.chat.composer.send')}
            data-testid={TEST_IDS.chatSendButton}
            disabled={!canSend}
            aria-busy={pending}
            onClick={() => send()}
          >
            {pending ? <LoaderCircleIcon className="animate-spin" /> : <ArrowUpIcon />}
          </IconButton>
        </div>
      </div>
    </div>
  );
};
