// @vitest-environment happy-dom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';

import { MessageInput } from './MessageInput';

const renderInput = (props: Partial<Parameters<typeof MessageInput>[0]> = {}) =>
  render(
    <TranslationProvider>
      <MessageInput submitAction={vi.fn().mockResolvedValue(undefined)} {...props} />
    </TranslationProvider>,
  );

const field = () => screen.getByTestId<HTMLTextAreaElement>(TEST_IDS.chatMessageInput);
const sendButton = () => screen.getByTestId(TEST_IDS.chatSendButton);
const type = (value: string) => fireEvent.change(field(), { target: { value } });

const select = (start: number, end: number) => {
  field().selectionStart = start;
  field().selectionEnd = end;
};

// happy-dom writes setRangeText through the value setter React installs on the node, which keeps React's value tracker
// current; Chromium writes past it, and only that path leaves the tracker stale. The double writes as Chromium does.
const stubNativeSetRangeText = () =>
  vi.spyOn(HTMLTextAreaElement.prototype, 'setRangeText').mockImplementation(function (
    this: HTMLTextAreaElement,
    replacement: string,
    start?: number,
    end?: number,
  ) {
    const from = start ?? this.selectionStart;
    const to = end ?? this.selectionEnd;
    const next = this.value.slice(0, from) + replacement + this.value.slice(to);
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    if (!setValue) throw new Error('HTMLTextAreaElement.prototype has no value setter to write past');
    setValue.call(this, next);
    this.setSelectionRange(from + replacement.length, from + replacement.length);
  });

const replyPreview = {
  testId: TEST_IDS.chatReplyComposer,
  title: 'Reply to Alice',
  text: 'the original',
  onClose: vi.fn(),
};

