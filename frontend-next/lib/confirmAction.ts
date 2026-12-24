/**
 * lib/confirmAction.ts — one confirmation pattern for the whole app (audit NB-331).
 *
 * `await confirmAction({...})` and `await promptText({...})` replace the
 * browser's window.confirm / window.prompt / window.alert. Those dialogs are
 * unstyled, cannot be translated by the app, cannot validate a field and can be
 * suppressed by the browser ("prevent this page from creating additional
 * dialogs"), which silently skips a moderator's or payer's confirmation.
 *
 * The dialogs are drawn by components/ui/ConfirmHost.tsx, mounted once in
 * app/providers.tsx. With no host mounted (a unit test rendering one
 * component), confirmAction resolves false and promptText null, so nothing
 * destructive happens unconfirmed.
 */
export interface ConfirmOptions {
  title: string;
  description?: string;
  /** Text of the confirm button; defaults to the translated "Confirm". */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for actions that remove, suspend or move money. */
  destructive?: boolean;
}

export interface PromptOptions extends ConfirmOptions {
  /** Visible label of the text field (WCAG 3.3.2). */
  label: string;
  placeholder?: string;
  initialValue?: string;
  /** An empty answer is refused with a message instead of submitted. */
  required?: boolean;
  maxLength?: number;
  multiline?: boolean;
}

export interface NoticeOptions {
  title: string;
  description?: string;
  /** Text of the only button; defaults to the translated "OK". */
  closeLabel?: string;
}

export type ConfirmRequest =
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: 'prompt'; options: PromptOptions; resolve: (value: string | null) => void }
  | { kind: 'notice'; options: NoticeOptions; resolve: () => void };

type Host = (request: ConfirmRequest) => void;
let host: Host | null = null;

export function registerConfirmHost(next: Host | null): void { host = next; }

/** Resolves true when the person confirms, false when they cancel or close. */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (!host) return Promise.resolve(false);
  const show = host;
  return new Promise((resolve) => show({ kind: 'confirm', options, resolve }));
}

/** Resolves the trimmed answer, or null when the person cancels. */
export function promptText(options: PromptOptions): Promise<string | null> {
  if (!host) return Promise.resolve(null);
  const show = host;
  return new Promise((resolve) => show({ kind: 'prompt', options, resolve }));
}

/** An acknowledgement in place of window.alert; resolves when it is closed. */
export function showNotice(options: NoticeOptions): Promise<void> {
  if (!host) return Promise.resolve();
  const show = host;
  return new Promise((resolve) => show({ kind: 'notice', options, resolve }));
}
