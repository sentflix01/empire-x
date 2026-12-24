/**
 * lib/contentGate.ts — one Clef check for every piece of text a member writes
 * (audit NB-507).
 *
 * Post creation and chat messages were checked; post edits, comments and
 * comment edits were not, so text the classifier blocks could be published
 * by writing something harmless first and editing it afterwards. Every text
 * write now calls screenText():
 *  - 'block'  → the route answers 400 and nothing is saved;
 *  - 'flag'   → the write goes through and an automated report is queued
 *               (flagContent) once the row exists;
 *  - anything else, or Clef unavailable or failing → the write goes through
 *    (fail-open, as before: the classifier never stops people writing).
 */
import logger from './logger';
import { classify, decide } from './clef';

export type ScreenResult =
  | { blocked: true }
  | { blocked: false; flag: Record<string, unknown> | null };

export const BLOCKED_TEXT_MESSAGE = 'This could not be published. Please review our content guidelines.';

export async function screenText(text: string, context: { userId: string; kind: string }): Promise<ScreenResult> {
  if (!text || !text.trim()) return { blocked: false, flag: null };
  try {
    const result = await classify(text);
    const decision = decide(result);
    if (decision === 'block') {
      logger.warn({ userId: context.userId, kind: context.kind, spam: result?.spam, policy: result?.policy }, 'Clef blocked text');
      return { blocked: true };
    }
    if (decision === 'flag') {
      return { blocked: false, flag: { kind: context.kind, spam: result?.spam, policy: result?.policy, confidence: result?.policyConfidence } };
    }
  } catch (err) {
    logger.warn({ err: (err as Error).message, kind: context.kind }, 'Clef check failed: proceeding');
  }
  return { blocked: false, flag: null };
}
