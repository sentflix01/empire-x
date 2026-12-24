/**
 * Calls for people-first interactions: reactions, "who reacted", not
 * interested, owner post settings, mute / restrict / block, report, comment
 * edits and reactions. Rules are enforced by the backend (lib/socialGraph.ts).
 */
import client from '@/lib/api/client';
import i18n from 'i18next';

/** The quick row; any single emoji is a valid reaction (the server checks). */
export const REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '👏', '🔥'] as const;
export type Reaction = string;
export const REACTION_LABEL: Record<string, string> = {
  '❤️': 'Love', '👍': 'Like', '😂': 'Haha', '😮': 'Wow', '😢': 'Sad', '👏': 'Clap', '🔥': 'Fire',
};
const REACTION_KEY: Record<string, string> = {
  '❤️': 'reactions.love', '👍': 'reactions.like', '😂': 'reactions.haha', '😮': 'reactions.wow', '😢': 'reactions.sad', '👏': 'reactions.clap', '🔥': 'reactions.fire',
};
/** A name for screen readers, in the app's language: the quick ones have words; others read as "React with <emoji>". */
export const reactionLabel = (r: string): string => {
  const english = REACTION_LABEL[r] ?? `React with ${r}`;
  if (!i18n.isInitialized) return english;
  return REACTION_KEY[r]
    ? String(i18n.t(REACTION_KEY[r], { defaultValue: english }))
    : String(i18n.t('reactions.reactWith', { emoji: r, defaultValue: english }));
};

export interface ReactionSummary {
  my_reaction: Reaction | null;
  like_count: number | null;
  top_reactions: Reaction[];
  counts?: Partial<Record<Reaction, number>>;
}
export interface Reactor { user_id: string; reaction: Reaction; display_name?: string | null; avatar_url?: string | null }
export interface Relationship { following: boolean; muted: boolean; restricted: boolean; blocked: boolean; blocked_me: boolean }
export type CommentPolicy = 'everyone' | 'followers' | 'off';
export interface PostSettings { pinned?: boolean; comment_policy?: CommentPolicy; hide_like_count?: boolean; notifications_off?: boolean }

// Child-safety reasons come first; the backend hides the item at once and
// alerts the team (DECISIONS 2026-12-09, decision 2; backend lib/moderation.ts).
export const REPORT_REASONS = [
  { value: 'child_safety', label: 'Child sexual abuse or exploitation' },
  { value: 'underage', label: 'This person may be under 18' },
  { value: 'self_harm', label: 'Suicide or self-harm' },
  { value: 'spam', label: 'Spam' },
  { value: 'scam', label: 'Scam or fraud' },
  { value: 'fake_business', label: 'Fake business or pretending to be someone' },
  { value: 'hate', label: 'Hate or harassment' },
  { value: 'nudity', label: 'Nudity or sexual content' },
  { value: 'violence', label: 'Violence or dangerous acts' },
  { value: 'other', label: 'Something else' },
] as const;

export async function react(postId: string, reaction: Reaction): Promise<ReactionSummary> {
  return (await client.put(`/api/posts/${postId}/reaction`, { reaction })).data;
}
export async function unreact(postId: string): Promise<ReactionSummary> {
  return (await client.delete(`/api/posts/${postId}/reaction`)).data;
}
export async function whoReacted(postId: string, reaction?: Reaction): Promise<ReactionSummary & { people: Reactor[] }> {
  return (await client.get(`/api/posts/${postId}/reactions`, { params: reaction ? { reaction } : {} })).data;
}
export async function hidePost(postId: string): Promise<void> { await client.post(`/api/posts/${postId}/hide`); }
export async function unhidePost(postId: string): Promise<void> { await client.delete(`/api/posts/${postId}/hide`); }
export async function updatePostSettings(postId: string, settings: PostSettings) {
  return (await client.put(`/api/posts/${postId}/settings`, settings)).data as Required<Omit<PostSettings, 'pinned'>> & { is_pinned: boolean };
}
export async function relationship(userId: string): Promise<Relationship> {
  return (await client.get(`/api/social/relationship/${userId}`)).data;
}
export async function setMuted(userId: string, on: boolean): Promise<void> {
  await (on ? client.put(`/api/social/mute/${userId}`) : client.delete(`/api/social/mute/${userId}`));
}
export async function setRestricted(userId: string, on: boolean): Promise<void> {
  await (on ? client.put(`/api/social/restrict/${userId}`) : client.delete(`/api/social/restrict/${userId}`));
}
export async function setBlocked(userId: string, on: boolean): Promise<void> {
  await (on ? client.put(`/api/social/block/${userId}`) : client.delete(`/api/social/block/${userId}`));
}
export async function toggleFollow(userId: string): Promise<boolean> {
  return Boolean((await client.post(`/api/profiles/follow/${userId}`)).data?.following);
}
export async function toggleSave(postId: string): Promise<boolean> {
  return Boolean((await client.post('/api/saves/toggle', { target_id: postId, target_type: 'post' })).data?.saved);
}
/** What the API accepts as a report target (backend lib/moderation.ts REPORT_TARGET_TYPES). */
export type ReportTargetType = 'post' | 'comment' | 'user' | 'product' | 'business_review' | 'showroom' | 'story';
export async function report(targetType: ReportTargetType, targetId: string, reason: string, details?: string): Promise<void> {
  await client.post('/api/moderation/report', { target_type: targetType, target_id: targetId, reason, details: details || undefined });
}
export async function editComment(postId: string, commentId: string, content: string) {
  return (await client.put(`/api/posts/${postId}/comments/${commentId}`, { content })).data;
}
export async function reactToComment(postId: string, commentId: string, reaction: Reaction | null): Promise<{ my_reaction: Reaction | null; reaction_count: number }> {
  return (reaction
    ? await client.put(`/api/posts/${postId}/comments/${commentId}/reaction`, { reaction })
    : await client.delete(`/api/posts/${postId}/comments/${commentId}/reaction`)).data;
}
export function postLink(postId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nodbusiness.vercel.app';
  return `${origin}/feed?post=${postId}`;
}
