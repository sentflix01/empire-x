'use client';
/**
 * One chat. Pieces live in components/messaging (header, list, bubble,
 * actions, composer); this screen holds the chat's data and live updates.
 *
 * Phones: a full-screen layer sized to the visible area (useChatViewport).
 * Tablets and computers: the right-hand pane beside the chat list.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/checkout';
import '@/lib/english/messages';
import '@/lib/english/mfa';
import '@/lib/english/partners';
import { tx } from '@/lib/tx';
import {
  UserCircle, BellOff, Bell, Archive, ArchiveRestore, ShieldOff, Flag, Trash2, LogOut, Users, Radio,
} from 'lucide-react';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { getSocket, joinConversation, leaveConversation } from '@/lib/socket';
import { applyReceipt, tickFor, type MemberReadState } from '@/lib/readReceipts';
import { reactedByMe, type MessageReactionMap } from '@/components/messaging/MessageReactions';
import ChatHeader, { type HeaderMenuItem } from '@/components/messaging/ChatHeader';
import MessageList from '@/components/messaging/MessageList';
import MessageBubble from '@/components/messaging/MessageBubble';
import MessageActions from '@/components/messaging/MessageActions';
import Composer, { type ComposerHandle } from '@/components/messaging/Composer';
import ChoiceDialog, { type Choice } from '@/components/messaging/ChoiceDialog';
import ForwardDialog from '@/components/messaging/ForwardDialog';
import MessageSearch from '@/components/messaging/MessageSearch';
import QuickReplies from '@/components/messaging/QuickReplies';
import PinnedBar, { pinPreviewText, type PinnedPreview } from '@/components/messaging/PinnedBar';
import PhotoViewer from '@/components/feed/PhotoViewer';
import UserIdentity from '@/components/ui/UserIdentity';
import ErrorBoundary from '@/components/ErrorBoundary';
import { formatLastSeen, isUserOnline, type PresenceData } from '@/lib/presence';
import { useChatPresence } from '@/lib/useChatPresence';
import { useChatViewport } from '@/lib/useChatViewport';
import { refreshChatPhoto, uploadChatPhoto } from '@/lib/chatPhotos';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { chatTitle, chatAvatar, chatOtherUserId, isCustomerSide, isGroupLike, type ChatSummary } from '@/lib/chatDisplay';
import { messagePreview, type ChatMessage } from '@/lib/chatRules';
import {
  enqueuePendingMessage, removePendingMessage, getPendingMessages, getAllPendingMessages,
} from '@/lib/messageSendQueue';
import { CHAT_LIST_REFRESH_EVENT } from '@/lib/chatEvents';

const PAGE = 50;
/** Queued (offline) messages being sent right now, so two "back online" signals don't send one twice. */
const flushing = new Set<string>();
const MAX_PINS = 3;
const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

type Conversation = ChatSummary & {
  created_at?: string;
  admin_id?: string;
  my_role?: string | null;
  is_request?: boolean;
  muted?: boolean;
  archived_at?: string | null;
  last_read_at?: string | null;
  members?: Array<MemberReadState & { display_name?: string; role?: string }>;
};

type Dialog =
  | { kind: 'mute' }
  | { kind: 'report-message'; message: ChatMessage }
  | { kind: 'report-chat' }
  | { kind: 'delete-chat' }
  | { kind: 'leave' }
  | { kind: 'block' };

// label is a translation key
// Child-safety reasons first: the backend hides the message at once and alerts the team.
const REPORT_REASONS: Choice[] = [
  { label: 'messages.room.reason.child_safety', value: 'child_safety' },
  { label: 'messages.room.reason.underage', value: 'underage' },
  { label: 'messages.room.reason.spam', value: 'spam' },
  { label: 'messages.room.reason.harassment', value: 'harassment' },
  { label: 'messages.room.reason.inappropriate', value: 'inappropriate' },
  { label: 'messages.room.reason.other', value: 'other' },
];

