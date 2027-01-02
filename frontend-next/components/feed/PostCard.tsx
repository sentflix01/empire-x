'use client';
import { CHART_SERIES, token } from '@/lib/colorTokens';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { entities } from '@/lib/api/entities';
import client from '@/lib/api/client';
import { auth } from '@/lib/api/auth';
import { useAuth } from '@/lib/AuthContext';

import {
  Heart, MessageCircle, Store, User as UserIcon,
  Tag, Sparkles, MapPin, CalendarDays, BarChart2, Newspaper,
  Maximize2, Reply, ChevronDown, ChevronUp,
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { fromNow } from '@/lib/date';
import TickerBar from './TickerBar';
import PostCardMenu from './PostCardMenu';
import EditPostDialog from './EditPostDialog';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { BusinessFeedCard } from './BusinessShowroomFeed';
import ShareButton from '@/components/ui/ShareButton';
import BookmarkButton from '@/components/ui/BookmarkButton';
import VerifiedBadge, { VerificationType } from '@/components/ui/VerifiedBadge';
import ProfilePeek from '@/components/profile/ProfilePeek';
import { useTranslation } from 'react-i18next';
import SafeImage from '@/components/ui/SafeImage';

/* ── Types ──────────────────────────────────────────── */
interface Post {
  id: string;
  author_id: string;
  author_name?: string | null;
  author_avatar?: string | null;
  content?: string | null;
  image_url?: string | null;
  poll_options?: string;
  poll_ends_at?: string;
  /** In-app destination, e.g. /showroom/<slug> for a site announcement. */
  link_url?: string | null;
  like_count?: number | null;
  comment_count?: number;
  created_at?: string;
  post_type?: string;
  /** Set when the author edited the text or photo. */
  edited_at?: string | null;
  /** Reactions (one per person): mine, the top three, and the total in like_count (null when the owner hides it). */
  my_reaction?: Reaction | null;
  top_reactions?: Reaction[];
  liked_by_me?: boolean;
  comment_policy?: CommentPolicy | null;
  hide_like_count?: boolean | null;
  notifications_off?: boolean | null;
  is_pinned?: boolean | null;
}

import { UserProfile } from '@/lib/api/entities';
import PhotoViewer from '@/components/feed/PhotoViewer';
import PostMoreMenu from '@/components/feed/PostMoreMenu';
import CommentMenu from '@/components/feed/CommentMenu';
import ReactButton from '@/components/feed/ReactButton';
import WhoReactedDialog from '@/components/feed/WhoReactedDialog';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { editComment, postLink, react, reactToComment, setMuted, unhidePost, unreact, type CommentPolicy, type Reaction } from '@/lib/socialApi';
import { loadOwnerFeedBusinesses } from '@/lib/feedBusiness';
import EmojiInsertButton from '@/components/ui/EmojiInsertButton';
import { themeTextStyle, fillForWhiteText } from '@/lib/contrast';
import { loadUserProfiles, loadOwnerBusinesses } from '@/lib/api/batchedLookups';
import StoryRing from '@/components/stories/StoryRing';
import { useStories } from '@/components/stories/StoriesProvider';

interface Profile extends UserProfile {
}

interface Business {
  id: string;
  business_name?: string;
  business_category?: string;
  business_theme_color?: string;
  business_contact_phone?: string;
  business_contact_email?: string;
  business_address?: string;
  [key: string]: unknown;
}

interface Comment {
  id: string;
  author_id?: string;
  author_name?: string;
  author_avatar?: string;
  content?: string;
  parent_id?: string | null;
  reply_count?: number;
  created_at?: string;
  edited_at?: string | null;
  my_reaction?: Reaction | null;
  reaction_count?: number;
  top_reactions?: Reaction[];
  /** True while the server round-trip is in flight (optimistic entry). */
  _pending?: boolean;
}

type Variant = 'image' | 'promo' | 'event' | 'location' | 'poll' | 'text';

function SafeAvatar({ src, alt, fallback, className = '' }: { src?: string | null; alt: string; fallback: React.ReactNode; className?: string }) {
  // Avatars are always small fixed-size — use fill=false with explicit dimensions
  // fill=true requires parent to have position:relative which breaks in many containers
  return <SafeImage src={src} alt={alt} fill={false} width={40} height={40} className={className} fallback={fallback} />;
}

/* ── Detect post visual variant ─────────────────────── */
function detectVariant(post: Post): Variant {
  if (post.poll_options) return 'poll';
  const t = (post.content ?? '').toLowerCase();
  if (post.image_url) {
    if (/sale| off|promo|deal|%|free|offer/.test(t)) return 'promo';
    if (/event|summit|workshop|festival|concert/.test(t)) return 'event';
    return 'image';
  }
  if (/find us|visit us|located|open in/.test(t)) return 'location';
  if (/sale| off|promo|deal|%|free/.test(t)) return 'promo';
  if (/\bevent\b|join us|this friday|workshop|seminar/.test(t)) return 'event';
  return 'text';
}

/* ── Hashtag renderer ───────────────────────────────── */
function RenderText({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <>
      {text.split(/(#[\w\u1200-\u137F]+)/g).map((part, i) =>
        part.startsWith('#') ? (
          <Link key={i} href={`/hashtag/${part.slice(1)}`} className="text-primary font-medium hover:underline">
            {part}
          </Link>
        ) : (
          part
        )
      )}
    </>
  );
}

/** Edit a comment in place (Enter saves, Escape cancels). */
function CommentEditor({ initial, onSave, onCancel }: { initial: string; onSave: (text: string) => Promise<void>; onCancel: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try { await onSave(value); } catch (err) { toast.error(apiErrorMessage(err, t('postCard.editFailed'))); setBusy(false); }
  };
  return (
    <div className="mt-1 space-y-1">
      <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label={t('postCard.editComment')}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void save(); } if (e.key === 'Escape') onCancel(); }}
        className="w-full resize-none rounded-lg border border-border bg-background px-2 py-1 text-sm" />
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} disabled={busy || !text.trim()} className="min-h-8 rounded-full bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">{t('common.save')}</button>
        <button type="button" onClick={onCancel} className="min-h-8 rounded-full px-3 text-xs">{t('common.cancel')}</button>
      </div>
    </div>
  );
}

