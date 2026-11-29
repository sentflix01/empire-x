'use client';
/**
 * The post's "More" button (bottom-right of the action bar). It opens a
 * reaction row and the actions that fit who you are:
 *   - your own post: edit, pin, who can comment, hide like count,
 *     notifications, copy link, share, delete;
 *   - someone else's: reply, save, copy link, share, save photo, follow,
 *     not interested, mute, block, report.
 */
import React, { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  Ban, Bell, BellOff, Bookmark, Copy, Download, EyeOff, Flag, MessageCircle, MoreHorizontal, Pencil, Pin, PinOff,
  Share2, Trash2, UserMinus, UserPlus, VolumeX, MessageSquareOff, Users,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import ReactionPicker from '@/components/feed/ReactionPicker';
import ReportDialog from '@/components/feed/ReportDialog';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import {
  hidePost, postLink, relationship, setBlocked, setMuted, toggleFollow, toggleSave, updatePostSettings,
  type CommentPolicy, type Reaction, type Relationship,
} from '@/lib/socialApi';

export interface MenuPost {
  id: string;
  author_id: string;
  author_name?: string | null;
  content?: string | null;
  image_url?: string | null;
  comment_policy?: CommentPolicy | null;
  hide_like_count?: boolean | null;
  notifications_off?: boolean | null;
  is_pinned?: boolean | null;
}

const item = 'flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm hover:bg-secondary/70 disabled:opacity-50';
const POLICY_KEY: Record<CommentPolicy, string> = { everyone: 'postMenu.policyEveryone', followers: 'postMenu.policyFollowers', off: 'postMenu.policyOff' };

export default function PostMoreMenu({ post, isAuthor, isAdmin, signedIn, myReaction, onReact, onReply, onEdit, onDelete, onHidden, onRemoved, onSettings }: {
  post: MenuPost;
  isAuthor: boolean;
  isAdmin: boolean;
  signedIn: boolean;
  myReaction: Reaction | null;
  onReact: (r: Reaction) => void;
  onReply: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** "Not interested": the card shows a hidden note with Undo. */
  onHidden: () => void;
  /** Muted or blocked: the card leaves the feed. */
  onRemoved: (why: 'muted' | 'blocked') => void;
  onSettings: (changes: Partial<MenuPost>) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [rel, setRel] = useState<Relationship | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const name = post.author_name || t('postMenu.thisPerson');

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) { setConfirmBlock(false); setShowPolicy(false); return; }
    if (signedIn && !isAuthor && !rel) relationship(post.author_id).then(setRel).catch(() => undefined);
  };
  const close = () => onOpenChange(false);
  const run = (fn: () => Promise<void> | void) => async () => {
    try { await fn(); } catch (err) { toast.error(apiErrorMessage(err, t('postMenu.failed'))); }
  };

  const copyLink = run(async () => { await navigator.clipboard?.writeText(postLink(post.id)); toast.success(t('postMenu.linkCopied')); close(); });
  const share = run(async () => {
    const url = postLink(post.id);
    if (navigator.share) await navigator.share({ title: t('postMenu.shareTitle', { name: post.author_name ?? 'NodBusiness' }), text: (post.content ?? '').slice(0, 100), url }).catch(() => undefined);
    else { await navigator.clipboard?.writeText(url); toast.success(t('postMenu.linkCopied')); }
    close();
  });
  const setting = (changes: Parameters<typeof updatePostSettings>[1], done: string) => run(async () => {
    const saved = await updatePostSettings(post.id, changes);
    onSettings({ comment_policy: saved.comment_policy, hide_like_count: saved.hide_like_count, notifications_off: saved.notifications_off, is_pinned: saved.is_pinned });
    toast.success(done);
  });

  return (
    <>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={t('postMenu.moreOptions')}
            className="post-action-btn ml-auto flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary">
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-[min(20rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl p-0">
          {signedIn && (
            <div className="border-b border-border/60 px-2 py-2">
              <ReactionPicker current={myReaction} onPick={(r) => { onReact(r); close(); }} size="sm" />
            </div>
          )}
          <div role="menu" aria-label={t('postMenu.actions')} className="max-h-[60dvh] overflow-y-auto py-1">
            {isAuthor ? (
              <>
                {onEdit && <button role="menuitem" type="button" className={item} onClick={() => { close(); onEdit(); }}><Pencil className="h-4 w-4" aria-hidden="true" />{t('postMenu.edit')}</button>}
                <button role="menuitem" type="button" className={item} onClick={setting({ pinned: !post.is_pinned }, post.is_pinned ? t('postMenu.unpinned') : t('postMenu.pinned'))}>
                  {post.is_pinned ? <PinOff className="h-4 w-4" aria-hidden="true" /> : <Pin className="h-4 w-4" aria-hidden="true" />}
                  {post.is_pinned ? t('postMenu.unpin') : t('postMenu.pin')}
                </button>
                <button role="menuitem" type="button" className={item} aria-expanded={showPolicy} onClick={() => setShowPolicy((v) => !v)}>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span className="flex-1">{t('postMenu.whoCanComment')}</span>
                  <span className="text-xs text-muted-foreground">{t(POLICY_KEY[post.comment_policy || 'everyone'])}</span>
                </button>
                {showPolicy && (
                  <div role="radiogroup" aria-label={t('postMenu.whoCanComment')} className="space-y-0.5 bg-secondary/30 px-4 py-1">
                    {(['everyone', 'followers', 'off'] as CommentPolicy[]).map((p) => (
                      <button key={p} type="button" role="radio" aria-checked={(post.comment_policy || 'everyone') === p}
                        onClick={setting({ comment_policy: p }, p === 'off' ? t('postMenu.commentsTurnedOff') : p === 'followers' ? t('postMenu.nowFollowersComment') : t('postMenu.nowEveryoneComment'))}
                        className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-secondary">
                        <span aria-hidden="true" className={`h-3 w-3 rounded-full border ${(post.comment_policy || 'everyone') === p ? 'border-primary bg-primary' : 'border-muted-foreground'}`} />
                        {t(POLICY_KEY[p])}
                      </button>
                    ))}
                  </div>
                )}
                <button role="menuitemcheckbox" aria-checked={Boolean(post.hide_like_count)} type="button" className={item}
                  onClick={setting({ hide_like_count: !post.hide_like_count }, post.hide_like_count ? t('postMenu.countShown') : t('postMenu.countHidden'))}>
                  <EyeOff className="h-4 w-4" aria-hidden="true" />{post.hide_like_count ? t('postMenu.showCount') : t('postMenu.hideCount')}
                </button>
                <button role="menuitemcheckbox" aria-checked={Boolean(post.notifications_off)} type="button" className={item}
                  onClick={setting({ notifications_off: !post.notifications_off }, post.notifications_off ? t('postMenu.notificationsOn') : t('postMenu.notificationsOff'))}>
                  {post.notifications_off ? <Bell className="h-4 w-4" aria-hidden="true" /> : <BellOff className="h-4 w-4" aria-hidden="true" />}
                  {post.notifications_off ? t('postMenu.turnOnNotifications') : t('postMenu.turnOffNotifications')}
                </button>
              </>
            ) : (
              <>
                <button role="menuitem" type="button" className={item} onClick={() => { close(); onReply(); }}><MessageCircle className="h-4 w-4" aria-hidden="true" />{t('postMenu.replyInComments')}</button>
                {signedIn && (
                  <button role="menuitem" type="button" className={item} onClick={run(async () => { const saved = await toggleSave(post.id); toast.success(saved ? t('postMenu.saved') : t('postMenu.unsaved')); close(); })}>
                    <Bookmark className="h-4 w-4" aria-hidden="true" />{t('postMenu.saveToggle')}
                  </button>
                )}
              </>
            )}
            <button role="menuitem" type="button" className={item} onClick={copyLink}><Copy className="h-4 w-4" aria-hidden="true" />{t('postMenu.copyLink')}</button>
            <button role="menuitem" type="button" className={item} onClick={share}><Share2 className="h-4 w-4" aria-hidden="true" />{t('common.share')}</button>
            {post.image_url && (
              <a role="menuitem" href={post.image_url} download target="_blank" rel="noopener noreferrer" className={item} onClick={close}>
                <Download className="h-4 w-4" aria-hidden="true" />{t('postMenu.savePhoto')}
              </a>
            )}

            {!isAuthor && signedIn && (
              <div className="mt-1 border-t border-border/60 pt-1">
                {rel && !rel.blocked && (
                  <button role="menuitem" type="button" className={item} onClick={run(async () => {
                    const following = await toggleFollow(post.author_id);
                    setRel({ ...rel, following });
                    toast.success(following ? t('postMenu.followingName', { name }) : t('postMenu.unfollowedName', { name }));
                  })}>
                    {rel.following ? <UserMinus className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
                    {rel.following ? t('postMenu.unfollowName', { name }) : t('postMenu.followName', { name })}
                  </button>
                )}
                <button role="menuitem" type="button" className={item} onClick={run(async () => { await hidePost(post.id); close(); onHidden(); })}>
                  <EyeOff className="h-4 w-4" aria-hidden="true" /><span>{t('postMenu.notInterested')}<span className="block text-xs text-muted-foreground">{t('postMenu.notInterestedHint')}</span></span>
                </button>
                <button role="menuitem" type="button" className={item} onClick={run(async () => { await setMuted(post.author_id, true); close(); onRemoved('muted'); })}>
                  <VolumeX className="h-4 w-4" aria-hidden="true" /><span>{t('postMenu.muteName', { name })}<span className="block text-xs text-muted-foreground">{t('postMenu.muteHint')}</span></span>
                </button>
                {confirmBlock ? (
                  <div className="mx-3 my-1 rounded-xl border border-destructive/30 bg-destructive-subtle p-3 text-sm">
                    <p className="font-medium text-destructive-subtle-foreground">{t('postMenu.blockConfirm', { name })}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={run(async () => { await setBlocked(post.author_id, true); close(); onRemoved('blocked'); })}
                        className="min-h-10 flex-1 rounded-full bg-destructive px-3 font-semibold text-white">{t('common.block')}</button>
                      <button type="button" onClick={() => setConfirmBlock(false)} className="min-h-10 flex-1 rounded-full border border-border bg-background px-3">{t('common.cancel')}</button>
                    </div>
                  </div>
                ) : (
                  <button role="menuitem" type="button" className={`${item} text-destructive`} onClick={() => setConfirmBlock(true)}>
                    <Ban className="h-4 w-4" aria-hidden="true" />{t('postMenu.blockName', { name })}
                  </button>
                )}
                <button role="menuitem" type="button" className={`${item} text-destructive`} onClick={() => { close(); setReportOpen(true); }}>
                  <Flag className="h-4 w-4" aria-hidden="true" />{t('postMenu.report')}
                </button>
              </div>
            )}
            {(isAuthor || isAdmin) && onDelete && (
              <div className="mt-1 border-t border-border/60 pt-1">
                <button role="menuitem" type="button" className={`${item} text-destructive`} onClick={() => { close(); onDelete(); }}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />{t('postMenu.delete')}
                </button>
              </div>
            )}
            {isAuthor && post.comment_policy === 'off' && (
              <p className="flex items-center gap-2 px-4 py-2 text-xs text-muted-foreground"><MessageSquareOff className="h-3.5 w-3.5" aria-hidden="true" />{t('postMenu.commentsOffNote')}</p>
            )}
          </div>
        </PopoverContent>
      </Popover>
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} targetType="post" targetId={post.id} what="post" />
    </>
  );
}
