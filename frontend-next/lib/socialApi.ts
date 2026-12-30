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
/** `requested`: I asked and they have not answered. `needs_approval`: their posts are not for everyone, so following asks first. */
export interface Relationship { following: boolean; requested?: boolean; needs_approval?: boolean; muted: boolean; restricted: boolean; blocked: boolean; blocked_me: boolean }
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
export interface FollowState { following: boolean; requested: boolean }
/** The Follow button: follow, ask, take the request back, or unfollow. The server decides (backend lib/follows.ts). */
export async function toggleFollow(userId: string): Promise<FollowState> {
  const { data } = await client.post(`/api/profiles/follow/${userId}`);
  return { following: Boolean(data?.following), requested: Boolean(data?.requested) };
}
export interface FollowRequest { id: string; user_id: string; created_at: string; display_name: string | null; avatar_url: string | null; headline: string | null; is_verified: boolean | null }
export interface FollowRequestPage { requests: FollowRequest[]; total: number; has_more: boolean }
/** People waiting for my answer, newest first; `after` is the last one already shown. */
export async function followRequests(after?: FollowRequest): Promise<FollowRequestPage> {
  const { data } = await client.get('/api/social/follow-requests', { params: after ? { before: after.created_at, before_id: after.id } : {} });
  return { requests: Array.isArray(data?.requests) ? data.requests : [], total: Number(data?.total) || 0, has_more: Boolean(data?.has_more) };
}
/** Ids of the people I asked and who have not answered. */
export async function sentFollowRequests(): Promise<string[]> {
  const { data } = await client.get('/api/social/follow-requests/sent');
  return Array.isArray(data) ? data : [];
}
/** False when the request is no longer waiting (cancelled, or answered on another device). */
export async function answerFollowRequest(userId: string, accept: boolean): Promise<boolean> {
  try {
    await (accept ? client.post(`/api/social/follow-requests/${userId}/accept`) : client.delete(`/api/social/follow-requests/${userId}`));
    return true;
  } catch (err) {
    if ((err as { response?: { status?: number } }).response?.status === 404) return false;
    throw err;
  }
}
export async function toggleSave(postId: string): Promise<boolean> {
  return Boolean((await client.post('/api/saves/toggle', { target_id: postId, target_type: 'post' })).data?.saved);
}
/** What the API accepts as a report target (backend lib/moderation.ts REPORT_TARGET_TYPES). */
export type ReportTargetType = 'post' | 'comment' | 'user' | 'product' | 'business_review' | 'showroom';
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
