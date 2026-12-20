/**
 * lib/stepUp.ts — "Confirm it's you" before money moves (audit NB-315, NB-575).
 *
 * The backend answers 403 { code: 'STEP_UP_REQUIRED' } to a withdrawal or a
 * payment-account change without a fresh confirmation (backend lib/stepUp.ts).
 * withStepUp runs the request; on that answer it opens the confirmation dialog
 * (components/auth/StepUpDialog.tsx), then sends the request once more with
 * the X-Step-Up-Token header. The token is kept in memory only, for its 10
 * minutes, so several changes in a row need one confirmation.
 */
export const STEP_UP_HEADER = 'X-Step-Up-Token';

/** Shown by the dialog host; resolves the token, or null when the person cancels. */
type StepUpPrompt = () => Promise<{ token: string; expiresIn: number } | null>;

let prompt: StepUpPrompt | null = null;
let cached: { token: string; expiresAt: number } | null = null;

/** Thrown when the person closes the dialog without confirming. */
export class StepUpCancelled extends Error {
  constructor() { super('Confirmation cancelled'); this.name = 'StepUpCancelled'; }
}

export function registerStepUpPrompt(next: StepUpPrompt | null): void { prompt = next; }

/** For tests and sign-out: forget the confirmation. */
export function clearStepUp(): void { cached = null; }

export function isStepUpRequired(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 'STEP_UP_REQUIRED';
}

const headersFor = (token: string | null): Record<string, string> => (token ? { [STEP_UP_HEADER]: token } : {});

export async function withStepUp<T>(run: (headers: Record<string, string>) => Promise<T>): Promise<T> {
  const live = cached && cached.expiresAt - 5_000 > Date.now() ? cached.token : null;
  try {
    return await run(headersFor(live));
  } catch (err) {
    if (!isStepUpRequired(err)) throw err;
    cached = null;
    const answer = prompt ? await prompt() : null;
    if (!answer) throw new StepUpCancelled();
    cached = { token: answer.token, expiresAt: Date.now() + answer.expiresIn * 1000 };
    return run(headersFor(answer.token));
  }
}
