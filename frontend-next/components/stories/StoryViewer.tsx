'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import client from '@/lib/api/client';
import { X, Clock, Heart, MessageCircle, Send } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { resolveMediaUrl } from '@/lib/media';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';

/**
 * The full-screen story viewer: progress bars, five seconds a story, tap left/right, a heart,
 * replies. Moved out of views/Stories.tsx (25 Dec 2026) so a story opens from any profile
 * picture (DECISIONS 2026-12-25, "Stories on profile pictures"). Behaviour unchanged.
 */
const STORY_DURATION_MS = 5000; // 5 seconds per story

export interface Story {
  id: string;
  user_id: string;
  media_url: string;
  media_type: string;
  caption?: string;
  display_name?: string;
  avatar_url?: string;
  expires_at?: string;
  reaction_count?: number;
  comment_count?: number;
  reacted?: boolean;
  business_id?: string | null;
  business_name?: string | null;
  business_logo_url?: string | null;
}

export interface StoryGroup {
  /** `user:<id>` for a person's stories, `business:<id>` for a business's. */
  key: string;
  user_id: string;
  business_id?: string | null;
  display_name?: string;
  avatar_url?: string;
  stories: Story[];
}

interface ViewingState {
  userStories: Story[];
  index: number;
  group: StoryGroup;
}

