'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/privacyPage';
import {
   Lock, Eye,
  ChevronRight, CheckCircle, AlertTriangle, FileText, Mail,
  Database, UserX, ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import ErrorBoundary from '@/components/ErrorBoundary';
import { CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, POLICIES_UPDATED, mailto } from '@/lib/legalIdentity';

/* ── Section wrapper ── */
function Section({ title, icon: Icon, iconColor = 'text-primary', iconBg = 'bg-primary-subtle', children }: {
  title: string; icon: any; iconColor?: string; iconBg?: string; children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 px-1 mb-2">
        <div className={`w-6 h-6 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
          <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
        </div>
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{title}</p>
      </div>
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden divide-y divide-border/40">
        {children}
      </div>
    </div>
  );
}

/* ── Row toggle ── */
function ToggleRow({ label, description, checked, onChange, disabled }: {
  label: string; description: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label}
        className="shrink-0 data-[state=checked]:bg-primary data-[state=unchecked]:bg-secondary" />
    </div>
  );
}

/* ── Select row ── */
function SelectRow({ label, description, value, options, onChange }: {
  label: string; description: string; value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label}
        className="h-9 rounded-xl border border-border bg-secondary/50 px-3 text-xs font-semibold outline-none shrink-0">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/* ── Link row ── */
function LinkRow({ label, description, href, danger }: {
  label: string; description: string; href: string; danger?: boolean;
}) {
  return (
    <Link href={href}
      className={`flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors ${danger ? 'text-destructive' : ''}`}>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${danger ? 'text-destructive' : ''}`}>{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
    </Link>
  );
}

/* ── Button row ── */
function ButtonRow({ label, description, onClick, danger, loading }: {
  label: string; description: string; onClick: () => void; danger?: boolean; loading?: boolean;
}) {
  return (
    <button onClick={onClick} disabled={loading}
      className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors text-left ${danger ? 'hover:bg-destructive-subtle' : ''}`}>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${danger ? 'text-destructive' : ''}`}>{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {loading
        ? <div className="w-4 h-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin shrink-0" />
        : <ChevronRight className={`w-4 h-4 shrink-0 ${danger ? 'text-destructive' : 'text-muted-foreground'}`} />}
    </button>
  );
}

interface PrivacySettings {
  profile_visibility: 'public' | 'followers' | 'private';
  searchable: boolean;
  default_comment_policy: 'everyone' | 'followers' | 'off';
  message_policy: 'everyone' | 'followers' | 'nobody';
  show_reactions: boolean;
  presence_visibility: 'everyone' | 'nobody';
  read_receipts: boolean;
}
const DEFAULT_PRIVACY: PrivacySettings = {
  profile_visibility: 'public', searchable: true, default_comment_policy: 'everyone', message_policy: 'everyone',
  show_reactions: true, presence_visibility: 'everyone', read_receipts: true,
};

/** People I blocked / muted / restricted, each with an undo button. */
function PeopleList({ kind, title, undo, done, empty }: { kind: 'blocked' | 'muted' | 'restricted'; title: string; undo: string; done: string; empty: string }) {
  const { t } = useTranslation();
  const [people, setPeople] = useState<Array<{ user_id: string; display_name?: string | null }> | null>(null);
  useEffect(() => {
    client.get('/api/social/people', { params: { kind } }).then(({ data }) => setPeople(Array.isArray(data) ? data : [])).catch(() => setPeople([]));
  }, [kind]);
  const path = kind === 'blocked' ? 'block' : kind === 'muted' ? 'mute' : 'restrict';
  return (
    <div className="px-4 py-3">
      <p className="text-sm font-semibold">{title}</p>
      {people === null ? <p className="text-xs text-muted-foreground">{t('common.loading')}</p>
        : people.length === 0 ? <p className="text-xs text-muted-foreground">{empty}</p>
        : (
          <ul className="mt-1 divide-y divide-border/40">
            {people.map((p) => (
              <li key={p.user_id} className="flex min-h-11 items-center justify-between gap-2">
                <Link href={`/profile/${p.user_id}?view=personal`} className="truncate text-sm hover:underline">{p.display_name || t('privacyPage.member')}</Link>
                <button type="button" onClick={async () => {
                  try { await client.delete(`/api/social/${path}/${p.user_id}`); setPeople((list) => (list ?? []).filter((x) => x.user_id !== p.user_id)); toast.success(done); }
                  catch { toast.error(t('privacyPage.updateFailed')); }
                }} className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold hover:bg-secondary">{undo}</button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function PrivacyAndSecurityView() {
  const { t } = useTranslation();
  const { logout } = useAuth();

  // Saved on the server (/api/social/privacy) and enforced there (lib/socialGraph.ts).
  const [privacy, setPrivacy] = useState<PrivacySettings>(DEFAULT_PRIVACY);
  useEffect(() => {
    client.get('/api/social/privacy').then(({ data }) => setPrivacy({ ...DEFAULT_PRIVACY, ...data })).catch(() => undefined);
  }, []);
  const savePrivacy = async (changes: Partial<PrivacySettings>, done: string) => {
    const before = privacy;
    setPrivacy({ ...privacy, ...changes });
    try {
      const { data } = await client.put('/api/social/privacy', changes);
      setPrivacy({ ...DEFAULT_PRIVACY, ...data });
      toast.success(done);
    } catch {
      setPrivacy(before);
      toast.error(t('privacyPage.saveFailed'));
    }
  };
  const [dataAnalytics, setDataAnalytics] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);
  // The real two-step sign-in status (audit NB-329): it is set up on /account.
  // null while loading or when the server does not offer it to this account.
  const [twoFactor, setTwoFactor] = useState<{ enabled: boolean; setup_allowed: boolean } | null>(null);
  useEffect(() => {
    let active = true;
    client.get('/api/auth/mfa/status')
      .then((r) => { if (active) setTwoFactor(r.data as { enabled: boolean; setup_allowed: boolean }); })
      .catch(() => { if (active) setTwoFactor(null); });
    return () => { active = false; };
  }, []);
  const twoFactorOffered = !!twoFactor && (twoFactor.enabled || twoFactor.setup_allowed);
  const [loadingExport, setLoadingExport] = useState(false);
  const [loadingDelete, setLoadingDelete] = useState(false);

  const handleExportData = async () => {
    setLoadingExport(true);
    try {
      // Full export: profile, posts, orders, messages sent, wallet ledger, etc.
      const res = await client.get('/api/auth/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'my-nodbusiness-data.json'; a.click();
      URL.revokeObjectURL(url);
      toast.success(t('privacyPage.exported'));
    } catch { toast.error(t('privacyPage.exportFailed')); }
    setLoadingExport(false);
  };

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const handleDeleteAccount = async () => {
    setLoadingDelete(true);
    try {
      await client.delete('/api/auth/me', { data: { password: deletePassword || undefined, confirm: deleteConfirm } });
      setDeleteOpen(false);
      toast.success(t('privacyPage.deleted'));
      logout('/');
    } catch (err: any) {
      toast.error(err?.error ?? t('privacyPage.deleteFailed'));
    }
    setLoadingDelete(false);
  };

  return (
    <div data-page-guide="privacy-header" className="max-w-lg mx-auto space-y-5 pb-10">

      {/* ── Hero header ── */}
      <div className="rounded-2xl overflow-hidden bg-primary p-5 text-white">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">{t('privacyPage.title')}</h1>
            <p className="text-white/75 text-xs">{t('privacyPage.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mt-3 bg-white/10 rounded-xl px-3 py-2">
          <CheckCircle className="w-3.5 h-3.5 text-white/80 shrink-0" />
          <p className="text-xs text-white/85">{t('privacyPage.protected')}</p>
        </div>
      </div>

      {/* ── Messaging Privacy ── */}
      <Section title={t('privacyPage.messagingSection')} icon={Eye} iconColor="text-primary" iconBg="bg-primary-subtle">
        <SelectRow
          label={t('privacyPage.lastSeen')}
          description={t('privacyPage.lastSeenHelp')}
          value={privacy.presence_visibility}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'nobody', label: t('privacyPage.nobody') },
          ]}
          onChange={v => savePrivacy({ presence_visibility: v as PrivacySettings['presence_visibility'] }, t('privacyPage.lastSeenSaved'))}
        />
        <ToggleRow
          label={t('privacyPage.receipts')}
          description={t('privacyPage.receiptsHelp')}
          checked={privacy.read_receipts}
          onChange={v => savePrivacy({ read_receipts: v }, v ? t('privacyPage.receiptsOn') : t('privacyPage.receiptsOff'))}
        />
        <SelectRow
          label={t('privacyPage.whoMessage')}
          description={t('privacyPage.whoMessageHelp')}
          value={privacy.message_policy}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.followers') },
            { value: 'nobody', label: t('privacyPage.nobody') },
          ]}
          onChange={v => savePrivacy({ message_policy: v as PrivacySettings['message_policy'] }, t('privacyPage.messageSaved'))}
        />
      </Section>

      {/* ── Posts & Profile ── */}
      <Section title={t('privacyPage.postsSection')} icon={Eye} iconColor="text-success" iconBg="bg-success-subtle">
        <SelectRow
          label={t('privacyPage.whoPosts')}
          description={t('privacyPage.whoPostsHelp')}
          value={privacy.profile_visibility}
          options={[
            { value: 'public', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.followers') },
            { value: 'private', label: t('privacyPage.onlyMe') },
          ]}
          onChange={v => savePrivacy({ profile_visibility: v as PrivacySettings['profile_visibility'] }, t('privacyPage.postsSaved'))}
        />
        <SelectRow
          label={t('privacyPage.whoComment')}
          description={t('privacyPage.whoCommentHelp')}
          value={privacy.default_comment_policy}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.followers') },
            { value: 'off', label: t('privacyPage.noOne') },
          ]}
          onChange={v => savePrivacy({ default_comment_policy: v as PrivacySettings['default_comment_policy'] }, t('privacyPage.commentSaved'))}
        />
        <ToggleRow
          label={t('privacyPage.inSearch')}
          description={t('privacyPage.inSearchHelp')}
          checked={privacy.searchable}
          onChange={v => savePrivacy({ searchable: v }, v ? t('privacyPage.searchOn') : t('privacyPage.searchOff'))}
        />
        <ToggleRow
          label={t('privacyPage.showReactions')}
          description={t('privacyPage.showReactionsHelp')}
          checked={privacy.show_reactions}
          onChange={v => savePrivacy({ show_reactions: v }, t('privacyPage.reactionSaved'))}
        />
      </Section>

      {/* ── People you blocked, muted or restricted ── */}
      <Section title={t('privacyPage.peopleSection')} icon={Lock} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <PeopleList kind="blocked" title={t('privacyPage.blocked.title')} undo={t('privacyPage.blocked.undo')} done={t('privacyPage.blocked.done')} empty={t('privacyPage.blocked.empty')} />
        <PeopleList kind="muted" title={t('privacyPage.muted.title')} undo={t('privacyPage.muted.undo')} done={t('privacyPage.muted.done')} empty={t('privacyPage.muted.empty')} />
        <PeopleList kind="restricted" title={t('privacyPage.restricted.title')} undo={t('privacyPage.restricted.undo')} done={t('privacyPage.restricted.done')} empty={t('privacyPage.restricted.empty')} />
      </Section>

      {/* ── Account Security ── */}
      <Section title={t('privacyPage.securitySection')} icon={Lock} iconColor="text-brand-secondary" iconBg="bg-brand-secondary-subtle">
        <LinkRow
          label={t('privacyPage.changePassword')}
          description={t('privacyPage.changePasswordHelp')}
          href="/account"
        />
        <LinkRow
          label={t('privacyPage.standing')}
          description={t('privacyPage.standingHelp')}
          href="/account/standing"
        />
        {twoFactorOffered && (
          <LinkRow
            label={t('privacyPage.twoFactor')}
            description={twoFactor!.enabled
              ? t('privacyPage.twoFactorOn')
              : t('privacyPage.twoFactorOff')}
            href="/account"
          />
        )}
        {twoFactorOffered && !twoFactor!.enabled && (
          <div className="px-4 py-3.5 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('privacyPage.twoFactorAdvice')}
            </p>
          </div>
        )}
      </Section>

      {/* ── Data & Analytics ── */}
      <Section title={t('privacyPage.dataSection')} icon={Database} iconColor="text-success" iconBg="bg-success-subtle">
        <ToggleRow
          label={t('privacyPage.usage')}
          description={t('privacyPage.usageHelp')}
          checked={dataAnalytics}
          onChange={setDataAnalytics}
        />
        <ToggleRow
          label={t('privacyPage.marketing')}
          description={t('privacyPage.marketingHelp')}
          checked={marketingEmails}
          onChange={setMarketingEmails}
        />
        <ButtonRow
          label={t('privacyPage.export')}
          description={t('privacyPage.exportHelp')}
          onClick={handleExportData}
          loading={loadingExport}
        />
      </Section>

      {/* ── Legal ── */}
      <Section title={t('privacyPage.legalSection')} icon={FileText} iconColor="text-muted-foreground" iconBg="bg-secondary">
        <LinkRow label={t('privacyPage.policy')} description={t('privacyPage.policyHelp')} href="/service-agreement?tab=privacy" />
        <LinkRow label={t('privacyPage.terms')} description={t('privacyPage.termsHelp')} href="/service-agreement?tab=terms" />
        <LinkRow label={t('privacyPage.cookies')} description={t('privacyPage.cookiesHelp')} href="/service-agreement?tab=cookies" />
        <LinkRow label={t('privacyPage.guidelines')} description={t('privacyPage.guidelinesHelp')} href="/community-guidelines" />
        <div className="px-4 py-3 flex items-start gap-2">
          <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            <Trans i18nKey="privacyPage.questions" values={{ email: CONTACT_EMAIL }}
              components={{ mail: <a href={mailto("Privacy request")} className="text-primary underline">{CONTACT_EMAIL}</a> }} />
          </p>
        </div>
      </Section>

      {/* ── Danger Zone ── */}
      <Section title={t('privacyPage.dangerSection')} icon={UserX} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <ButtonRow
          label={t('privacyPage.deactivate')}
          description={t('privacyPage.deactivateHelp')}
          onClick={() => toast.info(t('privacyPage.deactivateSoon'))}
          danger
        />
        <ButtonRow
          label={t('privacyPage.delete')}
          description={t('privacyPage.deleteHelp')}
          onClick={() => { setDeletePassword(''); setDeleteConfirm(''); setDeleteOpen(true); }}
          danger
          loading={loadingDelete}
        />
      </Section>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('privacyPage.deleteTitle')}</DialogTitle>
            <DialogDescription>
              {t('privacyPage.deleteBody')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="delete-password">{t('privacyPage.password')}</Label>
              <Input id="delete-password" type="password" autoComplete="current-password" value={deletePassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDeletePassword(e.target.value)}
                placeholder={t('privacyPage.passwordHint')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm">{t('privacyPage.typeDelete')}</Label>
              <Input id="delete-confirm" value={deleteConfirm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDeleteConfirm(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={loadingDelete}>{t('common.cancel')}</Button>
            <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleteConfirm !== 'DELETE' || loadingDelete}>
              {loadingDelete ? t('privacyPage.deleting') : t('privacyPage.deleteMine')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="text-center text-xs text-muted-foreground px-4">
        {LEGAL_NAME} · {LEGAL_ADDRESS} · {CONTACT_EMAIL}
        <br />{t('privacyPage.updated', { date: POLICIES_UPDATED })}
      </p>
    </div>
  );
}

export default function PrivacyAndSecurityPage() {
  return <ErrorBoundary><PrivacyAndSecurityView /></ErrorBoundary>;
}
