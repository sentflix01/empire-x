'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
   Lock, Eye,
  ChevronRight, CheckCircle, AlertTriangle, FileText, Mail,
  Database, UserX, ShieldCheck, MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { Switch } from '@/components/ui/switch';
import LocationSharingSettings from '@/components/settings/LocationSharingSettings';
import DeleteAccountDialog from '@/components/account/DeleteAccountDialog';
import { downloadMyData } from '@/lib/api/accountDeletion';
import ErrorBoundary from '@/components/ErrorBoundary';
import { CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, POLICIES_UPDATED, mailto } from '@/lib/legalIdentity';

/* ── Section wrapper ── */
function Section({ title, icon: Icon, iconColor = 'text-primary', iconBg = 'bg-primary-subtle', guide, children }: {
  title: string; icon: any; iconColor?: string; iconBg?: string; guide?: string; children: React.ReactNode;
}) {
  return (
    <div>
      <div data-page-guide={guide} className="flex items-center gap-2 px-1 mb-2">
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
function SelectRow({ label, description, value, options, onChange, guide }: {
  label: string; description: string; value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void; guide?: string;
}) {
  return (
    <div data-page-guide={guide} className="flex items-center gap-3 px-4 py-3.5">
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
function LinkRow({ label, description, href, danger, guide }: {
  label: string; description: string; href: string; danger?: boolean; guide?: string;
}) {
  return (
    <Link data-page-guide={guide} href={href}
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
function ButtonRow({ label, description, onClick, danger, loading, guide }: {
  label: string; description: string; onClick: () => void; danger?: boolean; loading?: boolean; guide?: string;
}) {
  return (
    <button data-page-guide={guide} onClick={onClick} disabled={loading}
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
function PeopleList({ kind, title, undo, empty, done }: { kind: 'blocked' | 'muted' | 'restricted' | 'followers'; title: string; undo: string; empty: string; done: string }) {
  const { t } = useTranslation();
  const [people, setPeople] = useState<Array<{ user_id: string; display_name?: string | null }> | null>(null);
  useEffect(() => {
    client.get('/api/social/people', { params: { kind } }).then(({ data }) => setPeople(Array.isArray(data) ? data : [])).catch(() => setPeople([]));
  }, [kind]);
  const path = kind === 'blocked' ? 'block' : kind === 'muted' ? 'mute' : kind === 'restricted' ? 'restrict' : 'followers';
  return (
    <div className="px-4 py-3">
      <p className="text-sm font-semibold">{title}</p>
      {people === null ? <p className="text-xs text-muted-foreground">{t('privacyPage.loading')}</p>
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
  const [loadingExport, setLoadingExport] = useState(false);

  const handleExportData = async () => {
    setLoadingExport(true);
    try {
      await downloadMyData();
      toast.success(t('privacyPage.exported'));
    } catch { toast.error(t('privacyPage.exportFailed')); }
    setLoadingExport(false);
  };

  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-10">

      {/* ── Hero header ── */}
      <div className="rounded-2xl overflow-hidden bg-primary p-5 text-white">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div data-page-guide="privacy-header">
            <h1 className="font-bold text-lg leading-tight">{t('privacyPage.title')}</h1>
            <p className="text-white text-xs">{t('privacyPage.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mt-3 bg-black/10 rounded-xl px-3 py-2">
          <CheckCircle className="w-3.5 h-3.5 text-white shrink-0" />
          <p className="text-xs text-white">{t('privacyPage.protected')}</p>
        </div>
      </div>

      {/* ── Messaging Privacy ── */}
      <Section title={t('privacyPage.messagingTitle')} icon={Eye} iconColor="text-primary" iconBg="bg-primary-subtle">
        <SelectRow
          label={t('privacyPage.lastSeen')}
          description={t('privacyPage.lastSeenHint')}
          value={privacy.presence_visibility}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'nobody', label: t('privacyPage.nobody') },
          ]}
          onChange={v => savePrivacy({ presence_visibility: v as PrivacySettings['presence_visibility'] }, t('privacyPage.lastSeenSaved'))}
        />
        <ToggleRow
          label={t('privacyPage.readReceipts')}
          description={t('privacyPage.readReceiptsHint')}
          checked={privacy.read_receipts}
          onChange={v => savePrivacy({ read_receipts: v }, v ? t('privacyPage.readReceiptsOn') : t('privacyPage.readReceiptsOff'))}
        />
        <SelectRow guide="privacy-messages"
          label={t('privacyPage.messagePolicy')}
          description={t('privacyPage.messagePolicyHint')}
          value={privacy.message_policy}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.myFollowers') },
            { value: 'nobody', label: t('privacyPage.nobody') },
          ]}
          onChange={v => savePrivacy({ message_policy: v as PrivacySettings['message_policy'] }, t('privacyPage.messagePolicySaved'))}
        />
      </Section>

      {/* ── Posts & Profile ── */}
      <Section title={t('privacyPage.postsTitle')} icon={Eye} iconColor="text-success" iconBg="bg-success-subtle">
        <SelectRow guide="privacy-visibility"
          label={t('privacyPage.postVisibility')}
          description={t('privacyPage.postVisibilityHint')}
          value={privacy.profile_visibility}
          options={[
            { value: 'public', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.myFollowers') },
            { value: 'private', label: t('privacyPage.onlyMe') },
          ]}
          onChange={v => savePrivacy({ profile_visibility: v as PrivacySettings['profile_visibility'] }, t('privacyPage.postVisibilitySaved'))}
        />
        {privacy.profile_visibility !== 'public' && (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            <Trans i18nKey="privacyPage.followersStay" components={{ a: <a href="#followers" className="font-medium text-primary underline underline-offset-2" /> }} />
            {' · '}<Link href="/friends#follow-requests" className="font-medium text-primary underline underline-offset-2">{t('privacyPage.seeFollowRequests')}</Link>
          </p>
        )}
        <SelectRow
          label={t('privacyPage.commentPolicy')}
          description={t('privacyPage.commentPolicyHint')}
          value={privacy.default_comment_policy}
          options={[
            { value: 'everyone', label: t('privacyPage.everyone') },
            { value: 'followers', label: t('privacyPage.myFollowers') },
            { value: 'off', label: t('privacyPage.noOne') },
          ]}
          onChange={v => savePrivacy({ default_comment_policy: v as PrivacySettings['default_comment_policy'] }, t('privacyPage.commentPolicySaved'))}
        />
        <ToggleRow
          label={t('privacyPage.searchable')}
          description={t('privacyPage.searchableHint')}
          checked={privacy.searchable}
          onChange={v => savePrivacy({ searchable: v }, v ? t('privacyPage.searchableOn') : t('privacyPage.searchableOff'))}
        />
        <ToggleRow
          label={t('privacyPage.showReactions')}
          description={t('privacyPage.showReactionsHint')}
          checked={privacy.show_reactions}
          onChange={v => savePrivacy({ show_reactions: v }, t('privacyPage.showReactionsSaved'))}
        />
      </Section>

      {/* ── My location: private unless turned on, friends only (DECISIONS 2026-12-31) ── */}
      <div id="location" className="scroll-mt-20">
        <Section guide="privacy-location" title={t('locationSharing.title')} icon={MapPin} iconColor="text-success" iconBg="bg-success-subtle">
          <LocationSharingSettings />
        </Section>
      </div>

      {/* ── Followers: remove one, so "My followers" posts stay with people you keep (QA pass 3, T-22) ── */}
      <div id="followers" className="scroll-mt-20">
      <Section title={t('privacyPage.followersTitle')} icon={Lock} iconColor="text-brand-secondary" iconBg="bg-brand-secondary-subtle">
        <p className="px-4 pt-3 text-xs text-muted-foreground">{t('privacyPage.followersHint')}</p>
        <PeopleList kind="followers" title={t('privacyPage.yourFollowers')} undo={t('privacyPage.remove')} done={t('privacyPage.followerRemoved')} empty={t('privacyPage.noFollowers')} />
      </Section>
      </div>

      {/* ── People you blocked, muted or restricted ── */}
      <Section guide="privacy-blocked" title={t('privacyPage.peopleTitle')} icon={Lock} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <PeopleList kind="blocked" title={t('privacyPage.blocked')} undo={t('privacyPage.unblock')} done={t('privacyPage.unblockDone')} empty={t('privacyPage.noBlocked')} />
        <PeopleList kind="muted" title={t('privacyPage.muted')} undo={t('privacyPage.unmute')} done={t('privacyPage.unmuteDone')} empty={t('privacyPage.noMuted')} />
        <PeopleList kind="restricted" title={t('privacyPage.restricted')} undo={t('privacyPage.unrestrict')} done={t('privacyPage.unrestrictDone')} empty={t('privacyPage.noRestricted')} />
      </Section>

      {/* ── Account Security ── */}
      <Section title={t('privacyPage.securityTitle')} icon={Lock} iconColor="text-brand-secondary" iconBg="bg-brand-secondary-subtle">
        <LinkRow
          label={t('privacyPage.changePassword')}
          description={t('privacyPage.changePasswordHint')}
          href="/account"
        />
        <LinkRow guide="privacy-standing"
          label={t('privacyPage.standing')}
          description={t('privacyPage.standingHint')}
          href="/account/standing"
        />
        {/* Two-factor sign-in is set up on the Account page (components/settings/TwoFactorSettings.tsx). */}
        <LinkRow
          label={t('privacyPage.twoFactor')}
          description={t('privacyPage.twoFactorHint')}
          href="/account"
        />
        <div className="px-4 py-3.5 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('privacyPage.twoFactorAdvice')}
          </p>
        </div>
      </Section>

      {/* ── Data & Analytics ── */}
      <Section title={t('privacyPage.dataTitle')} icon={Database} iconColor="text-success" iconBg="bg-success-subtle">
        <ToggleRow
          label={t('privacyPage.usageAnalytics')}
          description={t('privacyPage.usageAnalyticsHint')}
          checked={dataAnalytics}
          onChange={setDataAnalytics}
        />
        <ToggleRow
          label={t('privacyPage.marketingEmails')}
          description={t('privacyPage.marketingEmailsHint')}
          checked={marketingEmails}
          onChange={setMarketingEmails}
        />
        <ButtonRow guide="privacy-export"
          label={t('privacyPage.exportData')}
          description={t('privacyPage.exportDataHint')}
          onClick={handleExportData}
          loading={loadingExport}
        />
      </Section>

      {/* ── Legal ── */}
      <Section title={t('privacyPage.legalTitle')} icon={FileText} iconColor="text-muted-foreground" iconBg="bg-secondary">
        <LinkRow label={t('privacyPage.privacyPolicy')} description={t('privacyPage.privacyPolicyHint')} href="/service-agreement?tab=privacy" />
        <LinkRow label={t('privacyPage.terms')} description={t('privacyPage.termsHint')} href="/service-agreement?tab=terms" />
        <LinkRow label={t('privacyPage.cookies')} description={t('privacyPage.cookiesHint')} href="/service-agreement?tab=cookies" />
        <LinkRow label={t('privacyPage.guidelines')} description={t('privacyPage.guidelinesHint')} href="/community-guidelines" />
        <div className="px-4 py-3 flex items-start gap-2">
          <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            <Trans i18nKey="privacyPage.questions" values={{ email: CONTACT_EMAIL }}
              components={{ a: <a href={mailto('Privacy request')} className="text-primary underline" /> }} />
          </p>
        </div>
      </Section>

      {/* ── Danger Zone ── */}
      <Section title={t('privacyPage.dangerTitle')} icon={UserX} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <ButtonRow
          label={t('privacyPage.deactivate')}
          description={t('privacyPage.deactivateHint')}
          onClick={() => toast.info(t('privacyPage.deactivateSoon'))}
          danger
        />
        <ButtonRow guide="privacy-delete"
          label={t('privacyPage.delete')}
          description={t('privacyPage.deleteHint')}
          onClick={() => setDeleteOpen(true)}
          danger
        />
      </Section>

      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />

      <p className="text-center text-[10px] text-muted-foreground px-4">
        {LEGAL_NAME} · {LEGAL_ADDRESS} · {CONTACT_EMAIL}
        <br />{t('privacyPage.updated', { date: POLICIES_UPDATED })}
      </p>
    </div>
  );
}

export default function PrivacyAndSecurityPage() {
  return <ErrorBoundary><PrivacyAndSecurityView /></ErrorBoundary>;
}
