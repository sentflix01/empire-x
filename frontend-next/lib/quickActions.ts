/**
 * Quick actions that finish on another page (DECISIONS 2026-12-30): "Create a
 * post" opens the feed with the post box ready, "New message" opens Messages
 * with the list of people. The menu leaves a request here; the page takes it
 * when it opens, or at once when it is already open.
 */
export type PageAction = 'post' | 'message';

export const PAGE_ACTION_EVENT = 'nodbusiness:quick-action';
/** A request nobody took (the page did not open) is dropped after this. */
const KEEP_MS = 60_000;

let waiting: { action: PageAction; at: number } | null = null;

export function requestPageAction(action: PageAction): void {
  waiting = { action, at: Date.now() };
  window.dispatchEvent(new Event(PAGE_ACTION_EVENT));
}

/** True once per request: the caller now does it. */
export function takePageAction(action: PageAction): boolean {
  if (waiting?.action !== action) return false;
  const fresh = Date.now() - waiting.at < KEEP_MS;
  waiting = null;
  return fresh;
}

/** Whether a request is waiting, without taking it. */
export function pageActionWaiting(action: PageAction): boolean {
  return waiting?.action === action;
}
