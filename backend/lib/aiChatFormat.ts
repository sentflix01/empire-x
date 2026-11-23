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