// Returns "Xh" or "Xm" remaining until expires_at
export function expiryLabel(expiresAt?: string): string | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h`;
}

export default function StoryViewer({ group, onClose }: { group: StoryGroup; onClose: () => void }) {
  const [viewing, setViewing] = useState<ViewingState | null>(() => ({ userStories: group.stories, index: 0, group }));
  const [progress, setProgress] = useState(0); // 0-100
  const [mediaFailed, setMediaFailed] = useState(false);
  const [storyCommentsOpen, setStoryCommentsOpen] = useState(false);
  const [storyComments, setStoryComments] = useState<Array<{ id: string; author_name?: string; content: string }>>([]);
  const [storyReply, setStoryReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  // Guests may watch business stories; views, hearts and replies need an account (the API answers 401).
  const { user } = useAuth();
  const signedIn = Boolean(user);
  const recordView = useCallback((id: string) => { if (signedIn) client.post(`/api/stories/${id}/view`).catch(() => {}); }, [signedIn]);

  // A new group (another picture tapped while open) starts from its first story; record the view.
  const shownGroup = useRef(group);
  useEffect(() => {
    if (shownGroup.current !== group) { shownGroup.current = group; setViewing({ userStories: group.stories, index: 0, group }); }
    if (group.stories[0]) recordView(group.stories[0].id);
  }, [group, recordView]);

  // Auto-advance timer
  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setProgress(0);
    startTimeRef.current = Date.now();
    const TICK = 50;
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min((elapsed / STORY_DURATION_MS) * 100, 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(timerRef.current!);
        timerRef.current = null;
        // advance to next
        setViewing(prev => {
          if (!prev) return null;
          if (prev.index < prev.userStories.length - 1) {
            const idx = prev.index + 1;
            recordView(prev.userStories[idx].id);
            return { ...prev, index: idx };
          }
          return null; // close viewer
        });
      }
    }, TICK);
  }, [recordView]);

  // Restart timer whenever story index changes
  useEffect(() => {
    if (viewing && !storyCommentsOpen) {
      startTimer();
    } else {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      setProgress(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [startTimer, viewing, storyCommentsOpen]);

  const nextStory = () => {
    if (!viewing) return;
    if (viewing.index < viewing.userStories.length - 1) {
      const idx = viewing.index + 1;
      recordView(viewing.userStories[idx].id);
      setViewing({ ...viewing, index: idx });
    } else {
      setViewing(null);
    }
  };

  const prevStory = () => {
    if (viewing && viewing.index > 0) {
      setViewing({ ...viewing, index: viewing.index - 1 });
    }
  };

  const active = viewing ? viewing.userStories[viewing.index] : null;
  const storyExpiry = active?.expires_at ? expiryLabel(active.expires_at) : null;

  useEffect(() => {
    setMediaFailed(false);
    setStoryCommentsOpen(false);
    setStoryComments([]);
    setStoryReply('');
  }, [active?.id]);

  const toggleReaction = async () => {
    if (!active) return;
    const wasReacted = Boolean(active.reacted);
    setViewing(prev => prev ? {
      ...prev,
      userStories: prev.userStories.map(story => story.id === active.id
        ? { ...story, reacted: !wasReacted, reaction_count: Math.max(0, (story.reaction_count ?? 0) + (wasReacted ? -1 : 1)) }
        : story),
    } : prev);
    try {
      await client.post(`/api/stories/${active.id}/reactions`, { emoji: '❤️' });
    } catch {
      setViewing(prev => prev ? {
        ...prev,
        userStories: prev.userStories.map(story => story.id === active.id
          ? { ...story, reacted: wasReacted, reaction_count: Math.max(0, (story.reaction_count ?? 0) + (wasReacted ? 1 : -1)) }
          : story),
      } : prev);
    }
  };

  const openStoryComments = async () => {
    if (!active) return;
    const nextOpen = !storyCommentsOpen;
    setStoryCommentsOpen(nextOpen);
    if (nextOpen) {
      const { data } = await client.get(`/api/stories/${active.id}/comments`).catch(() => ({ data: [] }));
      setStoryComments(data);
    }
  };

  const sendStoryReply = async () => {
    if (!active || !storyReply.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const { data } = await client.post(`/api/stories/${active.id}/comments`, { content: storyReply.trim() });
      setStoryComments(prev => [...prev, data]);
      setStoryReply('');
      setViewing(prev => prev ? {
        ...prev,
        userStories: prev.userStories.map(story => story.id === active.id
          ? { ...story, comment_count: (story.comment_count ?? 0) + 1 }
          : story),
      } : prev);
    } finally {
      setSendingReply(false);
    }
  };

  // Every close (button, backdrop, Escape, the end of the last story) clears `viewing`;
  // the effect below then tells the parent once.
  const close = () => setViewing(null);
  const opened = useRef(false);
  useEffect(() => { if (viewing) opened.current = true; else if (opened.current) { opened.current = false; onClose(); } }, [viewing, onClose]);

  // A modal dialog (WCAG 2.1.2, 2.4.3): focus moves to Close on open and back to the
  // picture that opened it on close; Escape closes; the arrow keys step through stories.
  const { t } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const keys = useRef({ close, nextStory, prevStory });
  keys.current = { close, nextStory, prevStory };
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keys.current.close();
      else if (e.key === 'ArrowRight' && !(e.target instanceof HTMLInputElement)) keys.current.nextStory();
      else if (e.key === 'ArrowLeft' && !(e.target instanceof HTMLInputElement)) keys.current.prevStory();
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, []);

  return (
    <>
      {viewing && active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={String(t('stories.viewOf', { name: viewing.group.display_name ?? '' }))}
          className="fixed inset-0 z-fullscreen bg-black/95 flex items-center justify-center"
          onClick={close}
        >
          <div
            className="relative w-full max-w-sm h-full max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Animated progress bars */}
            <div className="absolute top-4 left-4 right-4 flex gap-1 z-10">
              {viewing.userStories.map((_, i) => (
                <div key={i} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-none"
                    style={{
                      width: i < viewing.index
                        ? '100%'
                        : i === viewing.index
                          ? `${progress}%`
                          : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* User info + expiry */}
            <div className="absolute top-8 left-4 right-4 flex items-center gap-2 z-10 pt-3">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-bold shrink-0">
                {viewing.group.display_name?.charAt(0) ?? '?'}
              </div>
              <span className="text-white text-sm font-medium flex-1">{viewing.group.display_name}</span>
              {storyExpiry && (
                <div className="flex items-center gap-1 bg-black/40 rounded-full px-2 py-0.5">
                  <Clock className="w-3 h-3 text-white/70" />
                  <span className="text-white/70 text-[10px] font-medium">{storyExpiry}</span>
                </div>
              )}
            </div>

            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label="Close story"
              className="absolute top-8 right-4 z-10 p-1 mt-3"
            >
              <X className="w-5 h-5 text-white" aria-hidden="true" />
            </button>

            {/* Media */}
            {active.media_type === 'video' ? (
              <video
                key={active.id}
                src={resolveMediaUrl(active.media_url) || undefined}
                autoPlay
                className="w-full h-full object-cover rounded-2xl"
                onEnded={nextStory}
              />
            ) : !mediaFailed ? (
              <SafeImage
                key={active.id}
                src={active.media_url}
                alt=""
                sizes="(max-width: 768px) 100vw, 480px"
                className="w-full h-full object-cover rounded-2xl"
                onError={() => setMediaFailed(true)}
              />
            ) : (
              <div className="w-full h-full rounded-2xl bg-primary flex flex-col items-center justify-center gap-4">
                {/* Large branded avatar for text-only stories */}
                <div className="w-24 h-24 rounded-full bg-white/20 border-4 border-white/40 flex items-center justify-center shadow-2xl">
                  <span className="text-white text-4xl font-bold">
                    {viewing.group.display_name?.charAt(0)?.toUpperCase() ?? '?'}
                  </span>
                </div>
                <span className="text-white/80 text-sm font-medium">{viewing.group.display_name}</span>
              </div>
            )}

            {active.caption && !storyCommentsOpen && (
              <div className="absolute bottom-20 left-4 right-4 bg-black/40 rounded-xl p-3">
                <p className="text-white text-sm">{active.caption}</p>
              </div>
            )}

            <div className="absolute bottom-4 left-4 right-4 z-20" onClick={e => e.stopPropagation()}>
              {storyCommentsOpen && (
                <div className="mb-2 max-h-44 overflow-y-auto rounded-2xl bg-black/65 p-3 backdrop-blur-sm">
                  {storyComments.length === 0 ? (
                    <p className="text-xs text-white/70">No replies yet. Start the conversation.</p>
                  ) : storyComments.map(comment => (
                    <div key={comment.id} className="py-1.5 text-sm text-white">
                      <span className="font-semibold">{comment.author_name || 'User'} </span>{comment.content}
                    </div>
                  ))}
                </div>
              )}
              {!signedIn ? (
                <Link href="/login?return=/feed" className="flex h-10 items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-foreground shadow-lg">
                  {String(t('stories.signInToReply'))}
                </Link>
              ) : (
              <div className="flex items-center gap-2">
                <button type="button" onClick={toggleReaction} className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors ${active.reacted ? 'bg-destructive text-white' : 'bg-black/45 text-white hover:bg-black/65'}`}>
                  <Heart className={`h-4 w-4 ${active.reacted ? 'fill-current' : ''}`} />{active.reaction_count ?? 0}
                </button>
                <button type="button" onClick={openStoryComments} className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors ${storyCommentsOpen ? 'bg-primary text-white' : 'bg-black/45 text-white hover:bg-black/65'}`}>
                  <MessageCircle className="h-4 w-4" />{active.comment_count ?? 0}
                </button>
                <div className="flex h-10 flex-1 items-center rounded-full bg-white px-3 shadow-lg">
                  <input value={storyReply} onFocus={() => setStoryCommentsOpen(true)} onChange={e => setStoryReply(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') sendStoryReply(); }} placeholder="Reply to story" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none" />
                  <button type="button" onClick={sendStoryReply} disabled={!storyReply.trim() || sendingReply} className="ml-2 rounded-full bg-primary p-1.5 text-white disabled:opacity-40" aria-label="Send story reply"><Send className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              )}
            </div>

            {/* Tap zones */}
            <button type="button" onClick={prevStory} aria-label={String(t('stories.previous'))} className="absolute left-0 top-0 bottom-0 w-1/3" />
            <button type="button" onClick={nextStory} aria-label={String(t('stories.next'))} className="absolute right-0 top-0 bottom-0 w-1/3" />
          </div>
        </div>
      )}
    </>
  );
}
