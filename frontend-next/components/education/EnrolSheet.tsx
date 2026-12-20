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
  const when = cls ? `Starts ${formatDay(cls.starts_on)}${cls.schedule_text ? ` · ${cls.schedule_text}` : ''}` : target.kind === 'row' ? target.date ?? '' : '';
  const price = cls ? classPrice(cls) : target.kind === 'row' ? (target.price?.trim() || 'Free') : '';
  const contactValid = !!contact.name.trim() && PHONE_RE.test(contact.phone.trim()) && EMAIL_RE.test(contact.email.trim());
  const canSend = contactValid && learnerReady(learner, !!cls?.for_children) && !sending;
  const gaps = missing([[!!cls?.for_children && !learner.forChild, '“For my child”'], [learner.forChild && !learner.name.trim(), "the child's first name"], [learner.forChild && !learner.consent, 'a tick in the consent box'], [!contact.name.trim(), 'your name'], [!PHONE_RE.test(contact.phone.trim()), 'a phone number'], [!EMAIL_RE.test(contact.email.trim()), 'an email address']]);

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
      setError((err as { error?: string })?.error || 'Could not send your enrolment. Please try again.');
    } finally { setSending(false); }
  };

  const doneText = !done ? '' : done.waitlisted
    ? 'You are on the waiting list. No place is held yet: if a place frees up, the school offers it to you and we email you.'
    : free
      ? 'You are signed up. We emailed you the details.'
      : 'Your place is held while the school confirms. Nothing is paid yet: once confirmed, your enrolment page shows how to pay the school directly.';

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="enrol-title" className="outline-none w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl" data-testid="enrol-sheet">
        <div className="flex items-center justify-between">
          <h2 id="enrol-title" className="font-semibold flex items-center gap-2">
            {done ? <Check className="w-5 h-5 text-success" aria-hidden="true" /> : <GraduationCap className="w-5 h-5 text-primary" aria-hidden="true" />}
            {done ? (done.waitlisted ? 'On the waiting list' : free ? 'Signed up' : 'Enrolment sent') : full ? 'Join the waiting list' : free ? 'Sign up' : 'Enrol'}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <div className="rounded-xl bg-secondary/40 p-3" data-testid="enrol-summary">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{[when, price, businessName].filter(Boolean).join(' · ')}</p>
          {cls && <p className="text-sm" data-testid="enrol-seats">{full ? 'This class is full.' : `${cls.seats_left} place${cls.seats_left === 1 ? '' : 's'} left`}</p>}
        </div>

        {done ? (
          <div className="space-y-3 text-sm" role="status">
            <p>{doneText}</p>
            <Link href={`/order/${done.token}`} className="inline-flex w-full items-center justify-center rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground">View my enrolment</Link>
            <p className="text-xs text-muted-foreground">We emailed you this link. Keep it private: anyone with it can see your enrolment.</p>
          </div>
        ) : (
          <>
            {full && <p className="text-sm rounded-xl border border-border/60 p-3">Join the waiting list and the school can offer you a place if one frees up. Nothing is held or paid now.</p>}
            <LearnerFields value={learner} onChange={setLearner} idPrefix="enrol" childOnly={!!cls?.for_children} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{learner.forChild ? 'Your details (parent or guardian)' : 'Your details'}</legend>
              <Label htmlFor="enrol-name" className="sr-only">Full name</Label>
              <Input id="enrol-name" autoComplete="name" placeholder="Full name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-phone" className="sr-only">Phone</Label>
              <Input id="enrol-phone" type="tel" autoComplete="tel" placeholder="Phone" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-email" className="sr-only">Email</Label>
              <Input id="enrol-email" type="email" autoComplete="email" placeholder="Email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="h-11" />
              <Label htmlFor="enrol-notes" className="sr-only">Anything the school should know (optional)</Label>
              <textarea id="enrol-notes" rows={2} maxLength={2000} placeholder="Anything the school should know, such as your level (optional)" value={contact.notes}
                onChange={(e) => setContact({ ...contact, notes: e.target.value })} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <MissingHint items={(canSend || sending) ? [] : gaps} />
            <Button className="w-full rounded-full h-11" onClick={send} disabled={!canSend}>
              {sending ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Sending</span></> : full ? 'Join the waiting list' : free ? 'Sign up' : 'Send enrolment'}
            </Button>
            <p className="text-xs text-muted-foreground">{free ? 'Free. No account needed.' : 'Nothing is charged now. The school confirms first; NodBusiness never receives your money.'}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
