/**
 * lib/aiChatFormat.ts — post-processing of AI guide replies.
 * The model ends each reply with "FOLLOW_UPS: a | b | c" (see AI_WORKSPACE_RULES);
 * the widget shows those as tappable chips and the cited links as source chips.
 */
import type { WorkspaceContext } from './aiWorkspaceContext';

/** Removes the trailing "FOLLOW_UPS: a | b | c" line and returns its questions. */
export function splitFollowUps(raw: string): { reply: string; suggestions: string[] } {
  const match = raw.match(/\n?\s*\**FOLLOW[_ ]UPS\**\s*:\s*(.+?)\s*$/i);
  if (!match || match.index === undefined) return { reply: raw.trim(), suggestions: [] };
  const suggestions = match[1].split('|')
    .map((q) => q.replace(/^[\s"'*-]+|[\s"'*]+$/g, '').trim())
    .filter((q) => q.length >= 3 && q.length <= 120)
    .slice(0, 3);
  return { reply: raw.slice(0, match.index).trim(), suggestions };
}

/** The workspace sources the reply actually links to, in order of first mention. */
export function citedSources(reply: string, workspace: WorkspaceContext | null) {
  if (!workspace) return [];
  return workspace.sources
    .map((source) => ({ source, at: reply.indexOf(`](${source.href})`) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ source }) => ({ label: source.label, href: source.href, kind: source.kind }))
    .slice(0, 6);
}

const FOLLOW_UPS_LINE = /^\s*\**\s*follow[_ ]?ups?\b/i;

/** True while a partial line could still turn out to be the FOLLOW_UPS line. */
function mightBeFollowUps(partial: string): boolean {
  const t = partial.replace(/^[\s*]+/, '').toLowerCase();
  return t.length === 0 || 'follow_ups:'.startsWith(t) || 'follow ups:'.startsWith(t) || FOLLOW_UPS_LINE.test(partial);
}

/**
 * Streaming counterpart of splitFollowUps: passes reply text through to `emit`
 * as it arrives, but never emits the trailing "FOLLOW_UPS: …" line. A line is
 * held back only while its first characters could still start that marker
 * (for example "F" or "**Fol"), so normal text streams without delay.
 */
export function createFollowUpStreamFilter(emit: (text: string) => void) {
  let line = '';
  let emitted = 0;
  let suppressed = false;

  const flushPartial = () => {
    if (suppressed) return;
    if (FOLLOW_UPS_LINE.test(line)) { suppressed = true; return; }
    if (emitted === 0 && mightBeFollowUps(line)) return;
    if (line.length > emitted) { emit(line.slice(emitted)); emitted = line.length; }
  };

  return {
    push(chunk: string) {
      for (const part of chunk.split(/(\n)/)) {
        if (part === '\n') {
          if (!suppressed) {
            if (FOLLOW_UPS_LINE.test(line)) suppressed = true;
            else {
              if (line.length > emitted) emit(line.slice(emitted));
              emit('\n');
            }
          }
          line = '';
          emitted = 0;
        } else if (part) {
          line += part;
          flushPartial();
        }
      }
    },
    end() {
      if (!suppressed && !FOLLOW_UPS_LINE.test(line) && line.length > emitted) emit(line.slice(emitted));
    },
  };
}