describe('MessageInput', () => {
  it('shows the send button disabled on an empty draft', () => {
    renderInput();

    expect(sendButton()).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it('keeps the send button disabled for a whitespace-only draft', () => {
    renderInput();

    type('   ');

    expect(sendButton()).toBeDisabled();
  });

  it('enables the send button once the draft has text', () => {
    renderInput();

    type('hello');

    expect(sendButton()).toBeEnabled();
  });

  it('sends on Enter, not on Shift+Enter, and never an empty draft', async () => {
    const submitAction = vi.fn().mockResolvedValue(undefined);
    renderInput({ submitAction });

    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(submitAction).not.toHaveBeenCalled();

    type('hello');
    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
    expect(submitAction).not.toHaveBeenCalled();

    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(submitAction).toHaveBeenCalledTimes(1);
    expect(submitAction).toHaveBeenCalledWith('hello', undefined);

    await waitFor(() => expect(field()).toHaveValue(''));
  });

  it('breaks the line on Cmd+Enter, replacing the selection, without sending', () => {
    // Pins only the field and the caret: happy-dom's own setRangeText leaves the component's text stale.
    const submitAction = vi.fn().mockResolvedValue(undefined);
    renderInput({ submitAction });

    type('hello world');
    select(5, 11);
    fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });

    expect(field()).toHaveValue('hello\n');
    expect(field().selectionStart).toBe(6);
    expect(field().selectionEnd).toBe(6);
    expect(submitAction).not.toHaveBeenCalled();
  });

  describe('Cmd+Enter written past the value setter', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('keeps the sent text equal to the field after Cmd+Enter', async () => {
      stubNativeSetRangeText();
      const submitAction = vi.fn().mockResolvedValue(undefined);
      renderInput({ submitAction });

      type('hi');
      select(2, 2);
      fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });
      expect(field()).toHaveValue('hi\n');

      type('hi');
      fireEvent.keyDown(field(), { key: 'Enter' });

      expect(submitAction).toHaveBeenCalledTimes(1);
      expect(submitAction).toHaveBeenCalledWith('hi', undefined);
      await waitFor(() => expect(field()).toHaveValue(''));
    });

    it('sends the line break Cmd+Enter inserted', async () => {
      stubNativeSetRangeText();
      const submitAction = vi.fn().mockResolvedValue(undefined);
      renderInput({ submitAction });

      type('hello world');
      select(5, 5);
      fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });
      expect(field()).toHaveValue('hello\n world');
      expect(field().selectionStart).toBe(6);
      expect(field().selectionEnd).toBe(6);

      fireEvent.keyDown(field(), { key: 'Enter' });

      expect(submitAction).toHaveBeenCalledTimes(1);
      expect(submitAction).toHaveBeenCalledWith('hello\n world', undefined);
      await waitFor(() => expect(field()).toHaveValue(''));
    });
  });

  describe('send in flight', () => {
    it('keeps the send button mounted, disabled, busy and spinning while a send is in flight', async () => {
      // The send is held by the test and released at the end: React entangles every pending async action in one
      // module-level scope, so a send left pending would keep the transitions of later tests pending too.
      let release!: VoidFunction;
      const held = new Promise<void>(resolve => {
        release = resolve;
      });
      const submitAction = vi.fn(() => held);
      renderInput({ submitAction });

      type('hello');
      fireEvent.click(sendButton());

      await waitFor(() => expect(sendButton()).toBeDisabled());

      const button = sendButton();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button.querySelector('.animate-spin')).not.toBeNull();

      // Enter is the guard check: a disabled button never calls onClick.
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(submitAction).toHaveBeenCalledTimes(1);

      release();
      await waitFor(() => expect(sendButton()).toHaveAttribute('aria-busy', 'false'));
    });
  });

  it('marks the reply card with the reply composer test id', () => {
    renderInput({ preview: replyPreview });

    expect(screen.getByText('the original').closest(`[data-testid="${TEST_IDS.chatReplyComposer}"]`)).not.toBeNull();
    expect(screen.getByTestId(TEST_IDS.chatReplyComposer)).toHaveClass('rounded-sm');
  });

  it('keeps the draft and re-enables send after a failed send', async () => {
    renderInput({ submitAction: vi.fn().mockRejectedValue(new Error('rejected')) });

    type('hello');
    fireEvent.click(sendButton());

    expect(sendButton()).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();

    await waitFor(() => expect(sendButton()).toBeEnabled());
    expect(field()).toHaveValue('hello');
  });

  describe('growth', () => {
    // happy-dom has no layout: the content height is stubbed on the element, and the line height is set inline so the
    // computed style the component reads holds a length.
    const stubContentHeight = (element: HTMLElement, height: () => number) =>
      Object.defineProperty(element, 'scrollHeight', { configurable: true, get: height });

    it('grows with the draft up to five lines, then scrolls', () => {
      renderInput();
      const textarea = field();
      textarea.style.lineHeight = '20px';
      let contentHeight = 40;
      stubContentHeight(textarea, () => contentHeight);

      type('two lines');
      expect(textarea.style.height).toBe('40px');
      expect(textarea.style.overflowY).toBe('hidden');

      contentHeight = 120;
      type('six lines');
      expect(textarea.style.height).toBe('100px');
      expect(textarea.style.overflowY).toBe('auto');
    });
  });

  it('focuses the textarea on a press on the row padding', () => {
    renderInput();
    const textarea = field();
    const row = textarea.parentElement!.parentElement!;

    expect(fireEvent.mouseDown(row)).toBe(false);
    expect(textarea).toHaveFocus();
  });

  it('leaves a press on the reply card or the send button to that control', () => {
    renderInput({ preview: replyPreview });

    expect(fireEvent.mouseDown(sendButton())).toBe(true);
    expect(fireEvent.mouseDown(screen.getByTestId(TEST_IDS.chatReplyComposer))).toBe(true);
    expect(field()).not.toHaveFocus();
  });

  it('forwards the ref to the textarea', () => {
    const ref = createRef<HTMLTextAreaElement>();
    renderInput({ ref });

    expect(ref.current).toBe(field());
  });
});
