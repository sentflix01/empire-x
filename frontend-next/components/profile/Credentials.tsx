'use client';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, ExternalLink, FileCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import RemoveWithReasonDialog from '@/components/ui/RemoveWithReasonDialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { deleteCredential, saveCredential, type Credential, type CredentialForm } from '@/lib/api/credentials';
import { apiErrorBody } from '@/lib/apiErrorMessage';

type Kind = Credential['kind'];
const KINDS = [['certificate', 'credentials.certificates', FileCheck], ['award', 'credentials.awards', Award]] as const;
const SMALL = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground';

/** YYYY-MM-DD as the reader writes dates; the day never moves with the time zone. */
const dateText = (day: string, language: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(language, { dateStyle: 'medium', timeZone: 'UTC' });

function CredentialDialog({ kind, saved, onClose, onSaved }: { kind: Kind; saved: Credential | null; onClose: () => void; onSaved: (c: Credential) => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CredentialForm>({
    kind, name: saved?.name ?? '', issuer: saved?.issuer ?? '', issued_year: saved?.issued_year ? String(saved.issued_year) : '',
    valid_until: saved?.valid_until ?? '', credential_number: saved?.credential_number ?? '', link: saved?.link ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const award = kind === 'award';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      onSaved(await saveCredential(form, saved?.id));
      toast.success(t('credentials.saved'));
      onClose();
    } catch (err) {
      const body = apiErrorBody(err);
      const fields = Array.isArray(body?.fields) ? body.fields : [];
      if (fields.length) {
        setErrors(Object.fromEntries(fields.map((f) => [String(f?.field), t(`credentials.error.${f?.field}`, { defaultValue: String(f?.message ?? '') })])));
        document.getElementById(`credential-${fields[0]?.field}`)?.focus();
      } else toast.error(typeof body?.error === 'string' ? body.error : t('credentials.saveFailed'));
      setBusy(false);
    }
  };
  const field = (name: Exclude<keyof CredentialForm, 'kind'>, label: string, input: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => {
    const id = `credential-${name}`;
    return (
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Input id={id} value={form[name]} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: e.target.value })}
          aria-invalid={errors[name] ? true : undefined} aria-describedby={[hint && `${id}-hint`, errors[name] && `${id}-error`].filter(Boolean).join(' ') || undefined}
          className="mt-1 h-11" {...input} />
        {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        {errors[name] && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-destructive">{errors[name]}</p>}
      </div>
    );
  };

  return (
    <Dialog open onOpenChange={(open: boolean) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(`credentials.${saved ? 'edit' : 'add'}.${kind}`)}</DialogTitle>
          <DialogDescription>{t('credentials.formHint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} noValidate className="space-y-4">
          {field('name', t('credentials.name'), { required: true, maxLength: 150, placeholder: t(award ? 'editProfile.awardNamePlaceholder' : 'credentials.namePlaceholder') })}
          {field('issuer', t('credentials.issuer'), { required: true, maxLength: 150, placeholder: t(award ? 'editProfile.awardIssuerPlaceholder' : 'credentials.issuerPlaceholder') })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field('issued_year', t('credentials.year'), { inputMode: 'numeric', maxLength: 4, placeholder: '2024' })}
            {!award && field('valid_until', t('credentials.validUntil'), { type: 'date' })}
          </div>
          {!award && field('credential_number', t('credentials.number'), { maxLength: 80 }, t('credentials.numberHint'))}
          {field('link', t('credentials.link'), { inputMode: 'url', maxLength: 300, placeholder: 'https://example.com' }, t('credentials.linkHint'))}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t('credentials.cancel')}</Button>
            <Button type="submit" disabled={busy}>{t('credentials.save')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Certificates and awards of a person, always with the line that Nodbusiness
 * did not check them. The owner adds, changes and removes them here. Visitors
 * see only the kinds that have something. An admin can remove a false one, with
 * a reason the person gets.
 */
export default function Credentials({ list, isOwner, isAdmin, onChange }: { list: Credential[]; isOwner: boolean; isAdmin: boolean; onChange: (next: Credential[]) => void }) {
  const { t, i18n } = useTranslation();
  const [editing, setEditing] = useState<{ kind: Kind; saved: Credential | null } | null>(null);
  const [removing, setRemoving] = useState<Credential | null>(null);

  const remove = async () => {
    if (!removing) return;
    try {
      await deleteCredential(removing.id);
      onChange(list.filter((c) => c.id !== removing.id));
    } catch { toast.error(t('credentials.removeFailed')); }
  };

  return (
    <>
      {KINDS.map(([kind, title, Icon]) => {
        const items = list.filter((c) => c.kind === kind);
        if (!items.length && !isOwner) return null;
        return (
          <section key={kind} aria-labelledby={`credentials-${kind}`} className="rounded-2xl border border-border/50 bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 id={`credentials-${kind}`} className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4" aria-hidden="true" />{t(title)}</h3>
              {isOwner && (
                <button type="button" onClick={() => setEditing({ kind, saved: null })} aria-label={t(`credentials.add.${kind}`)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-medium hover:bg-secondary">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />{t('editProfile.add')}
                </button>
              )}
            </div>
            {items.length > 0 ? (
              <>
                <p className="mt-1 text-xs text-muted-foreground">{t('credentials.notChecked')}</p>
                <ul className="mt-3 space-y-3">
                  {items.map((c) => (
                    <li key={c.id} className="flex items-start gap-3">
                      <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                        <p className="break-words text-sm font-medium text-foreground">{c.name}</p>
                        <p className="break-words">{[c.issuer, c.issued_year].filter(Boolean).join(' · ')}</p>
                        {c.credential_number && <p className="break-words">{t('credentials.numberShown', { number: c.credential_number })}</p>}
                        {c.valid_until && (
                          <p className={c.expired ? 'font-medium text-destructive' : undefined}>
                            {t(c.expired ? 'credentials.expiredOn' : 'credentials.validUntilShown', { date: dateText(c.valid_until, i18n.language) })}
                          </p>
                        )}
                        {c.link && (
                          <a href={c.link} target="_blank" rel="noopener noreferrer nofollow ugc" aria-label={t('credentials.openLink', { site: new URL(c.link).hostname, name: c.name })}
                            className="inline-flex min-h-6 items-center gap-1 font-medium text-primary hover:underline">
                            {new URL(c.link).hostname} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      {(isOwner || isAdmin) && (
                        <div className="flex shrink-0">
                          {isOwner && <button type="button" className={SMALL} aria-label={t('credentials.editItem', { name: c.name })} onClick={() => setEditing({ kind, saved: c })}><Pencil className="h-4 w-4" aria-hidden="true" /></button>}
                          <button type="button" className={SMALL} aria-label={t('editProfile.removeItem', { item: c.name })} onClick={() => setRemoving(c)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="mt-1 text-xs text-muted-foreground">{t(`credentials.empty.${kind}`)}</p>}
          </section>
        );
      })}
      {editing && (
        <CredentialDialog kind={editing.kind} saved={editing.saved} onClose={() => setEditing(null)}
          onSaved={(c) => onChange(editing.saved ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c])} />
      )}
      {removing && !isOwner && (
        <RemoveWithReasonDialog title={t('editProfile.removeItem', { item: removing.name })} onClose={() => setRemoving(null)}
          onRemove={async (reason) => { await deleteCredential(removing.id, reason); onChange(list.filter((c) => c.id !== removing.id)); }} />
      )}
      <ConfirmDialog open={Boolean(removing) && isOwner} onOpenChange={(open) => { if (!open) setRemoving(null); }} title={t('credentials.removeTitle')}
        description={removing?.name ?? ''} confirmLabel={t('credentials.remove')} cancelLabel={t('credentials.cancel')} onConfirm={remove} />
    </>
  );
}
