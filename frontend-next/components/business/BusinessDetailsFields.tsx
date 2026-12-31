'use client';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SOCIAL_NAMES, SOCIAL_NETWORKS, type DetailsForm, type DetailsText } from '@/lib/businessDetails';

export type DetailsErrors = Record<string, string>;
interface Props { value: DetailsForm; errors: DetailsErrors; onChange: (next: DetailsForm) => void }

/** One text box with its hint and, after a refused save, what to correct. */
function Field({ name, label, hint, error, multiline, ...input }: {
  name: string; label: string; hint?: string; error?: string; multiline?: boolean;
  value: string; onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  type?: string; inputMode?: 'numeric' | 'url' | 'tel'; placeholder?: string; maxLength?: number;
}) {
  const id = `business-${name.replaceAll('_', '-')}`;
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const shared = { id, 'aria-describedby': notes, 'aria-invalid': error ? true : undefined, ...input };
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {multiline ? <Textarea {...shared} rows={4} className="mt-1" /> : <Input {...shared} className="mt-1 h-11" />}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function useField({ value, errors, onChange }: Props) {
  const { t } = useTranslation();
  const text = (name: DetailsText) => ({
    name, value: value[name], error: errors[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [name]: e.target.value }),
  });
  return { t, text };
}

/** WhatsApp, Telegram, website and social links. */
export function ContactLinksFields(props: Props) {
  const { t, text } = useField(props);
  const { value, errors, onChange } = props;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t('businessForm.details.linksHint')}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field {...text('whatsapp')} label="WhatsApp" type="tel" placeholder="+251 91 234 5678" maxLength={30} />
        <Field {...text('telegram')} label="Telegram" placeholder="@mybusiness" maxLength={60} />
      </div>
      <Field {...text('website')} label={t('businessForm.details.website')} inputMode="url" placeholder="https://example.com" maxLength={300} />
      <div className="grid gap-4 sm:grid-cols-2">
        {SOCIAL_NETWORKS.map((network) => (
          <Field key={network} name={network} label={SOCIAL_NAMES[network]} error={errors[network]} inputMode="url" placeholder={`${network}.com/…`} maxLength={300}
            value={value.social_links[network] ?? ''} onChange={(e) => onChange({ ...value, social_links: { ...value.social_links, [network]: e.target.value } })} />
        ))}
      </div>
    </div>
  );
}

/** Who sells: legal name, registration and trade licence. The owner chooses what customers see. */
export function LegalFields(props: Props) {
  const { t, text } = useField(props);
  const { value, onChange } = props;
  const show = (key: 'show_license' | 'show_manager', label: string) => (
    <label className="flex min-h-10 items-center gap-2 text-sm">
      <input type="checkbox" checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} /> {label}
    </label>
  );
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t('businessForm.details.legalHint')}</p>
      <div>
        <Label htmlFor="business-seller-kind">{t('businessForm.details.sellerKind')}</Label>
        <select id="business-seller-kind" value={value.seller_kind} onChange={(e) => onChange({ ...value, seller_kind: e.target.value })}
          className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">{t('businessForm.details.sellerKindNone')}</option>
          <option value="registered">{t('businessDetails.registered')}</option>
          <option value="individual">{t('businessDetails.individual')}</option>
        </select>
      </div>
      <Field {...text('legal_name')} label={t('businessForm.details.legalName')} hint={t('businessForm.details.legalNameHint')} maxLength={150} />
      <Field {...text('manager_name')} label={t('businessForm.details.managerName')} maxLength={120} />
      {show('show_manager', t('businessForm.details.showManager'))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field {...text('registration_number')} label={t('businessForm.details.registrationNumber')} maxLength={60} />
        <Field {...text('license_number')} label={t('businessForm.details.licenseNumber')} maxLength={60} />
        <Field {...text('license_issuer')} label={t('businessForm.details.licenseIssuer')} maxLength={150} />
        <Field {...text('license_valid_until')} label={t('businessForm.details.licenseValidUntil')} type="date" />
      </div>
      {show('show_license', t('businessForm.details.showLicense'))}
      <Field {...text('tin')} label={t('businessForm.details.tin')} hint={t('businessForm.details.tinHint')} inputMode="numeric" maxLength={20} />
    </div>
  );
}

export function ReturnPolicyField(props: Props) {
  const { t, text } = useField(props);
  return <Field {...text('return_policy')} multiline label={t('businessForm.details.returnPolicy')} hint={t('businessForm.details.returnPolicyHint')} placeholder={t('businessForm.details.returnPolicyPlaceholder')} maxLength={2000} />;
}
