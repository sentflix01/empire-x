'use client';
/**
 * New group or channel: a name, (for channels) a description, and the
 * people to add. In a group everyone can write; in a channel only admins
 * post and everyone else reads. Up to 256 members.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Users, Radio } from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import PeoplePicker, { type Person } from '@/components/messaging/PeoplePicker';
import { token } from '@/lib/colorTokens';
import { useTranslation } from 'react-i18next';
import '@/lib/english/messages';
import { useDialogFocus } from '@/hooks/useDialogFocus';

export const MAX_GROUP_MEMBERS = 256;

export default function CreateGroupDialog({ type, onClose, onCreated }: {
  type: 'group' | 'channel';
  onClose: () => void;
  onCreated?: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  const panel = useRef<HTMLDivElement | null>(null);
  // Moves focus in, keeps Tab inside and returns it on close (audit NB-300).
  useDialogFocus(panel);
  const isChannel = type === 'channel';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // A group needs someone to talk to; a channel can start with only you.
  const ready = name.trim().length > 0 && (isChannel || people.length > 0) && !busy;

  const create = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const { data } = await client.post('/api/messages/conversations', {
        type, name: name.trim(), ...(isChannel && description.trim() ? { description: description.trim() } : {}),
        participant_ids: people.map((p) => p.user_id),
      });
      onCreated?.();
      onClose();
      router.push(`/messages/${data.id}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, isChannel ? t('messages.createChannelFailed') : t('messages.createGroupFailed')));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-fullscreen flex items-stretch justify-center bg-black/60 sm:items-center sm:p-4" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="create-group-title"
        className="outline-none flex h-full w-full flex-col overflow-hidden bg-card text-foreground shadow-2xl sm:h-auto sm:max-h-[88dvh] sm:max-w-md sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3">
          <h2 id="create-group-title" className="text-base font-bold">{isChannel ? t('messages.newChannelTitle') : t('messages.newGroupTitle')}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-secondary">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: isChannel ? token.primary : token.brandSecondary }} aria-hidden="true">
              {isChannel ? <Radio className="h-6 w-6" /> : <Users className="h-6 w-6" />}
            </span>
            <label className="flex-1">
              <span className="sr-only">{isChannel ? t('messages.channelNameLabel') : t('messages.groupNameLabel')}</span>
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 100))}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the dialog the user opened (audit NB-070)
                autoFocus placeholder={isChannel ? t('messages.channelNameLabel') : t('messages.groupNameLabel')}
                className="h-11 w-full rounded-xl border border-border bg-secondary px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
            </label>
          </div>
          {isChannel && (
            <label className="block">
              <span className="sr-only">{t('messages.description')}</span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 500))} rows={2} placeholder={t('messages.channelAbout')}
                className="w-full resize-none rounded-xl border border-border bg-secondary px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            {isChannel ? t('messages.channelHint') : t('messages.groupHint')}
            {people.length > 0 && ` · ${people.length} selected`}
          </p>
        </div>

        <PeoplePicker me={user?.id ? String(user.id) : null} selected={people} onChange={setPeople} max={MAX_GROUP_MEMBERS - 1} />

        <div className="border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => void create()} disabled={!ready}
            className="h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40">
            {busy ? t('messages.creating') : isChannel ? t('messages.createChannel') : t('messages.createGroup')}
          </button>
        </div>
      </div>
    </div>
  );
}