function mergeById(list: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Map(list.map((m) => [m.id, m]));
  for (const m of incoming) seen.set(m.id, { ...seen.get(m.id), ...m });
  return [...seen.values()].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

function ChatRoom() {
  const { t } = useTranslation();
  // Handlers below use tx() so their hook dependencies stay as they were.
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);
  const router = useRouter();
  const { user } = useAuth();
  const me = user?.id ? String(user.id) : null;
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useChatViewport();
  useChatPresence(Boolean(user));

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [firstUnreadId, setFirstUnreadId] = useState<string | null>(null);
  const [members, setMembers] = useState<MemberReadState[]>([]);
  const [presence, setPresence] = useState<PresenceData | null>(null);
  const [otherProfile, setOtherProfile] = useState<Record<string, unknown> | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [pins, setPins] = useState<string[]>([]);
  const [pinTexts, setPinTexts] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [actionsFor, setActionsFor] = useState<ChatMessage | null>(null);
  const [forwarding, setForwarding] = useState<ChatMessage | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [newWhileAway, setNewWhileAway] = useState(0);
  const [scrollSignal, setScrollSignal] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [isExiting, setIsExiting] = useState(false);

  const composer = useRef<ComposerHandle | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const otherIdRef = useRef<string | null>(null);

  const isDm = conversation?.type === 'dm';
  const isChannel = conversation?.type === 'channel';
  const groupLike = conversation ? isGroupLike(conversation) : false;
  const customerSide = conversation ? isCustomerSide(conversation) : false;
  const otherUserId = conversation ? chatOtherUserId(conversation, me) : null;
  useEffect(() => { otherIdRef.current = otherUserId; }, [otherUserId]);
  const isAdmin = conversation?.my_role === 'admin' || (Boolean(me) && String(conversation?.admin_id) === me);
  const canSend = !isBlocked && (!isChannel || isAdmin);

  // ── Loading ───────────────────────────────────────────────────────────────
  const markRead = useCallback(() => {
    if (!id || document.visibilityState !== 'visible') return;
    client.post(`/api/messages/conversations/${id}/read`).catch(() => undefined);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    // Switching chats: drop the previous chat's messages straight away.
    setMessages((prev) => prev.filter((m) => m.conversation_id === id));
    (async () => {
      try {
        const [{ data: conv }, { data: rows }] = await Promise.all([
          client.get(`/api/messages/conversations/${id}`),
          client.get(`/api/messages/conversations/${id}/messages`, { params: { limit: PAGE } }),
        ]);
        if (cancelled) return;
        const list: ChatMessage[] = Array.isArray(rows) ? rows : [];
        setConversation(conv as Conversation);
        setMembers(Array.isArray(conv?.members) ? conv.members : []);
        setHasOlder(list.length >= PAGE);
        // Where your unread part starts, before this visit marks everything read.
        const lastRead = conv?.last_read_at ? new Date(conv.last_read_at).getTime() : null;
        const firstUnread = lastRead === null ? null
          : list.find((m) => String(m.sender_id) !== String(me) && new Date(m.created_at).getTime() > lastRead);
        setFirstUnreadId(firstUnread?.id ?? null);
        const pending = await getPendingMessages(id, me).catch(() => []);
        // Keep anything sent while the chat was still loading (it would vanish otherwise).
        setMessages((prev) => mergeById(mergeById(list, pending.map((p) => ({
          id: p.id, conversation_id: p.conversationId, sender_id: me, content: p.content, type: p.type,
          created_at: p.createdAt, reply_to_id: p.replyToId, _temp: true, _pending: true,
        }))), prev.filter((m) => m.conversation_id === id)));
        markRead();
      } catch (err) {
        if (!cancelled) setNotFound(apiErrorMessage(err, tx('messages.room.openFailed', 'This chat could not be opened.')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    client.get(`/api/messages/conversations/${id}/pins`)
      .then(({ data }) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? data as Array<{ message_id: string; content?: unknown; type?: string }> : [];
        setPins(rows.map((p) => p.message_id));
        setPinTexts(Object.fromEntries(rows.map((p) => [p.message_id, pinPreviewText(p)])));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [id, me, markRead]);

  const loadOlder = useCallback(async () => {
    const oldest = messages.find((m) => !m._temp);
    if (!id || !oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const { data } = await client.get(`/api/messages/conversations/${id}/messages`, { params: { limit: PAGE, before: oldest.created_at } });
      const older: ChatMessage[] = Array.isArray(data) ? data : [];
      setHasOlder(older.length >= PAGE);
      setMessages((prev) => mergeById(prev, older));
    } catch { toast.error(tx('messages.room.olderFailed', 'Could not load earlier messages')); }
    finally { setLoadingOlder(false); }
  }, [id, messages, loadingOlder]);

  // The other person: profile picture, presence and whether you blocked them.
  useEffect(() => {
    if (!otherUserId) return;
    let cancelled = false;
    client.get(`/api/messages/block/${otherUserId}`).then((r) => { if (!cancelled) setIsBlocked(Boolean(r.data?.blocked)); }).catch(() => undefined);
    client.get('/api/profiles', { params: { user_id: otherUserId, limit: 1 } })
      .then(({ data }) => { if (!cancelled) setOtherProfile((Array.isArray(data) ? data[0] : data?.data?.[0]) ?? null); })
      .catch(() => undefined);
    const fetchPresence = () => client.get(`/api/messages/presence/${otherUserId}`)
      .then((r) => { if (!cancelled) setPresence({ status: r.data.status, last_seen: r.data.last_seen || null }); })
      .catch(() => undefined);
    void fetchPresence();
    const t = setInterval(fetchPresence, 60_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [otherUserId]);

  // ── Live updates ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    joinConversation(id);
    let typingOff: ReturnType<typeof setTimeout> | null = null;

    const onNew = (msg: ChatMessage) => {
      if (msg.conversation_id !== id) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        const withoutTemp = prev.filter((m) => !(m._temp && !m._failed && String(m.sender_id) === String(msg.sender_id) && m.content === msg.content));
        return [...withoutTemp, msg];
      });
      if (String(msg.sender_id) !== String(me)) {
        setNewWhileAway((n) => n + 1);
        setOtherTyping(false);
        if (document.visibilityState === 'visible') {
          markRead();
          setAnnouncement(`${msg.sender_name || 'New message'}: ${messagePreview(msg)}`);
        }
      }
    };
    const onEdited = (msg: ChatMessage) => { if (msg.conversation_id === id) setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m))); };
    const onDeleted = (p: { id?: string; message_id?: string }) => {
      const gone = p.id || p.message_id;
      setMessages((prev) => prev.filter((m) => m.id !== gone));
    };
    const onHidden = (p: { message_id?: string }) => setMessages((prev) => prev.filter((m) => m.id !== p.message_id));
    const onReceipt = (e: { conversation_id?: string; user_id: string; last_read_at?: string; last_delivered_at?: string }) => {
      if (e?.conversation_id === id) setMembers((prev) => applyReceipt(prev, e));
    };
    const onPresence = (u: { user_id?: string; status: PresenceData['status']; last_seen?: string }) => {
      if (u?.user_id && String(u.user_id) === String(otherIdRef.current)) setPresence({ status: u.status, last_seen: u.last_seen || null });
    };
    const onTyping = (u: { conversation_id?: string; user_id?: string; is_typing?: boolean }) => {
      if (u?.conversation_id !== id || String(u.user_id) === String(me)) return;
      setOtherTyping(Boolean(u.is_typing));
      if (typingOff) clearTimeout(typingOff);
      if (u.is_typing) typingOff = setTimeout(() => setOtherTyping(false), 4000);
    };
    const onReaction = (p: { message_id: string; reactions: MessageReactionMap }) => {
      setMessages((prev) => prev.map((m) => (m.id === p.message_id ? { ...m, reactions: p.reactions } : m)));
    };
    const onPinned = (p: { message_id: string; conversation_id: string }) => { if (p.conversation_id === id) setPins((prev) => [p.message_id, ...prev.filter((x) => x !== p.message_id)]); };
    const onUnpinned = (p: { message_id: string; conversation_id: string }) => { if (p.conversation_id === id) setPins((prev) => prev.filter((x) => x !== p.message_id)); };
    // Members, roles or the name changed: reload them. If you were removed, the chat closes.
    const onMembers = (p: { conversation_id?: string }) => {
      if (p?.conversation_id !== id) return;
      client.get(`/api/messages/conversations/${id}`)
        .then(({ data }) => { setConversation(data as Conversation); setMembers(Array.isArray(data?.members) ? data.members : []); })
        .catch(() => { toast.info(tx('messages.room.removed', 'You’re no longer in this chat')); router.push('/messages'); });
    };
    // Back online (the browser says so, or the live connection reconnects):
    // send what was queued, once each, and fetch anything missed while away.
    const onConnect = () => {
      getAllPendingMessages(me).then((queued) => queued.forEach((q) => {
        if (flushing.has(q.id)) return;
        flushing.add(q.id);
        client.post(`/api/messages/conversations/${q.conversationId}/messages`, { content: q.content, type: q.type, ...(q.replyToId ? { reply_to_id: q.replyToId } : {}) })
          .then(({ data }) => {
            void removePendingMessage(q.id);
            if (q.conversationId === id) setMessages((prev) => mergeById(prev.filter((m) => m.id !== q.id), [data as ChatMessage]));
          })
          .catch(() => { flushing.delete(q.id); });
      })).catch(() => undefined);
      client.get(`/api/messages/conversations/${id}/messages`, { params: { limit: PAGE } })
        .then(({ data }) => { if (Array.isArray(data)) setMessages((prev) => mergeById(prev, data)); })
        .catch(() => undefined);
    };

    const events: Array<[string, (...a: never[]) => void]> = [
      ['new_message', onNew], ['message_edited', onEdited], ['message_deleted', onDeleted], ['message_hidden', onHidden],
      ['conversation_read', onReceipt], ['conversation_delivered', onReceipt], ['presence_updated', onPresence],
      ['typing_updated', onTyping], ['reaction_added', onReaction], ['reaction_removed', onReaction],
      ['message_pinned', onPinned], ['message_unpinned', onUnpinned], ['connect', onConnect], ['members_changed', onMembers],
    ];
    for (const [name, fn] of events) socket.on(name, fn as (...a: unknown[]) => void);
    const onVisible = () => { if (document.visibilityState === 'visible') markRead(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onConnect);
    return () => {
      window.removeEventListener('online', onConnect);
      leaveConversation(id);
      for (const [name, fn] of events) socket.off(name, fn as (...a: unknown[]) => void);
      document.removeEventListener('visibilitychange', onVisible);
      if (typingOff) clearTimeout(typingOff);
      socket.emit('typing', { conversationId: id, isTyping: false });
    };
  }, [id, me, markRead, router]);

  const setTyping = useCallback((typing: boolean) => {
    if (!id) return;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    getSocket().emit('typing', { conversationId: id, isTyping: typing });
  }, [id]);

  // ── Sending ───────────────────────────────────────────────────────────────
  const deliver = useCallback(async (temp: ChatMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === temp.id ? { ...m, _failed: false } : m)));
    try {
      const { data } = await client.post(`/api/messages/conversations/${id}/messages`, {
        content: temp._sendContent ?? temp.content, type: temp.type ?? 'text', ...(temp.reply_to_id ? { reply_to_id: temp.reply_to_id } : {}),
      });
      setMessages((prev) => mergeById(prev.filter((m) => m.id !== temp.id), [data as ChatMessage]));
      // Replying to a message request accepts it.
      setConversation((c) => (c?.is_request ? { ...c, is_request: false } : c));
      // Tell the chat list in this tab to refresh. The live socket event is the
      // normal path, but it can be missed (blocked websockets, slow reconnect),
      // and a brand-new chat must not stay hidden until the 60 s poll.
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CHAT_LIST_REFRESH_EVENT));
    } catch (err) {
      setMessages((prev) => prev.map((m) => (m.id === temp.id ? { ...m, _failed: true } : m)));
      toast.error(apiErrorMessage(err, tx('messages.tick.failed', 'Not sent')));
    }
  }, [id]);

  /** `shown` is what the bubble displays while sending when it differs from `content` (a private photo's preview link). */
  const send = useCallback(async (content: string, type: 'text' | 'image' = 'text', replyId?: string | null, shown?: string | null) => {
    if (!id) return;
    const temp: ChatMessage = {
      id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, conversation_id: id, sender_id: me,
      sender_name: user?.full_name || tx('messages.you', 'You'), content: shown ?? content, type, created_at: new Date().toISOString(), reply_to_id: replyId ?? null, _temp: true,
      ...(shown != null && shown !== content ? { _sendContent: content } : {}),
    };
    setScrollSignal((n) => n + 1);
    setNewWhileAway(0);
    if (typeof navigator !== 'undefined' && !navigator.onLine && type === 'text') {
      setMessages((prev) => [...prev, { ...temp, _pending: true }]);
      const queuedId = await enqueuePendingMessage({ userId: me ?? undefined, conversationId: id, content, type, replyToId: replyId ?? null, createdAt: temp.created_at }).catch(() => null);
      if (queuedId) setMessages((prev) => prev.map((m) => (m.id === temp.id ? { ...m, id: queuedId } : m)));
      return;
    }
    setMessages((prev) => [...prev, temp]);
    await deliver(temp);
  }, [id, me, user?.full_name, deliver]);

  // A private photo's link expires after an hour: fetch a fresh one once per
  // message when it fails to load (NB-077).
  const refreshedPhotos = useRef(new Set<string>());
  const refreshPhoto = useCallback(async (msg: ChatMessage) => {
    if (msg._temp || refreshedPhotos.current.has(msg.id)) return;
    refreshedPhotos.current.add(msg.id);
    const fresh = await refreshChatPhoto(msg.id);
    setMessages((prev) => prev.map((m) => (m.id === msg.id
      ? (fresh ? { ...m, content: fresh.url, media_expires_at: fresh.expires_at, media_unavailable: false } : { ...m, content: null, media_unavailable: true })
      : m)));
  }, []);

  const onSend = (text: string) => {
    const replyId = replyTo?.id ?? null;
    setReplyTo(null);
    void send(text, 'text', replyId);
  };

  const onPickPhotos = async (files: File[]) => {
    const photos = files.filter((f) => f.type.startsWith('image/'));
    const tooBig = photos.filter((f) => f.size > MAX_PHOTO_BYTES);
    if (tooBig.length) toast.error(t('messages.room.tooBig', { count: tooBig.length }));
    const ok = photos.filter((f) => f.size <= MAX_PHOTO_BYTES).slice(0, MAX_PHOTOS);
    if (photos.length > MAX_PHOTOS) toast.info(t('messages.room.maxPhotos', { max: MAX_PHOTOS }));
    if (!ok.length) return;
    const replyId = replyTo?.id ?? null;
    setReplyTo(null);
    setUploading({ done: 0, total: ok.length });
    let failed = 0;
    let reason = '';
    for (let i = 0; i < ok.length; i++) {
      try {
        // Private chat storage (NB-077): send the reference, preview the signed link.
        const photo = await uploadChatPhoto(id, ok[i]);
        await send(photo.ref, 'image', i === 0 ? replyId : null, photo.url ?? '');
      } catch (err) {
        failed++;
        // Say why (the server's reason), not only that it failed.
        reason ||= apiErrorMessage(err, '');
      }
      setUploading({ done: i + 1, total: ok.length });
    }
    setUploading(null);
    if (failed) toast.error(`${t('messages.room.photosFailed', { count: failed })}${reason ? `: ${reason}` : ''}`);
  };

  const onSaveEdit = async (text: string) => {
    const target = editing;
    if (!target) return;
    setEditing(null);
    try {
      const { data } = await client.put(`/api/messages/${target.id}`, { content: text });
      setMessages((prev) => prev.map((m) => (m.id === target.id ? { ...m, ...(data as ChatMessage), content: text, edited: true } : m)));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.editFailed'))); }
  };

  // ── Message actions ───────────────────────────────────────────────────────
  const react = async (msg: ChatMessage, emoji: string, mine?: boolean) => {
    setActionsFor(null);
    const already = mine ?? reactedByMe((msg.reactions as MessageReactionMap | undefined)?.[emoji], me);
    try {
      const { data } = already
        ? await client.delete(`/api/messages/messages/${msg.id}/reactions`, { data: { emoji } })
        : await client.post(`/api/messages/messages/${msg.id}/reactions`, { emoji });
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, reactions: (data as { reactions: MessageReactionMap }).reactions } : m)));
    } catch (err) { toast.error(apiErrorMessage(err, already ? t('messages.room.reactRemoveFailed') : t('messages.room.reactAddFailed'))); }
  };

  const togglePin = async (msg: ChatMessage) => {
    setActionsFor(null);
    const pinned = pins.includes(msg.id);
    if (!pinned && pins.length >= MAX_PINS) { toast.info(t('messages.room.maxPins', { max: MAX_PINS })); return; }
    try {
      if (pinned) {
        await client.delete(`/api/messages/messages/${msg.id}/pin`);
        setPins((prev) => prev.filter((x) => x !== msg.id));
      } else {
        await client.post(`/api/messages/messages/${msg.id}/pin`);
        setPins((prev) => [msg.id, ...prev.filter((x) => x !== msg.id)]);
      }
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.pinFailed'))); }
  };

  const deleteMessage = async (msg: ChatMessage, scope: 'me' | 'everyone') => {
    setActionsFor(null);
    try {
      await client.delete(scope === 'everyone' ? `/api/messages/${msg.id}` : `/api/messages/${msg.id}/for-me`);
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.deleteMsgFailed'))); }
  };

  const copy = (msg: ChatMessage) => {
    setActionsFor(null);
    navigator.clipboard?.writeText(msg.content ?? '').then(() => toast.success(t('mfa.copied'))).catch(() => toast.error(t('checkout.copyFailed')));
  };

  const forward = async (targetId: string) => {
    const msg = forwarding;
    setForwarding(null);
    if (!msg) return;
    try {
      await client.post(`/api/messages/${msg.id}/forward`, { target_conversation_id: targetId });
      toast.success(t('messages.room.forwarded'));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.forwardFailed'))); }
  };

  const report = async (targetType: 'message' | 'user', targetId: string, reason: string) => {
    setDialog(null);
    try {
      await client.post('/api/moderation/report', { target_type: targetType, target_id: targetId, reason });
      toast.success(t('messages.room.reported'));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.reportFailed'))); }
  };

  // ── Chat menu ─────────────────────────────────────────────────────────────
  const leaveToInbox = () => router.push('/messages');
  const handleBack = () => {
    if (isExiting) return;
    if (reducedMotion || window.matchMedia?.('(min-width: 768px)').matches) { leaveToInbox(); return; }
    setIsExiting(true);
  };

  const setMute = async (duration: string) => {
    setDialog(null);
    try {
      const { data } = await client.put(`/api/messages/conversations/${id}/mute`, { duration });
      setConversation((c) => (c ? { ...c, muted: Boolean(data?.muted) } : c));
      toast.success(data?.muted ? t('messages.room.mutedToast') : t('messages.room.unmutedToast'));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.muteFailed'))); }
  };
  const setArchived = async (archived: boolean) => {
    try {
      await client.put(`/api/messages/conversations/${id}/archive`, { archived });
      toast.success(archived ? t('messages.room.archivedToast') : t('messages.room.unarchivedToast'));
      if (archived) leaveToInbox(); else setConversation((c) => (c ? { ...c, archived_at: null } : c));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.updateFailed'))); }
  };
  const setBlocked = async (block: boolean) => {
    setDialog(null);
    if (!otherUserId) return;
    try {
      if (block) await client.post(`/api/messages/block/${otherUserId}`);
      else await client.delete(`/api/messages/block/${otherUserId}`);
      setIsBlocked(block);
      toast.success(block ? t('messages.room.blockedToast') : t('messages.room.unblockedToast'));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.blockFailed'))); }
  };
  const deleteChat = async () => {
    setDialog(null);
    try { await client.delete(`/api/messages/conversations/${id}/for-me`); leaveToInbox(); }
    catch (err) { toast.error(apiErrorMessage(err, t('messages.room.deleteChatFailed'))); }
  };
  const leaveGroup = async () => {
    setDialog(null);
    try { await client.post(`/api/messages/conversations/${id}/leave`); leaveToInbox(); }
    catch (err) { toast.error(apiErrorMessage(err, t('messages.room.leaveFailed'))); }
  };
  const acceptRequest = async () => {
    try {
      await client.post(`/api/messages/conversations/${id}/accept`);
      setConversation((c) => (c ? { ...c, is_request: false } : c));
    } catch (err) { toast.error(apiErrorMessage(err, t('messages.room.acceptFailed'))); }
  };

  const profileHref = otherUserId ? (customerSide ? `/profile/${otherUserId}?view=business` : `/profile/${otherUserId}`) : null;
  const menu: HeaderMenuItem[] = [
    ...(isDm && profileHref ? [{ label: customerSide ? t('messages.room.viewBusiness') : t('messages.room.viewProfile'), icon: <UserCircle className="h-4 w-4" />, onClick: () => router.push(profileHref) }] : []),
    conversation?.muted
      ? { label: t('messages.unmute'), icon: <Bell className="h-4 w-4" />, onClick: () => void setMute('off') }
      : { label: t('messages.mute'), icon: <BellOff className="h-4 w-4" />, onClick: () => setDialog({ kind: 'mute' }) },
    conversation?.archived_at
      ? { label: t('messages.unarchive'), icon: <ArchiveRestore className="h-4 w-4" />, onClick: () => void setArchived(false) }
      : { label: t('messages.archive'), icon: <Archive className="h-4 w-4" />, onClick: () => void setArchived(true) },
    ...(isDm && otherUserId ? [isBlocked
      ? { label: t('messages.room.unblock'), icon: <ShieldOff className="h-4 w-4" />, onClick: () => void setBlocked(false) }
      : { label: t('common.block'), icon: <ShieldOff className="h-4 w-4" />, onClick: () => setDialog({ kind: 'block' }), destructive: true }] : []),
    ...(isDm && otherUserId ? [{ label: t('common.report'), icon: <Flag className="h-4 w-4" />, onClick: () => setDialog({ kind: 'report-chat' }), destructive: true }] : []),
    ...(groupLike ? [{ label: isChannel ? t('messages.room.channelInfo') : t('messages.room.groupInfo'), icon: <Users className="h-4 w-4" />, onClick: () => router.push(`/messages/${id}/members`) }] : []),
    ...(groupLike ? [{ label: isChannel ? t('messages.room.leaveChannel') : t('messages.room.leaveGroup'), icon: <LogOut className="h-4 w-4" />, onClick: () => setDialog({ kind: 'leave' }), destructive: true }] : []),
    { label: t('messages.deleteChat'), icon: <Trash2 className="h-4 w-4" />, onClick: () => setDialog({ kind: 'delete-chat' }), destructive: true },
  ];

  // ── Display ───────────────────────────────────────────────────────────────
  const title = chatTitle(conversation, me);
  const memberCount = members.length;
  const subtitle = !conversation ? ''
    : groupLike ? t(isChannel ? 'messages.room.subscribers' : 'messages.room.members', { count: memberCount })
    : otherTyping ? t('messages.typing')
    : customerSide ? t('nav.business')
    : conversation.business_id ? t('messages.room.customerOf', { business: conversation.business_name ?? t('messages.room.yourBusiness') })
    : formatLastSeen(presence);
  const avatar = customerSide ? chatAvatar(conversation)
    : (() => { const a = otherProfile?.avatar_url; return (Array.isArray(a) ? a[0] : a) as string | undefined ?? chatAvatar(conversation); })();

  const identity = isDm ? (
    <UserIdentity
      displayName={title}
      avatarUrl={avatar ?? null}
      businessName={!customerSide && otherProfile?.business_name ? String(otherProfile.business_name) : null}
      businessSlug={!customerSide && otherProfile?.business_slug ? String(otherProfile.business_slug) : null}
      showBusinessLink={!customerSide}
      isVerified={Boolean(otherProfile?.is_verified)}
      subtitle={subtitle}
      onlineIndicator={isUserOnline(presence) && !customerSide}
      size="sm"
      variant="white"
      onClick={profileHref ? () => router.push(profileHref) : undefined}
      className="min-w-0 flex-1"
    />
  ) : (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-white" aria-hidden="true">
        {isChannel ? <Radio className="h-5 w-5" /> : <Users className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-white">{title}</span>
        <span className="block truncate text-xs text-white/75">{subtitle}</span>
      </span>
    </>
  );

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const photos = useMemo(() => messages.filter((m) => m.type === 'image' && m.content && !m._temp).map((m) => ({ src: String(m.content), alt: t('messages.photo') })), [messages, t]);
  const pinnedList: PinnedPreview[] = pins.map((pid) => {
    const loaded = byId.get(pid);
    return { id: pid, text: loaded ? pinPreviewText(loaded) : (pinTexts[pid] ?? t('messages.pinned')) };
  });

  const reasons = REPORT_REASONS.map((r) => ({ ...r, label: t(r.label) }));

  const jumpTo = (mid: string) => {
    const el = document.getElementById(`msg-${mid}`);
    if (!el) { toast.info(t('messages.room.scrollUp')); return false; }
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    el.classList.add('bg-primary/10');
    setTimeout(() => el.classList.remove('bg-primary/10'), 1600);
    return true;
  };

  const renderMessage = (msg: ChatMessage, prev?: ChatMessage) => {
    const mine = String(msg.sender_id) === String(me);
    const firstOfRun = !prev || String(prev.sender_id) !== String(msg.sender_id) || prev.type === 'context';
    const quoted = msg.reply_to_id ? byId.get(msg.reply_to_id) : null;
    return (
      <MessageBubble
        msg={msg}
        isMe={mine}
        showSender={groupLike && !mine && firstOfRun}
        groupAvatar={groupLike && !mine ? (firstOfRun ? 'avatar' : 'space') : null}
        quote={msg.reply_to_id ? {
          name: quoted ? (String(quoted.sender_id) === String(me) ? t('messages.you') : quoted.sender_name || title) : t('messages.room.message'),
          text: quoted ? messagePreview(quoted) : t('messages.room.earlier'),
        } : null}
        tick={tickFor(msg, me ?? undefined, members)}
        selected={actionsFor?.id === msg.id}
        currentUserId={me}
        onOpenActions={setActionsFor}
        onToggleReaction={(emoji, isMine) => void react(msg, emoji, isMine)}
        onOpenPhoto={(url) => setPhotoIndex(Math.max(0, photos.findIndex((p) => p.src === url)))}
        onRetry={(m) => void deliver(m)}
        onQuoteClick={jumpTo}
        onPhotoError={refreshPhoto}
      />
    );
  };

  if (notFound) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-sm text-muted-foreground">{notFound}</p>
        <button type="button" onClick={leaveToInbox} className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{t('messages.room.back')}</button>
      </div>
    );
  }

  return (
    <>
      <motion.div
        className="fixed inset-x-0 top-[var(--chat-top,0px)] z-chat-panel flex h-[var(--chat-vh,100dvh)] flex-col overflow-hidden bg-[hsl(var(--chat-bg))] md:static md:z-auto md:h-full"
        initial={reducedMotion ? false : { opacity: 0, x: 24 }}
        animate={isExiting ? { opacity: 0, x: 24 } : { opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onAnimationComplete={() => { if (isExiting) leaveToInbox(); }}
      >
        <span className="sr-only" aria-live="polite">{announcement}</span>
        <ChatHeader identity={identity} menu={menu} onBack={handleBack} onSearch={() => setShowSearch(true)} />
        <PinnedBar pins={pinnedList} onJump={jumpTo} />

        {conversation?.is_request && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border/40 bg-card px-4 py-3" role="region" aria-label={t('messages.request')}>
            <p className="min-w-0 flex-1 text-sm"><Trans i18nKey="messages.room.requestText" values={{ name: title }} components={{ b: <span className="font-semibold" /> }} /></p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void acceptRequest()} className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{t('partners.accept')}</button>
              {otherUserId && <button type="button" onClick={() => setDialog({ kind: 'block' })} className="h-9 rounded-full border border-border px-4 text-sm font-semibold text-destructive">{t('common.block')}</button>}
              <button type="button" onClick={() => setDialog({ kind: 'delete-chat' })} className="h-9 rounded-full border border-border px-4 text-sm font-semibold">{t('common.delete')}</button>
            </div>
          </div>
        )}

        <MessageList
          messages={messages}
          loading={loading}
          hasOlder={hasOlder}
          loadingOlder={loadingOlder}
          onLoadOlder={() => void loadOlder()}
          firstUnreadId={firstUnreadId}
          typing={otherTyping}
          newFromOthers={newWhileAway}
          scrollSignal={scrollSignal}
          onAtBottom={() => setNewWhileAway(0)}
          renderMessage={renderMessage}
          empty={
            <p className="rounded-2xl bg-card px-6 py-3 text-center text-sm text-foreground/80 shadow-sm">
              {isBlocked ? t('messages.room.youBlocked') : t('messages.room.sayHello')}
            </p>
          }
        />

        {canSend ? (
          <Composer
            key={id}
            ref={composer}
            conversationId={id}
            replyTo={replyTo ? { name: String(replyTo.sender_id) === String(me) ? t('messages.room.yourself') : replyTo.sender_name || title, text: messagePreview(replyTo) } : null}
            editing={editing ? { text: editing.content ?? '' } : null}
            uploading={uploading}
            extras={conversation?.business_id && conversation.is_business_side
              ? <QuickReplies businessId={String(conversation.business_id)} onPick={(t) => composer.current?.setText(t)} />
              : null}
            onSend={onSend}
            onSaveEdit={(t) => void onSaveEdit(t)}
            onCancelReply={() => setReplyTo(null)}
            onCancelEdit={() => setEditing(null)}
            onTyping={setTyping}
            onPickPhotos={(f) => void onPickPhotos(f)}
          />
        ) : (
          <div className="shrink-0 border-t border-border/30 bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-muted-foreground">
            {isBlocked
              ? <>{t('messages.room.youBlocked')} <button type="button" onClick={() => void setBlocked(false)} className="font-semibold text-primary underline-offset-2 hover:underline">{t('messages.room.unblock')}</button></>
              : t('messages.room.adminsOnly')}
          </div>
        )}
      </motion.div>

      <MessageActions
        message={actionsFor}
        me={me}
        pinned={actionsFor ? pins.includes(actionsFor.id) : false}
        reducedMotion={reducedMotion}
        onClose={() => setActionsFor(null)}
        onReact={(emoji) => actionsFor && void react(actionsFor, emoji)}
        onReply={() => { setReplyTo(actionsFor); setEditing(null); setActionsFor(null); }}
        onCopy={() => actionsFor && copy(actionsFor)}
        onForward={() => { setForwarding(actionsFor); setActionsFor(null); }}
        onPin={() => actionsFor && void togglePin(actionsFor)}
        onEdit={() => { setEditing(actionsFor); setReplyTo(null); setActionsFor(null); }}
        onDelete={(scope) => actionsFor && void deleteMessage(actionsFor, scope)}
        onReport={() => { if (actionsFor) setDialog({ kind: 'report-message', message: actionsFor }); setActionsFor(null); }}
      />

      {forwarding && <ForwardDialog message={forwarding} currentChatId={id} me={me} onForward={(t) => void forward(t)} onClose={() => setForwarding(null)} />}

      {dialog?.kind === 'mute' && (
        <ChoiceDialog title={t('messages.mute')} description={t('messages.room.muteText')} onClose={() => setDialog(null)} onChoose={(v) => void setMute(v)}
          choices={[{ label: t('messages.room.for8h'), value: '8h' }, { label: t('messages.room.for1w'), value: '1w' }, { label: t('messages.room.always'), value: 'always' }]} />
      )}
      {dialog?.kind === 'report-message' && (
        <ChoiceDialog title={t('messages.room.reportMessage')} description={t('messages.room.reportMessageText')} onClose={() => setDialog(null)}
          choices={reasons} onChoose={(reason) => void report('message', dialog.message.id, reason)} />
      )}
      {dialog?.kind === 'report-chat' && otherUserId && (
        <ChoiceDialog title={t('messages.room.reportUser', { name: title })} description={t('messages.room.reportUserText')} onClose={() => setDialog(null)}
          choices={reasons} onChoose={(reason) => void report('user', otherUserId, reason)} />
      )}
      {dialog?.kind === 'block' && (
        <ChoiceDialog title={t('messages.room.blockTitle', { name: title })} description={t('messages.room.blockText')} onClose={() => setDialog(null)}
          choices={[{ label: t('common.block'), value: 'block', destructive: true }]} onChoose={() => void setBlocked(true)} />
      )}
      {dialog?.kind === 'delete-chat' && (
        <ChoiceDialog title={t('messages.room.deleteTitle')} description={t('messages.room.deleteText')} onClose={() => setDialog(null)}
          choices={[{ label: t('messages.room.deleteChat'), value: 'delete', destructive: true }]} onChoose={() => void deleteChat()} />
      )}
      {dialog?.kind === 'leave' && (
        <ChoiceDialog title={isChannel ? t('messages.room.leaveChannelTitle') : t('messages.room.leaveGroupTitle')} onClose={() => setDialog(null)}
          choices={[{ label: t('messages.room.leave'), value: 'leave', destructive: true }]} onChoose={() => void leaveGroup()} />
      )}

      {photoIndex !== null && photos.length > 0 && (
        <PhotoViewer photos={photos} startIndex={photoIndex} onClose={() => setPhotoIndex(null)} />
      )}
      {showSearch && <MessageSearch conversationId={id} onClose={() => setShowSearch(false)} />}
    </>
  );
}

export default function ChatRoomPage() {
  return <ErrorBoundary><ChatRoom /></ErrorBoundary>;
}
