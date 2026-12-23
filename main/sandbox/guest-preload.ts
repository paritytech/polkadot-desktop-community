// The preload of every product webview. It runs in the page's isolated world before the product's first script.

import { contextBridge, ipcRenderer } from 'electron';

import { createConnectListener, createGuestTransport } from './guest-transport';

contextBridge.exposeInMainWorld('__HOST_WEBVIEW_MARK__', true);

const { transport, attach } = createGuestTransport();
contextBridge.exposeInMainWorld('__HOST_API_TRANSPORT__', transport);

// Only the shell can read what `sendToHost` carries, so an answer with this token comes from the shell and not from the
// product or a frame inside it. `crypto.randomUUID` is missing on a page that is not a secure context.
const connectToken = crypto.getRandomValues(new Uint32Array(4)).join('-');
window.addEventListener('message', createConnectListener(connectToken, attach), { capture: true });
ipcRenderer.sendToHost('host:connect', connectToken);

ipcRenderer.on('sandbox:ping', (_event, seq: number) => {
  try {
    ipcRenderer.send('sandbox:pong', { seq, t: performance.now() });
  } catch {
    /* the page is going away */
  }
});

// Trackpad swipe navigation: the host reduces these into a back/forward gesture. "consumed" follows
// Chrome's overscroll rule — the page scrolls first, and only a wheel it cannot use becomes a swipe.
// The root scroller's overflow is the viewport's: html's, or body's when html's is visible (CSS propagation).
function rootOverflowX() {
  const html = getComputedStyle(document.documentElement).overflowX;

  return html !== 'visible' || !document.body ? html : getComputedStyle(document.body).overflowX;
}

function canScrollX(el: EventTarget, deltaX: number) {
  if (!(el instanceof Element) || el.scrollWidth <= el.clientWidth) return false;
  // When html's overflow is visible, body's overflow propagates to the viewport: body itself never scrolls.
  if (
    el === document.body &&
    el !== document.scrollingElement &&
    getComputedStyle(document.documentElement).overflowX === 'visible'
  ) {
    return false;
  }
  if (el === document.scrollingElement) {
    const overflowX = rootOverflowX();
    if (overflowX === 'hidden' || overflowX === 'clip') return false;
  } else {
    const overflowX = getComputedStyle(el).overflowX;
    if (overflowX !== 'auto' && overflowX !== 'scroll') return false;
  }
  const left = Math.abs(el.scrollLeft);

  return deltaX < 0 ? left > 0 : left + el.clientWidth < el.scrollWidth - 1;
}

// Chrome's opt-out from swipe navigation: overscroll-behavior-x other than auto on a scroll container in the chain.
// It applies only to scroll containers, and the viewport takes it from html alone — never from body.
function optsOutOfSwipe(el: EventTarget) {
  if (!(el instanceof Element) || el === document.body) return false;
  const style = getComputedStyle(el);
  if (style.overscrollBehaviorX === 'auto') return false;

  return el === document.documentElement || (style.overflowX !== 'visible' && style.overflowX !== 'clip');
}

window.addEventListener(
  'wheel',
  event => {
    if (!event.isTrusted || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const { deltaX, deltaY } = event;
    if (deltaX === 0 && deltaY === 0) return;
    // composedPath() is empty once dispatch ends, so the scroll check runs now; defaultPrevented is final only after.
    const scrollable = deltaX !== 0 && event.composedPath().some(el => canScrollX(el, deltaX) || optsOutOfSwipe(el));
    setTimeout(() => {
      try {
        ipcRenderer.sendToHost('host:wheel', { deltaX, deltaY, consumed: scrollable || event.defaultPrevented });
      } catch {
        /* the page is going away */
      }
    }, 0);
  },
  { passive: true },
);
