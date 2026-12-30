'use client';
/**
 * EnrolSheet — a learner, or a parent for a child, enrols in a class
 * (Education audit F-002/F-003/F-005; owner decision 9 Dec 2026; flag
 * class_enrolment). Builder A.
 *
 * It shows the course and its start date, asks who the place is for and the
 * contact details, and sends POST /api/direct-orders/enrolments. A free class
 * is a confirmed sign-up; a paid one is a request at the listed price that
 * the school confirms before the learner pays; a full class puts the learner
 * on the waiting list. The server counts the places, never this sheet.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, GraduationCap, Loader2, X } from 'lucide-react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { enrol, type SchoolClass } from '@/lib/api/classes';
import { classPrice, learnerBody, learnerReady } from '@/lib/education';
import { formatDay } from '@/lib/roomDates';
import LearnerFields, { NO_LEARNER, type Learner } from './LearnerFields';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

const PHONE_RE = /^\+?[0-9\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A class the owner manages, or a typed row of the "Events & schedule" section. */
export type EnrolTarget =
  | { kind: 'class'; cls: SchoolClass }
  | { kind: 'row'; showroomId: string; title: string; date?: string; price?: string };

interface Props {
  target: EnrolTarget;
  businessName?: string | null;
  buyer?: { full_name?: string | null; email?: string | null } | null;
  onClose: () => void;
}

const isFreeText = (price?: string) => !price?.trim() || /^(free|included)\b/i.test(price.trim());

export default function EnrolSheet({ target, businessName, buyer, onClose }: Props) {
  const { t } = useTranslation();
  const cls = target.kind === 'class' ? target.cls : null;
  const full = !!cls && cls.seats_left <= 0;
  const free = cls ? cls.is_free : isFreeText(target.kind === 'row' ? target.price : '');
  const [learner, setLearner] = useState<Learner>(cls?.for_children ? { ...NO_LEARNER, forChild: true } : NO_LEARNER);
  const [contact, setContact] = useState({ name: buyer?.full_name ?? '', phone: '', email: buyer?.email ?? '', notes: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ token: string; waitlisted: boolean } | null>(null);
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  const title = cls ? cls.name : target.kind === 'row' ? target.title : '';
  const when = cls ? `${t('site.classes.starts', { date: formatDay(cls.starts_on) })}${cls.schedule_text ? ` · ${cls.schedule_text}` : ''}` : target.kind === 'row' ? target.date ?? '' : '';
  const price = cls ? (cls.is_free ? t('site.classes.free') : classPrice(cls)) : target.kind === 'row' ? (target.price?.trim() || t('site.classes.free')) : '';
  const contactValid = !!contact.name.trim() && PHONE_RE.test(contact.phone.trim()) && EMAIL_RE.test(contact.email.trim());
  const canSend = contactValid && learnerReady(learner, !!cls?.for_children) && !sending;
  const gaps = missing([[!!cls?.for_children && !learner.forChild, t('site.missing.forMyChild')], [learner.forChild && !learner.name.trim(), t('site.missing.childName')], [learner.forChild && !learner.consent, t('site.missing.consent')], [!contact.name.trim(), t('site.missing.name')], [!PHONE_RE.test(contact.phone.trim()), t('site.missing.phone')], [!EMAIL_RE.test(contact.email.trim()), t('site.missing.email')]]);

  const send = async () => {
    setSending(true); setError('');
    try {
      const res = await enrol({
        ...(cls ? { class_id: cls.id } : target.kind === 'row' ? { showroom_id: target.showroomId, item_title: target.title, ...(target.date?.trim() ? { item_date: target.date.trim() } : {}) } : { class_id: '' }),
        ...learnerBody(learner),
        buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(),
        ...(contact.notes.trim() ? { notes: contact.notes.trim() } : {}),
      });
      setDone({ token: res.access_token, waitlisted: !!res.waitlisted });
    } catch (err) {
      setError((err as { error?: string })?.error || tx('site.enrol.failed', 'Could not send your enrolment. Please try again.'));
    } finally { setSending(false); }
  };

  const doneText = !done ? '' : done.waitlisted
    ? t('site.enrol.doneWaitlist')
    : free
      ? t('site.enrol.doneFree')
      : t('site.enrol.donePaid');

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div className="outline-none fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="enrol-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl" data-testid="enrol-sheet">
        <div className="flex items-center justify-between">
          <h2 id="enrol-title" className="font-semibold flex items-center gap-2">
            {done ? <Check className="w-5 h-5 text-success" aria-hidden="true" /> : <GraduationCap className="w-5 h-5 text-primary" aria-hidden="true" />}
            {done ? (done.waitlisted ? t('site.enrol.onWaitlist') : free ? t('site.enrol.signedUp') : t('site.enrol.sent')) : full ? t('site.enrol.joinWaitlist') : free ? t('site.classes.signUp') : t('site.classes.enrol')}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('site.close')}><X className="w-5 h-5" /></button>
        </div>
        <div className="rounded-xl bg-secondary/40 p-3" data-testid="enrol-summary">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{[when, price, businessName].filter(Boolean).join(' · ')}</p>
          {cls && <p className="text-sm" data-testid="enrol-seats">{full ? t('site.enrol.classFull') : t('site.classes.placesLeft', { count: cls.seats_left })}</p>}
        </div>

        {done ? (
          <div className="space-y-3 text-sm" role="status">
            <p>{doneText}</p>
            <Link href={`/order/${done.token}`} className="inline-flex w-full items-center justify-center rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground">{t('site.enrol.view')}</Link>
            <p className="text-xs text-muted-foreground">{t('site.enrol.linkPrivate')}</p>
          </div>
        ) : (
          <>
            {full && <p className="text-sm rounded-xl border border-border/60 p-3">{t('site.enrol.waitlistExplain')}</p>}
            <LearnerFields value={learner} onChange={setLearner} idPrefix="enrol" childOnly={!!cls?.for_children} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{learner.forChild ? t('site.enrol.detailsGuardian') : t('site.enrol.details')}</legend>
              <Label htmlFor="enrol-name" className="sr-only">{t('site.form.fullName')}</Label>
              <Input id="enrol-name" autoComplete="name" placeholder={t('site.form.fullName')} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-phone" className="sr-only">{t('site.form.phone')}</Label>
              <Input id="enrol-phone" type="tel" autoComplete="tel" placeholder={t('site.form.phone')} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-email" className="sr-only">{t('site.form.email')}</Label>
              <Input id="enrol-email" type="email" autoComplete="email" placeholder={t('site.form.email')} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-notes" className="sr-only">{t('site.enrol.notesLabel')}</Label>
              <textarea id="enrol-notes" rows={2} maxLength={2000} placeholder={t('site.enrol.notesPlaceholder')} value={contact.notes}
                onChange={(e) => setContact({ ...contact, notes: e.target.value })} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <MissingHint items={(canSend || sending) ? [] : gaps} />
            <Button className="w-full rounded-full h-11" onClick={send} disabled={!canSend}>
              {sending ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">{t('site.form.sending')}</span></> : full ? t('site.enrol.joinWaitlist') : free ? t('site.classes.signUp') : t('site.enrol.send')}
            </Button>
            <p className="text-xs text-muted-foreground">{free ? t('site.enrol.freeNote') : t('site.enrol.paidNote')}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