/* ── Post type renderers ────────────────────────────── */
function ImagePost({ post, onOpen }: { post: Post; onOpen: () => void }) {
  const { t } = useTranslation();
  const [err, setErr] = useState(false);
  if (err || !post.image_url) {
    return (
      <div className="px-4 pb-3">
        <p className="text-sm leading-relaxed"><RenderText text={post.content} /></p>
      </div>
    );
  }
  return (
    <div className="pb-3">
      <div className="relative overflow-hidden bg-secondary/20" style={{ height: '22rem' }}>
        {/* The photo opens full screen; the caption sits above it so hashtag links stay tappable. */}
        <button type="button" onClick={onOpen} aria-label={t('postCard.openPhoto')} className="absolute inset-0 block cursor-zoom-in">
          <SafeImage
            src={post.image_url}
            alt={post.content ? post.content.slice(0, 120) : t('editPost.photo')}
            fill
            sizes="(max-width: 640px) 100vw, 600px"
            className="object-cover"
            loading="lazy"
            decoding="async"
            onError={() => setErr(true)}
          />
        </button>
        {post.content && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-4">
            <p className="text-white text-sm leading-relaxed line-clamp-3 [&_a]:pointer-events-auto">
              <RenderText text={post.content} />
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function PromoPost({ post, themeColor, primaryBiz, onOpen }: { post: Post; themeColor: string; primaryBiz: Business | null; onOpen: () => void }) {
  const { t } = useTranslation();
  const [err, setErr] = useState(false);
  return (
    <div>
      {post.image_url && !err && (
        <button type="button" onClick={onOpen} aria-label={t('postCard.openPhoto')} className="relative block w-full overflow-hidden bg-secondary/20 cursor-zoom-in " style={{ height: 220 }}>
          <SafeImage
            src={post.image_url}
            alt={t('postCard.badgePromo')}
            fill
            sizes="(max-width: 640px) 100vw, 600px"
            className="object-cover"
            loading="lazy"
            decoding="async"
            onError={() => setErr(true)}
          />
          <div className="absolute inset-0 bg-black/25" />
          <div className="absolute top-3 left-3">
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-destructive text-white shadow">
              <Tag className="w-3 h-3" /> SPECIAL OFFER
            </span>
          </div>
        </button>
      )}
      <div className="px-4 py-3" style={{ borderLeft: `4px solid ${themeColor}` }}>
        {primaryBiz?.business_name && (
          <p className="biz-text text-xs font-bold mb-1" style={{ ...themeTextStyle(themeColor) }}>{primaryBiz.business_name}</p>
        )}
        <p className="text-sm leading-relaxed font-medium"><RenderText text={post.content} /></p>
      </div>
    </div>
  );
}

function EventPost({ post, onOpen }: { post: Post; onOpen: () => void }) {
  const { t } = useTranslation();
  const [err, setErr] = useState(false);
  return (
    <div>
      {post.image_url && !err && (
        <div className="mx-4 mb-3">
        <button type="button" onClick={onOpen} aria-label={t('postCard.openPhoto')} className="relative block w-full overflow-hidden bg-secondary/20 cursor-zoom-in rounded-xl" style={{ height: 200 }}>
          <SafeImage
            src={post.image_url}
            alt={t('postCard.badgeEvent')}
            fill
            sizes="(max-width: 640px) 100vw, 600px"
            className="object-cover rounded-xl"
            loading="lazy"
            decoding="async"
            onError={() => setErr(true)}
          />
          <div className="absolute top-3 right-3">
            <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold bg-success text-white">
              <CalendarDays className="w-3 h-3" /> Event
            </span>
          </div>
        </button>
        </div>
      )}
      <div className="px-4 pb-3">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-success-subtle border border-success/30">
          <div className="w-10 h-10 rounded-xl bg-success flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <p className="text-sm leading-relaxed"><RenderText text={post.content} /></p>
        </div>
      </div>
    </div>
  );
}

function LocationPost({ post }: { post: Post }) {
  return (
    <div className="px-4 pb-3">
      <div className="rounded-xl overflow-hidden border border-primary/30">
        <div className="bg-primary-subtle h-20 flex items-center justify-center relative">
          <div
            className="absolute inset-0 opacity-20"
            style={{ backgroundImage: `radial-gradient(circle,${token.primary} 1px,transparent 1px)`, backgroundSize: '18px 18px' }}
          />
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-lg z-10">
            <MapPin className="w-5 h-5 text-white" />
          </div>
        </div>
        <div className="px-3 py-2.5 bg-card">
          <p className="text-sm leading-relaxed"><RenderText text={post.content} /></p>
        </div>
      </div>
    </div>
  );
}

function TextPost({ post, isPromo, themeColor, primaryBiz }: { post: Post; isPromo: boolean; themeColor: string; primaryBiz: Business | null }) {
  return (
    <div className="px-4 pb-3">
      {isPromo && primaryBiz?.business_name && (
        <div
          className="flex items-center gap-2 mb-2 px-3 py-1.5 rounded-lg"
          style={{ backgroundColor: themeColor + '15', borderLeft: `3px solid ${themeColor}` }}
        >
          <Sparkles className="biz-text w-3.5 h-3.5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <span className="biz-text text-xs font-semibold" style={{ ...themeTextStyle(themeColor) }}>
            {primaryBiz.business_name} · Special Offer
          </span>
        </div>
      )}
      <p className="text-sm leading-relaxed whitespace-pre-wrap"><RenderText text={post.content} /></p>
    </div>
  );
}

function PollPost({ post }: { post: Post }) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<Array<{ id: string; text: string; vote_count?: number }>>(() => {
    try { return JSON.parse(post.poll_options ?? '[]'); } catch { return []; }
  });
  const [voted, setVoted] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const isEnded = !!(post.poll_ends_at && new Date() > new Date(post.poll_ends_at));
  const total = options.reduce((s, o) => s + (o.vote_count ?? 0), 0);
  const COLORS = CHART_SERIES;

  const vote = async (id: string) => {
    if (voted || isEnded || voting) return;
    setVoting(true);
    try {
      const { data } = await client.post(`/api/polls/${post.id}/vote`, { option_id: id });
      if (Array.isArray(data?.poll_options)) setOptions(data.poll_options);
      setVoted(id);
    } catch (err) { toast.error(apiErrorMessage(err, t('postCard.voteFailed'))); }
    setVoting(false);
  };

  if (!options.length) return null;
  return (
    <div className="px-4 pb-3">
      <p className="text-sm font-medium mb-3 leading-relaxed"><RenderText text={post.content} /></p>
      <div className="space-y-2">
        {options.map((opt, idx) => {
          const pct = total > 0 ? Math.round((opt.vote_count ?? 0) / total * 100) : 0;
          const isMine = voted === opt.id;
          const color = COLORS[idx % COLORS.length];
          return (
            <button
              key={opt.id}
              onClick={() => vote(opt.id)}
              disabled={!!voted || isEnded || voting}
              className={`relative w-full text-left rounded-xl px-4 py-2.5 text-sm font-medium overflow-hidden border transition-all ${
                isMine ? 'border-2' : 'border-border/50 hover:border-border'
              } ${!voted && !isEnded ? 'cursor-pointer' : 'cursor-default'}`}
              style={isMine ? { borderColor: color } : {}}
            >
              {(voted || isEnded) && (
                <div
                  className="absolute left-0 top-0 bottom-0 rounded-xl transition-all duration-700 opacity-15"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              )}
              <span className="relative z-10 flex justify-between items-center">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  {opt.text}
                </span>
                {(voted || isEnded) && (
                  <span className="biz-text text-xs font-bold ml-2" style={{ ...themeTextStyle(color) }}>{pct}%</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground mt-2">
        {total} vote{total !== 1 ? 's' : ''}
        {isEnded ? ` · ${t('common.pollEnded')}` : post.poll_ends_at ? ` · ${t('postCard.pollEnds', { when: fromNow(post.poll_ends_at) })}` : ''}
      </p>
    </div>
  );
}

/** Top-level comments per request (the server's limit). */
const COMMENTS_PAGE = 100;

/* ── Main PostCard ───────────────────────────────────── */
interface PostCardProps {
  post: Post;
  currentUserId?: string;
  currentUser?: { full_name?: string | null; [key: string]: unknown } | null;
  feedMode?: string;
  /** Called after the post was deleted, so the list can drop it. */
  onDeleted?: (postId: string) => void;
}

export default function PostCard({ post: postProp, currentUserId, currentUser, feedMode, onDeleted }: PostCardProps) {
  const { t } = useTranslation();
  const { isAuthenticated, user: authUser } = useAuth();
  // Local copy so an edit shows at once; resets when the parent passes a new post.
  const [post, setPost] = useState<Post>(postProp);
  useEffect(() => { setPost(postProp); }, [postProp]);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const viewerId = currentUserId ?? (authUser?.id as string | undefined);
  const isAuthor = Boolean(viewerId && post.author_id === viewerId);
  const isAdmin = (authUser as { role?: string } | null)?.role === 'admin' || (currentUser as { role?: string } | null | undefined)?.role === 'admin';

  const savePost = async (changes: { content: string; image_url: string | null }) => {
    const before = post;
    const post_type = before.post_type === 'image' || before.post_type === 'text' || !before.post_type
      ? (changes.image_url ? 'image' : 'text')
      : before.post_type;
    setPost({ ...before, ...changes, post_type, edited_at: new Date().toISOString() });
    try {
      const saved = await entities.Post.update(before.id, { ...changes, post_type }) as Partial<Post> | null;
      if (saved) setPost((current) => ({ ...current, ...saved }));
      toast.success(t('postCard.updated'));
    } catch (err) {
      setPost(before);
      throw err;
    }
  };

  const deletePost = async () => {
    // Hide the card at once and bring it back if the request fails.
    setDeleting(true);
    setConfirmDelete(false);
    setDeleted(true);
    try {
      await entities.Post.delete(post.id);
      toast.success(t('postCard.deleted'));
      onDeleted?.(post.id);
    } catch {
      setDeleted(false);
      toast.error(t('postCard.deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };
  const embeddedLikedByMe = post.my_reaction !== undefined ? post.my_reaction : post.liked_by_me;
  const [myReaction, setMyReaction] = useState<Reaction | null>(post.my_reaction ?? (post.liked_by_me ? '❤️' : null));
  const liked = Boolean(myReaction);
  const [likeCount, setLikeCount] = useState<number | null>(post.like_count === null ? null : (post.like_count ?? 0));
  const [topReactions, setTopReactions] = useState<Reaction[]>(post.top_reactions ?? []);
  const [hiddenNote, setHiddenNote] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [commentCount, setCommentCount] = useState(post.comment_count ?? 0);
  const [showComments, setShowComments] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [authorProfile, setAuthorProfile] = useState<Profile | null>(null);
  const [authorBusinesses, setAuthorBusinesses] = useState<Business[]>([]);
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  // The business view shows the same full card as the business feed (site sections and spotlight).
  const [authorCard, setAuthorCard] = useState<Business | null | undefined>(undefined);
  const [viewMode, setViewMode] = useState('personal');
  const stories = useStories();
  const [flipping, setFlipping] = useState(false);
  const [currentUserData, setCurrentUserData] = useState<{ full_name?: string } | null>(null);
  const [peekOpen, setPeekOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null); // comment id
  const [showAllComments, setShowAllComments] = useState(false);
  const [commentMenuId, setCommentMenuId] = useState<string | null>(null); // emoji+action popup
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  /** Where the next page of comments starts; null when everything is loaded. */
  const [nextComments, setNextComments] = useState<Comment | null>(null);
  /** Per thread: the last reply the server sent, where its next page starts. */
  const [lastReply, setLastReply] = useState<Record<string, Comment>>({});
  /** The list being loaded: 'comments', or the id of a thread. */
  const [loadingMore, setLoadingMore] = useState<string | null>(null);
  // Controlled text for each reply input, keyed by comment id
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  // Cached profile data for comment authors (business_name + is_verified + verification_type)
  const [commentAuthorProfiles, setCommentAuthorProfiles] = useState<Record<string, { business_name?: string; is_verified?: boolean; verification_type?: string }>>({});

  useEffect(() => { if (feedMode) setViewMode(feedMode); }, [feedMode]);
  useEffect(() => { if (isAuthenticated && !currentUserData && !currentUser) auth.me().then(setCurrentUserData).catch(() => {}); }, [currentUser, currentUserData, isAuthenticated]);
  useEffect(() => {
    // Server embeds liked_by_me on feed/single payloads; per-card lookup only
    // as legacy fallback when the flag is absent.
    if (embeddedLikedByMe !== undefined) {
      setMyReaction(post.my_reaction ?? (embeddedLikedByMe ? '❤️' : null));
      return;
    }
    if (!isAuthenticated) { setMyReaction(null); return; }
    client.get(`/api/posts/${post.id}/like`)
      .then(({ data }) => setMyReaction(data.liked ? '❤️' : null))
      .catch(() => setMyReaction(null));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, embeddedLikedByMe, isAuthenticated]);
  useEffect(() => {
    if (!post.author_id) return;
    loadUserProfiles(post.author_id)
      .then((p: Profile[]) => { if (p.length) setAuthorProfile(p[0]); })
      .catch(() => {});
    loadOwnerBusinesses(post.author_id)
      .then((b: Business[]) => setAuthorBusinesses(b ?? []))
      .catch(() => {});
  }, [post.author_id]);

  useEffect(() => {
    if (viewMode !== 'business' || authorCard !== undefined || !post.author_id) return;
    let cancelled = false;
    loadOwnerFeedBusinesses(post.author_id)
      .then((entries) => { if (!cancelled) setAuthorCard((entries[0] as Business | undefined) ?? null); })
      .catch(() => { if (!cancelled) setAuthorCard(null); });
    return () => { cancelled = true; };
  }, [viewMode, authorCard, post.author_id]);

  /** Set, change or remove my reaction (null removes it). */
  const applyReaction = async (next: Reaction | null) => {
    const before = { myReaction, likeCount, topReactions };
    setMyReaction(next);
    if (likeCount !== null) setLikeCount((c) => Math.max(0, (c ?? 0) + (!before.myReaction && next ? 1 : before.myReaction && !next ? -1 : 0)));
    try {
      const summary = next ? await react(post.id, next) : await unreact(post.id);
      setMyReaction(summary.my_reaction);
      setLikeCount(summary.like_count);
      setTopReactions(summary.top_reactions);
    } catch (err) {
      setMyReaction(before.myReaction); setLikeCount(before.likeCount); setTopReactions(before.topReactions);
      toast.error(apiErrorMessage(err, t('postCard.reactionFailed')));
    }
  };
  const handleLike = () => applyReaction(myReaction ? null : '❤️');
  /** Set, change or remove my reaction on a comment or reply (null removes it). */
  const reactOnComment = async (commentId: string, next: Reaction | null) => {
    try {
      const result = await reactToComment(post.id, commentId, next);
      setComments(prev => prev.map(x => x.id === commentId ? {
        ...x,
        my_reaction: result.my_reaction,
        reaction_count: result.reaction_count,
        top_reactions: result.my_reaction ? Array.from(new Set([result.my_reaction, ...(x.top_reactions ?? [])])).slice(0, 3) as Reaction[] : x.top_reactions,
      } : x));
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save your reaction.'));
    }
  };
  const removeFromFeed = (why: 'muted' | 'blocked') => {
    setDeleted(true);
    const name = post.author_name ?? t('postMenu.thisPerson');
    if (why === 'muted') {
      toast.success(t('postCard.muted', { name }), {
        action: { label: t('postCard.undo'), onClick: () => { void setMuted(post.author_id, false).then(() => setDeleted(false)); } },
      });
    } else {
      toast.success(t('postCard.blocked', { name }));
    }
  };

  // Batch-fetch business profiles for comment authors
  const loadAuthorProfiles = (rows: Comment[]) => {
    const uniqueAuthorIds = [...new Set(rows.map(c => c.author_id).filter((id): id is string => Boolean(id)))];
    Promise.all(
      uniqueAuthorIds.map(id =>
        loadUserProfiles(id)
          .then((p: Profile[]) => ({ id, profile: p[0] ?? null }))
          .catch(() => ({ id, profile: null }))
      )
    ).then(results => {
      const map: Record<string, { business_name?: string; is_verified?: boolean; verification_type?: string }> = {};
      results.forEach(({ id, profile }) => {
        if (profile) map[id] = { business_name: (profile as any).business_name ?? undefined, is_verified: (profile as any).is_verified ?? undefined, verification_type: (profile as any).verification_type ?? undefined };
      });
      setCommentAuthorProfiles(prev => ({ ...prev, ...map }));
    }).catch(() => {});
  };

  /** Remember where the next pages start. Cursors come from server pages only, never from a comment typed here. */
  const rememberPage = (rows: Comment[]) => {
    const roots = rows.filter(c => !c.parent_id);
    setNextComments(roots.length >= COMMENTS_PAGE ? roots[roots.length - 1] : null);
    const last: Record<string, Comment> = {};
    rows.forEach(c => { if (c.parent_id) last[c.parent_id] = c; });
    setLastReply(prev => ({ ...prev, ...last }));
  };

  /** Add a page, in time order. A comment typed here may come again with a later page. */
  const mergeComments = (rows: Comment[]) => setComments(prev => {
    const fresh = new Set(rows.map(c => c.id));
    const at = (c: Comment) => new Date(c.created_at ?? 0).getTime();
    return [...prev.filter(c => !fresh.has(c.id)), ...rows].sort((x, y) => at(x) - at(y) || (x.id < y.id ? -1 : 1));
  });

  const handleLoadMoreComments = async () => {
    if (!nextComments || loadingMore) return;
    setLoadingMore('comments');
    try {
      const rows = await entities.Comment.page(post.id, { after: nextComments, limit: COMMENTS_PAGE }) as Comment[];
      mergeComments(rows);
      rememberPage(rows);
      loadAuthorProfiles(rows);
    } catch (err) { toast.error(apiErrorMessage(err, t('postCard.loadMoreFailed'))); }
    setLoadingMore(null);
  };

  const handleLoadMoreReplies = async (root: Comment) => {
    if (loadingMore) return;
    setLoadingMore(root.id);
    try {
      const rows = await entities.Comment.page(post.id, { after: lastReply[root.id], parentId: root.id, limit: COMMENTS_PAGE }) as Comment[];
      mergeComments(rows);
      if (rows.length) setLastReply(prev => ({ ...prev, [root.id]: rows[rows.length - 1] }));
      // The last page: the count is now what is on the screen (replies may have been deleted meanwhile).
      if (rows.length < COMMENTS_PAGE) {
        const known = new Set([...(repliesByParent[root.id] ?? []), ...rows].map(c => c.id));
        setComments(prev => prev.map(c => c.id === root.id ? { ...c, reply_count: known.size } : c));
      }
      loadAuthorProfiles(rows);
    } catch (err) { toast.error(apiErrorMessage(err, t('postCard.loadMoreFailed'))); }
    setLoadingMore(null);
  };

  const handleShowComments = async () => {
    if (!showComments) {
      setLoadingComments(true);
      setLastReply({});
      try {
        // Oldest first, so root comments appear in chronological order
        const rows = await entities.Comment.filter({ post_id: post.id }, 'created_at', COMMENTS_PAGE) as Comment[];
        setComments(rows);
        rememberPage(rows);
        loadAuthorProfiles(rows);
      } catch {
        setComments([]);
        setNextComments(null);
      }
      setLoadingComments(false);
      setShowAllComments(false);
      setExpandedReplies({});
    }
    setShowComments(v => !v);
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    const text = commentText.trim();
    const optimisticId = `pending-${Date.now()}`;
    const optimistic: Comment = {
      id: optimisticId,
      author_id: viewerId,
      author_name: currentUser?.full_name ?? currentUserData?.full_name ?? t('postCard.you'),
      author_avatar: undefined,
      content: text,
      created_at: new Date().toISOString(),
      parent_id: null,
      reply_count: 0,
      reaction_count: 0,
      _pending: true,
    };
    setComments(prev => [...prev, optimistic]);
    setCommentCount(count => count + 1);
    setCommentText('');
    setShowAllComments(true);
    try {
      const c = await entities.Comment.create({ post_id: post.id, content: text });
      setComments(prev => prev.map(x => x.id === optimisticId ? { ...c, _pending: false } : x));
      // Seed profile cache for the current user if not already present — read state
      // directly from the closure to avoid side effects inside a state updater.
      if (viewerId && !commentAuthorProfiles[viewerId]) {
        loadUserProfiles(viewerId)
          .then((p: Profile[]) => {
            if (p[0]) setCommentAuthorProfiles(m => ({ ...m, [viewerId]: { business_name: (p[0] as any).business_name ?? undefined, is_verified: (p[0] as any).is_verified ?? undefined, verification_type: (p[0] as any).verification_type ?? undefined } }));
          })
          .catch(() => {});
      }
    } catch (err) {
      setComments(prev => prev.filter(x => x.id !== optimisticId));
      setCommentCount(count => Math.max(0, count - 1));
      setCommentText(text);
      toast.error(apiErrorMessage(err, t('postCard.commentFailed')));
    }
  };

  const handleAddReply = async (parent: Comment, value: string) => {
    const content = value.trim();
    if (!content) return;
    // Optimistic reply entry
    const optimisticId = `pending-reply-${Date.now()}`;
    const optimistic: Comment = {
      id: optimisticId,
      author_id: viewerId,
      author_name: currentUser?.full_name ?? currentUserData?.full_name ?? t('postCard.you'),
      author_avatar: undefined,
      content,
      created_at: new Date().toISOString(),
      parent_id: parent.id,
      reply_count: 0,
      reaction_count: 0,
      _pending: true,
    };
    setComments(prev => [...prev, optimistic]);
    setCommentCount(count => count + 1);
    setComments(prev => prev.map(c =>
      c.id === parent.id ? { ...c, reply_count: (c.reply_count ?? 0) + 1 } : c
    ));
    setExpandedReplies(prev => ({ ...prev, [parent.id]: true }));
    setReplyingTo(null);
    try {
      const reply = await entities.Comment.create({
        post_id: post.id,
        parent_id: parent.id,
        content,
      }) as Comment;
      setComments(prev => prev.map(x => x.id === optimisticId ? { ...reply, _pending: false } : x));
      // Seed profile cache for the reply author if not already present — read state
      // directly from the closure to avoid side effects inside a state updater.
      const authorId = (reply as Comment).author_id;
      if (authorId && !commentAuthorProfiles[authorId]) {
        loadUserProfiles(authorId)
          .then((p: Profile[]) => {
            if (p[0]) setCommentAuthorProfiles(m => ({ ...m, [authorId]: { business_name: (p[0] as any).business_name ?? undefined, is_verified: (p[0] as any).is_verified ?? undefined, verification_type: (p[0] as any).verification_type ?? undefined } }));
          })
          .catch(() => {});
      }
      // Reply succeeded — signal success so the caller can clear the draft
      return true;
    } catch (err) {
      // Roll back the optimistic entry
      setComments(prev => prev.filter(x => x.id !== optimisticId));
      setCommentCount(count => Math.max(0, count - 1));
      setComments(prev => prev.map(c =>
        c.id === parent.id ? { ...c, reply_count: Math.max(0, (c.reply_count ?? 1) - 1) } : c
      ));
      toast.error(apiErrorMessage(err, t('postCard.replyFailed')));
      return false;
    }
  };

  const handleDeleteComment = async (commentId: string, parentId?: string | null) => {
    try {
      await client.delete(`/api/posts/${post.id}/comments/${commentId}`);
      // Remove the comment and all its replies from local state
      const toRemove = new Set([commentId]);
      comments.forEach(c => { if (c.parent_id === commentId) toRemove.add(c.id); });
      setComments(prev => prev.filter(c => !toRemove.has(c.id)));
      setCommentCount(count => Math.max(0, count - toRemove.size));
      // Update parent reply_count if this was a reply
      if (parentId) {
        setComments(prev => prev.map(c =>
          c.id === parentId ? { ...c, reply_count: Math.max(0, (c.reply_count ?? 1) - 1) } : c
        ));
      }
    } catch { /* ignore */ }
  };

  const rootComments = comments.filter(comment => !comment.parent_id);
  const repliesByParent = comments.reduce<Record<string, Comment[]>>((groups, comment) => {
    if (comment.parent_id) (groups[comment.parent_id] ??= []).push(comment);
    return groups;
  }, {});

  const handleViewChange = (v: string) => {
    if (v === viewMode) return;
    setFlipping(true);
    setTimeout(() => { setViewMode(v); setFlipping(false); }, 220);
  };

  const primaryBiz = authorBusinesses[0] ?? null;
  const themeColor = (primaryBiz?.business_theme_color as string | undefined) ?? '#2563EB';
  const variant = detectVariant(post);
  const isPromo = variant === 'promo';

  // Ticker display logic:
  // - ticker_type 'none' with empty ticker_text = never touched, skip auto-gen
  // - ticker_type 'none' with ticker_text set = user explicitly turned off, hide
  // - ticker_type null/undefined = not configured, auto-generate from business contact info
  // - ticker_type 'auto' = auto-generate from ticker_text or business contact info
  // - any other type = show ticker_text directly
  const rawTickerType = (authorProfile?.ticker_type as string | undefined);
  const profileTickerText = (authorProfile?.ticker_text as string | undefined)?.trim();

  // Resolve effective type: null means "not configured" → auto-generate
  const tickerType = rawTickerType === 'none'
    ? 'none'
    : rawTickerType || 'auto';   // null/undefined → treat as 'auto'

  const tickerText = (() => {
    if (tickerType === 'none') return undefined;
    // Use explicitly set text first
    if (profileTickerText) return profileTickerText;
    // Auto-generate from business contact info — check direct columns first
    const phone   = (primaryBiz?.business_contact_phone as string | undefined)?.trim();
    const email   = (primaryBiz?.business_contact_email as string | undefined)?.trim();
    const address = (primaryBiz?.business_address       as string | undefined)?.trim();
    const bizName = (primaryBiz?.business_name          as string | undefined)?.trim();
    if (phone)   return `📞 ${phone}  ·  ${bizName ?? ''}`;
    if (email)   return `✉️ ${email}`;
    if (address) return `📍 ${address}`;
    // Fallback: read from the contact section inside business_sections JSON
    try {
      const sectionsRaw = primaryBiz?.business_sections as string | undefined;
      if (sectionsRaw) {
        const parsed: Array<Record<string, unknown>> = JSON.parse(sectionsRaw);
        const contact = parsed.find(s => s.type === 'contact');
        if (contact) {
          const p = (contact.phone    as string | undefined)?.trim();
          const e = (contact.email    as string | undefined)?.trim();
          const a = (contact.location as string | undefined)?.trim();
          if (p) return `📞 ${p}  ·  ${bizName ?? ''}`;
          if (e) return `✉️ ${e}`;
          if (a) return `📍 ${a}`;
        }
      }
    } catch { /* ignore JSON parse errors */ }
    return undefined;
  })();

  type BadgeEntry = { Icon: React.ComponentType<{ className?: string }> ; label: string; cls: string };
  const VBADGE: Partial<Record<Variant, BadgeEntry>> = {
    promo:    { Icon: Tag as React.ComponentType<{ className?: string }>,          label: t('postCard.badgePromo'),    cls: 'bg-destructive-subtle text-destructive' },
    event:    { Icon: CalendarDays as React.ComponentType<{ className?: string }>, label: t('postCard.badgeEvent'),    cls: 'bg-success-subtle text-success' },
    location: { Icon: MapPin as React.ComponentType<{ className?: string }>,       label: t('postCard.badgeLocation'), cls: 'bg-primary-subtle text-primary' },
    poll:     { Icon: BarChart2 as React.ComponentType<{ className?: string }>,    label: t('postCard.badgePoll'),     cls: 'bg-brand-secondary-subtle text-brand-secondary' },
    image:    { Icon: Newspaper as React.ComponentType<{ className?: string }>,    label: t('postCard.badgePhoto'),    cls: 'bg-secondary text-muted-foreground' },
  };
  const vb = VBADGE[variant] ?? null;

  if (deleted) return null;
  if (hiddenNote) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/50 bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">{t('postCard.hiddenNote')}</span>
        <button type="button" onClick={() => { void unhidePost(post.id).then(() => setHiddenNote(false)).catch(() => toast.error(t('postCard.undoFailed'))); }}
          className="min-h-9 rounded-full px-3 font-semibold text-primary hover:bg-secondary">{t('postCard.undo')}</button>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden hover:shadow-sm transition-shadow">
      {viewerOpen && post.image_url && (
        <PhotoViewer
          photos={[{ src: post.image_url, alt: post.content ? post.content.slice(0, 120) : t('editPost.photo') }]}
          author={post.author_name}
          caption={post.content}
          onClose={() => setViewerOpen(false)}
          footer={
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleLike} aria-pressed={liked} aria-label={`${liked ? 'Unlike' : 'Like'} photo`}
                className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${liked ? 'bg-destructive text-white' : 'bg-white/15 text-white'}`}>
                <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" /> {likeCount}
              </button>
              {viewMode === 'personal' && (
                <button type="button" onClick={() => { setViewerOpen(false); if (!showComments) void handleShowComments(); }} aria-label={t('postCard.commentsCount', { count: commentCount })}
                  className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold text-white">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> {commentCount}
                </button>
              )}
            </div>
          }
        />
      )}
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        {/* Stories on the picture (DECISIONS 2026-12-25): the person's in the personal view,
            their business's in the business view. With a story the picture opens it; the name
            still links to the profile. */}
        {(() => {
          const avatar = (
            <SafeAvatar
              src={(post.author_avatar || authorProfile?.avatar_url) as string | undefined}
              alt={`${post.author_name ?? 'User'} avatar`}
              className="w-full h-full object-cover"
              fallback={post.author_name?.charAt(0) ?? '?'}
            />
          );
          const storyGroup = viewMode === 'business'
            ? (stories?.forBusiness(authorCard?.id as string | undefined) ?? stories?.forOwnerBusiness(post.author_id) ?? null)
            : (stories?.forUser(post.author_id) ?? null);
          const link = (
            <Link
              href={`/profile/${post.author_id}?view=${viewMode === 'business' ? 'business' : 'personal'}`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 overflow-hidden bg-primary"
              aria-label={t('postCard.viewProfile', { name: post.author_name ?? t('postCard.user') })}
            >
              {avatar}
            </Link>
          );
          return (
            <StoryRing group={storyGroup} name={post.author_name ?? t('postCard.user')} fallback={link}>
              <span className="flex w-9 h-9 rounded-full overflow-hidden bg-primary items-center justify-center text-white font-semibold text-sm">{avatar}</span>
            </StoryRing>
          );
        })()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link href={`/profile/${post.author_id}?view=${viewMode === 'business' ? 'business' : 'personal'}`} className="inline-block min-h-6 min-w-6 max-w-full truncate text-sm leading-6 font-semibold hover:underline">
              {post.author_name ?? t('postCard.unknown')}
            </Link>
            {authorProfile?.is_verified && (
              <VerifiedBadge type={authorProfile.verification_type as VerificationType} size="sm" />
            )}
            {viewMode === 'personal' && <UserIcon className="w-3 h-3 text-primary shrink-0" />}
            {viewMode === 'business' && <Store className="w-3 h-3 text-primary shrink-0" />}
            {vb && viewMode === 'personal' && (() => {
              const Icon = vb.Icon;
              return (
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full flex items-center gap-0.5 ${vb.cls}`}>
                  <Icon className="w-2.5 h-2.5" />
                  {vb.label}
                </span>
              );
            })()}
          </div>
          {viewMode === 'personal' && authorBusinesses.length > 0 && (
            <div className="flex gap-1 flex-wrap mt-0.5">
              {authorBusinesses.slice(0, 2).map((b, idx) => (
                <React.Fragment key={b.id}>
                  {idx > 0 && (
                    <span className="text-muted-foreground text-[10px] select-none" aria-hidden="true">|</span>
                  )}
                  <Link
                    href={
                      (b.business_slug ?? (b as { slug?: string }).slug)
                        ? `/showroom/${b.business_slug ?? (b as { slug?: string }).slug}`
                        : `/profile/${post.author_id}?view=business&business=${encodeURIComponent(String(b.id))}`
                    }
                    className="min-h-6 min-w-6 text-[10px] text-muted-foreground font-medium hover:text-primary hover:underline flex items-center gap-0.5"
                  >
                    <Store className="w-2.5 h-2.5 text-primary" />{b.business_name}
                  </Link>
                </React.Fragment>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {viewMode === 'business' ? t('feed.businessShowroom') : fromNow(post.created_at)}
            {viewMode !== 'business' && post.edited_at && (
              <span title={t('postCard.editedWhen', { when: fromNow(post.edited_at) })}> · {t('postCard.edited')}</span>
            )}
          </p>
        </div>
        {/* Profile Peek button */}
        <button
          onClick={() => setPeekOpen(true)}
          className="p-1.5 rounded-full hover:bg-secondary transition-colors shrink-0"
          aria-label={t('postCard.profilePeek', { name: post.author_name ?? t('postCard.user') })}
        >
          <Maximize2 className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        </button>
        <PostCardMenu
          currentView={viewMode}
          onSelect={handleViewChange}
        />
      </div>

      {/* Body */}
      <div className={`transition-all duration-300 ${flipping ? 'opacity-0 scale-95' : 'opacity-100 scale-100'}`}>
        {viewMode === 'personal' ? (
          <>
            {variant === 'image'    && <ImagePost    post={post} onOpen={() => setViewerOpen(true)} />}
            {variant === 'promo'    && <PromoPost    post={post} themeColor={themeColor} primaryBiz={primaryBiz} onOpen={() => setViewerOpen(true)} />}
            {variant === 'event'    && <EventPost    post={post} onOpen={() => setViewerOpen(true)} />}
            {variant === 'location' && <LocationPost post={post} />}
            {variant === 'poll'     && <PollPost     post={post} />}
            {variant === 'text'     && <TextPost     post={post} isPromo={isPromo} themeColor={themeColor} primaryBiz={primaryBiz} />}
            {post.link_url?.startsWith('/') && !post.link_url.startsWith('//') && (
              <div className="px-4 pb-3">
                <Link href={post.link_url} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                  <Store className="w-4 h-4" /> Visit site
                </Link>
              </div>
            )}
          </>
        ) : (() => {
          const biz = authorCard ?? (authorCard === null ? authorBusinesses[0] : undefined);
          if (!biz || !authorProfile) {
            return (
              <div className="px-4 py-6 text-center">
                <Store className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t('feed.loadingShowroom')}</p>
              </div>
            );
          }
          return (
            <BusinessFeedCard
              biz={biz}
              ownerName={post.author_name}
              ownerAvatarUrl={post.author_avatar}
              ownerIsVerified={authorProfile?.is_verified ?? false}
              viewer={viewerId ? { id: viewerId } : null}
            />
          );
        })()}
      </div>

      {/* Actions */}
      {viewMode === 'personal' && (
        <div className="flex items-center gap-1 px-4 pb-3 pt-1">
          <ReactButton
            current={myReaction}
            onPick={(r) => { void applyReaction(r); }}
            label={`React to ${post.author_name ?? 'this'}’s post`}
          />
          {(topReactions.length > 0 || (likeCount ?? 0) > 0) && (
            <button
              type="button"
              onClick={() => setReactionsOpen(true)}
              aria-label={likeCount === null ? t('postCard.seeReactions') : t('postCard.seeWhoReacted', { count: likeCount })}
              className="post-action-btn -ml-1 flex items-center gap-1 rounded-full px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
            >
              <span aria-hidden="true" className="flex -space-x-1 text-sm">{topReactions.map((r) => <span key={r}>{r}</span>)}</span>
              {likeCount !== null && <span className="font-medium">{likeCount}</span>}
            </button>
          )}
          <button
            onClick={handleShowComments}
            aria-label={showComments ? t('postCard.hideComments', { count: commentCount }) : t('postCard.viewComments', { count: commentCount })}
            aria-expanded={showComments}
            className="post-action-btn flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm text-muted-foreground hover:bg-secondary transition-all"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span className="font-medium">{commentCount}</span>
          </button>
          <ShareButton
            title={`${post.author_name ?? 'Nodbusiness'} on Nodbusiness`}
            text={(post.content ?? '').slice(0, 100)}
            url={postLink(post.id)}
            label=""
          />
          <BookmarkButton
            targetId={post.id}
            targetType="post"
            itemData={{
              title: post.content?.slice(0, 100),
              thumbnailUrl: post.image_url ?? undefined,
            }}
            className="p-1.5"
          />
          <PostMoreMenu
            post={post}
            isAuthor={isAuthor}
            isAdmin={isAdmin}
            signedIn={Boolean(viewerId)}
            onReply={() => { if (!showComments) void handleShowComments(); setTimeout(() => document.getElementById(`comment-input-${post.id}`)?.focus(), 150); }}
            onEdit={isAuthor ? () => setEditOpen(true) : undefined}
            onDelete={isAuthor || isAdmin ? () => setConfirmDelete(true) : undefined}
            onHidden={() => setHiddenNote(true)}
            onRemoved={removeFromFeed}
            onSettings={(changes) => {
              setPost((p) => ({ ...p, ...changes }));
              if (changes.hide_like_count === false && likeCount === null) setLikeCount(0);
            }}
          />
          <WhoReactedDialog postId={post.id} open={reactionsOpen} onOpenChange={setReactionsOpen} />
        </div>
      )}

      {/* Ticker */}
      {viewMode === 'personal' && tickerText && tickerType !== 'none' && (
        <TickerBar text={tickerText} type={tickerType} />
      )}

      {/* Comments */}
      {showComments && viewMode === 'personal' && (
        <div className="border-t border-border/50 px-4 py-3">
          {post.comment_policy === 'off' && !isAuthor ? (
            <p className="mb-3 rounded-xl bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">{t('postCard.commentsOff')}</p>
          ) : (
          <div className="flex gap-2 mb-3 items-center">
            <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-semibold shrink-0" aria-hidden="true">
              {currentUser?.full_name?.charAt(0) ?? '?'}
            </div>
            <input
              id={`comment-input-${post.id}`}
              ref={commentInputRef}
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleAddComment()}
              placeholder={t('feed.postComment')}
              aria-label={t('feed.postComment')}
              maxLength={500}
              className="flex-1 min-w-0 text-sm bg-secondary/50 rounded-full px-4 py-2 outline-none focus:ring-1 focus:ring-primary/30"
            />
            <EmojiInsertButton value={commentText} inputRef={commentInputRef} placement="above"
              onChange={(next) => setCommentText(next.slice(0, 500))} />
            {commentText.length > 0 && (
              <span
                className={`text-[11px] shrink-0 tabular-nums ${commentText.length > 200 ? 'text-primary' : 'text-muted-foreground'}`}
                aria-live="polite"
                aria-label={`${commentText.length} of 500 characters`}
              >
                {commentText.length}/500
              </span>
            )}
            <button
              onClick={handleAddComment}
              disabled={!commentText.trim()}
              aria-label={t('postCard.sendComment')}
              className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-primary text-white disabled:opacity-40 transition-opacity"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>
          )}

          {loadingComments ? (
            <div className="flex justify-center py-2">
              <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {/* Show 3 root comments by default, rest on demand */}
              <div className="space-y-2">
                {(showAllComments ? rootComments : rootComments.slice(0, 3)).map(c => (
                  <div key={c.id} className={`space-y-1.5 ${c._pending ? 'opacity-60' : ''}`}>
                    <div className="flex gap-2 group">
                      {/* Avatar — clickable link to commenter's profile */}
                      {c.author_id ? (
                        <Link
                          href={`/profile/${c.author_id}`}
                          className="relative w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden"
                          aria-label={t('postCard.viewProfile', { name: c.author_name ?? t('postCard.user') })}
                        >
                          <SafeAvatar
                            src={(c as any).author_avatar}
                            alt={`${c.author_name ?? 'User'} avatar`}
                            className="w-full h-full object-cover rounded-full"
                            fallback={c.author_name?.charAt(0) ?? '?'}
                          />
                        </Link>
                      ) : (
                        <span className="relative w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden">
                          <SafeAvatar
                            src={(c as any).author_avatar}
                            alt={`${c.author_name ?? 'User'} avatar`}
                            className="w-full h-full object-cover rounded-full"
                            fallback={c.author_name?.charAt(0) ?? '?'}
                          />
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <div
                          className="bg-secondary/60 dark:bg-secondary/40 rounded-2xl px-3 py-2 select-none"
                          onContextMenu={e => { e.preventDefault(); setCommentMenuId(commentMenuId === c.id ? null : c.id); }}
                        >
                          <div className="flex items-center gap-1 flex-wrap">
                            {c.author_id ? (
                              <Link
                                href={`/profile/${c.author_id}`}
                                className="text-xs font-semibold hover:underline"
                              >
                                {c.author_name ?? t('postCard.unknown')}
                              </Link>
                            ) : (
                              <span className="text-xs font-semibold">{c.author_name ?? t('postCard.unknown')}</span>
                            )}
                            {commentAuthorProfiles[c.author_id ?? '']?.is_verified && (
                              <VerifiedBadge type={commentAuthorProfiles[c.author_id ?? '']?.verification_type as VerificationType} size="sm" />
                            )}
                          </div>
                          {commentAuthorProfiles[c.author_id ?? '']?.business_name && (
                            <p className="text-[10px] text-muted-foreground flex items-center gap-0.5 mt-0.5">
                              <Store className="w-2.5 h-2.5 text-primary shrink-0" />
                              {commentAuthorProfiles[c.author_id ?? ''].business_name}
                            </p>
                          )}
                          {editingCommentId === c.id ? (
                            <CommentEditor initial={c.content ?? ''} onCancel={() => setEditingCommentId(null)}
                              onSave={async (text) => {
                                const updated = await editComment(post.id, c.id, text);
                                setComments(prev => prev.map(x => x.id === c.id ? { ...x, content: updated.content, edited_at: updated.edited_at } : x));
                                setEditingCommentId(null);
                              }} />
                          ) : (
                            <p className="text-sm leading-relaxed">{c.content}{c.edited_at && <span className="ml-1 text-[11px] text-muted-foreground">(edited)</span>}</p>
                          )}
                        </div>
                        {/* Reaction bubble */}
                        {(c.reaction_count ?? 0) > 0 && (
                          <span className="ml-2 -mt-1 inline-flex items-center gap-0.5 rounded-full border border-border bg-card px-1.5 text-[11px]" aria-label={`${c.reaction_count} reactions`}>
                            <span aria-hidden="true">{(c.top_reactions ?? [c.my_reaction]).filter(Boolean).slice(0, 3).join('')}</span>{c.reaction_count}
                          </span>
                        )}
                        {/* Action row */}
                        <div className="flex items-center gap-3 mt-1 ml-1 text-[11px] text-muted-foreground">
                          {/* Reaction: hover or click pops the emojis up (owner, 17 Nov 2026) */}
                          {viewerId && (
                            <ReactButton size="comment" current={c.my_reaction ?? null} count={c.reaction_count ?? 0}
                              label={`React to ${c.author_name ?? 'this'}’s comment`}
                              onPick={(r) => { void reactOnComment(c.id, r); }} />
                          )}
                          {/* Reply */}
                          <button onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                            className="hover:text-primary flex items-center gap-0.5 transition-colors">
                            <Reply className="w-3 h-3" />
                            {t('common.reply')}
                          </button>
                          {/* Timestamp */}
                          {c.created_at && (
                            <span className="text-[11px] text-muted-foreground">{fromNow(c.created_at)}</span>
                          )}
                          {/* ⋯ menu */}
                          <CommentMenu
                            comment={c}
                            postId={post.id}
                            viewerId={viewerId}
                            isPostAuthor={isAuthor}
                            isAdmin={isAdmin}
                            open={commentMenuId === c.id}
                            onOpenChange={(open) => setCommentMenuId(open ? c.id : null)}
                            onReply={() => setReplyingTo(c.id)}
                            onEdit={() => setEditingCommentId(c.id)}
                            onDelete={() => handleDeleteComment(c.id, null)}
                            onAuthorHidden={(authorId) => setComments(prev => prev.filter(x => x.author_id !== authorId))}
                          />
                        </div>
                        {/* Controlled reply input */}
                        {replyingTo === c.id && (
                          <div className="flex gap-1.5 mt-1.5 ml-2">
                            <input
                              autoFocus
                              value={replyTexts[c.id] ?? ''}
                              onChange={e => setReplyTexts(prev => ({ ...prev, [c.id]: e.target.value }))}
                              placeholder={t('feed.replyTo', { name: c.author_name })}
                              aria-label={t('feed.replyTo', { name: c.author_name })}
                              maxLength={500}
                              className="flex-1 text-xs bg-secondary/50 rounded-full px-3 py-1.5 outline-none focus:ring-1 focus:ring-primary/30"
                              onKeyDown={async e => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  const val = replyTexts[c.id]?.trim();
                                  if (!val) return;
                                  const ok = await handleAddReply(c, val);
                                  if (ok) setReplyTexts(prev => ({ ...prev, [c.id]: '' }));
                                }
                                if (e.key === 'Escape') { setReplyingTo(null); setReplyTexts(prev => ({ ...prev, [c.id]: '' })); }
                              }}
                            />
                            {(replyTexts[c.id]?.length ?? 0) > 0 && (
                              <span
                                className={`text-[11px] shrink-0 self-center tabular-nums ${(replyTexts[c.id]?.length ?? 0) > 200 ? 'text-primary' : 'text-muted-foreground'}`}
                                aria-live="polite"
                                aria-label={`${replyTexts[c.id]?.length ?? 0} of 500 characters`}
                              >
                                {replyTexts[c.id]?.length ?? 0}/500
                              </span>
                            )}
                            <button
                              onClick={async () => {
                                const val = replyTexts[c.id]?.trim();
                                if (!val) return;
                                const ok = await handleAddReply(c, val);
                                if (ok) setReplyTexts(prev => ({ ...prev, [c.id]: '' }));
                              }}
                              className="shrink-0 w-7 h-7 flex items-center justify-center rounded-full bg-primary text-white text-xs"
                              aria-label={t('postCard.sendReply')}
                            >↑</button>
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Replies section */}
                    {((c.reply_count ?? 0) > 0 || (repliesByParent[c.id]?.length ?? 0) > 0) && (
                      <div className="ml-9 pt-0.5">
                        <button
                          onClick={() => setExpandedReplies(prev => ({ ...prev, [c.id]: !prev[c.id] }))}
                          className="text-[11px] font-medium text-primary hover:text-primary flex items-center gap-0.5"
                        >
                          {expandedReplies[c.id]
                            ? <><ChevronUp className="w-3 h-3" /> {t('postCard.hideReplies')}</>
                            : <><ChevronDown className="w-3 h-3" /> {t('postCard.viewReplies', { count: Math.max(repliesByParent[c.id]?.length ?? 0, c.reply_count ?? 0) })}</>
                          }
                        </button>
                        <div
                          className="overflow-hidden transition-[max-height] duration-200 ease-in-out"
                          style={{ maxHeight: expandedReplies[c.id] ? 'none' : '0px' }}
                        >
                          <div className="mt-2 space-y-2 border-l-2 border-primary/30 pl-3">
                            {(repliesByParent[c.id] ?? []).map(reply => (
                                <div key={reply.id} className="flex gap-2 group">
                                  {reply.author_id ? (
                                    <Link
                                      href={`/profile/${reply.author_id}`}
                                      className="relative w-6 h-6 rounded-full bg-secondary shrink-0 overflow-hidden text-[10px] font-semibold flex items-center justify-center"
                                      aria-label={t('postCard.viewProfile', { name: reply.author_name ?? t('postCard.user') })}
                                    >
                                      <SafeAvatar src={(reply as any).author_avatar} alt={`${reply.author_name ?? 'User'} avatar`} className="w-full h-full object-cover" fallback={reply.author_name?.charAt(0) ?? '?'} />
                                    </Link>
                                  ) : (
                                    <span className="relative w-6 h-6 rounded-full bg-secondary shrink-0 overflow-hidden text-[10px] font-semibold flex items-center justify-center">
                                      <SafeAvatar src={(reply as any).author_avatar} alt={`${reply.author_name ?? 'User'} avatar`} className="w-full h-full object-cover" fallback={reply.author_name?.charAt(0) ?? '?'} />
                                    </span>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <div className="rounded-2xl bg-primary-subtle/70 px-3 py-2">
                                      <div className="flex items-center gap-1 flex-wrap">
                                        {reply.author_id ? (
                                          <Link
                                            href={`/profile/${reply.author_id}`}
                                            className="text-xs font-semibold hover:underline"
                                          >
                                            {reply.author_name ?? t('postCard.unknown')}
                                          </Link>
                                        ) : (
                                          <span className="text-xs font-semibold">{reply.author_name ?? t('postCard.unknown')}</span>
                                        )}
                                        {commentAuthorProfiles[reply.author_id ?? '']?.is_verified && (
                                          <VerifiedBadge type={commentAuthorProfiles[reply.author_id ?? '']?.verification_type as VerificationType} size="sm" />
                                        )}
                                      </div>
                                      {commentAuthorProfiles[reply.author_id ?? '']?.business_name && (
                                        <p className="text-[10px] text-muted-foreground flex items-center gap-0.5 mt-0.5">
                                          <Store className="w-2.5 h-2.5 text-primary shrink-0" />
                                          {commentAuthorProfiles[reply.author_id ?? ''].business_name}
                                        </p>
                                      )}
                                      {editingCommentId === reply.id ? (
                                        <CommentEditor initial={reply.content ?? ''} onCancel={() => setEditingCommentId(null)}
                                          onSave={async (text) => {
                                            const updated = await editComment(post.id, reply.id, text);
                                            setComments(prev => prev.map(x => x.id === reply.id ? { ...x, content: updated.content, edited_at: updated.edited_at } : x));
                                            setEditingCommentId(null);
                                          }} />
                                      ) : (
                                        <p className="text-sm leading-relaxed">{reply.content}{reply.edited_at && <span className="ml-1 text-[11px] text-muted-foreground">(edited)</span>}</p>
                                      )}
                                    </div>
                                    {/* Reaction bubble on reply */}
                                    {(reply.reaction_count ?? 0) > 0 && (
                                      <span className="ml-1 inline-flex items-center gap-0.5 rounded-full border border-border bg-card px-1.5 text-[11px]" aria-label={`${reply.reaction_count} reactions`}>
                                        <span aria-hidden="true">{(reply.top_reactions ?? [reply.my_reaction]).filter(Boolean).slice(0, 3).join('')}</span>{reply.reaction_count}
                                      </span>
                                    )}
                                    {/* Reply action row */}
                                    <div className="ml-1 mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                                      {/* Reaction on reply */}
                                      {viewerId && (
                                        <ReactButton size="comment" current={reply.my_reaction ?? null} count={reply.reaction_count ?? 0}
                                          label={`React to ${reply.author_name ?? 'this'}’s reply`}
                                          onPick={(r) => { void reactOnComment(reply.id, r); }} />
                                      )}
                                      {/* Reply */}
                                      <button onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                                        className="hover:text-primary flex items-center gap-0.5 transition-colors">
                                        <Reply className="w-3 h-3" />
                                        {t('common.reply')}
                                      </button>
                                      {/* Timestamp */}
                                      {reply.created_at && (
                                        <span>{fromNow(reply.created_at)}</span>
                                      )}
                                      <CommentMenu
                                        comment={reply}
                                        postId={post.id}
                                        viewerId={viewerId}
                                        isPostAuthor={isAuthor}
                                        isAdmin={isAdmin}
                                        open={commentMenuId === reply.id}
                                        onOpenChange={(open) => setCommentMenuId(open ? reply.id : null)}
                                        onReply={() => setReplyingTo(c.id)}
                                        onEdit={() => setEditingCommentId(reply.id)}
                                        onDelete={() => handleDeleteComment(reply.id, c.id)}
                                        onAuthorHidden={(authorId) => setComments(prev => prev.filter(x => x.author_id !== authorId))}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {expandedReplies[c.id] && (c.reply_count ?? 0) > (repliesByParent[c.id]?.length ?? 0) && (
                                <button type="button" onClick={() => handleLoadMoreReplies(c)} disabled={loadingMore !== null}
                                  className="min-h-6 text-[11px] font-medium text-primary hover:underline disabled:opacity-60">
                                  {t('postCard.showMoreReplies')}
                                </button>
                              )}
                            </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {rootComments.length > 3 && (
                <button onClick={() => setShowAllComments(v => !v)}
                  className="mt-2 text-xs text-primary hover:underline flex items-center gap-1 font-medium">
                  {showAllComments
                    ? <><ChevronUp className="w-3 h-3" /> {t('feed.hideComments')}</>
                    : <><ChevronDown className="w-3 h-3" /> {t('feed.viewMoreComments', { count: rootComments.length - 3 })}</>
                  }
                </button>
              )}
              {showAllComments && nextComments && (
                <button type="button" onClick={handleLoadMoreComments} disabled={loadingMore !== null}
                  className="mt-2 block min-h-6 text-xs text-primary hover:underline font-medium disabled:opacity-60">
                  {t('postCard.loadMoreComments')}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Profile Peek — inline overlay, covers only this card */}
      <AnimatePresence>
        {peekOpen && (
          <ProfilePeek
            authorId={post.author_id}
            authorName={post.author_name}
            authorAvatar={post.author_avatar}
            initialView={viewMode as 'personal' | 'business'}
            onClose={() => setPeekOpen(false)}
          />
        )}
      </AnimatePresence>

      {isAuthor && (
        <EditPostDialog open={editOpen} post={post} onOpenChange={setEditOpen} onSave={savePost} />
      )}
      <AlertDialog open={confirmDelete} onOpenChange={(open: boolean) => { if (!deleting) setConfirmDelete(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader className="">
            <AlertDialogTitle>{t('postCard.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('postCard.deleteBody')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="">
            <AlertDialogCancel disabled={deleting}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e: React.MouseEvent) => { e.preventDefault(); void deletePost(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
