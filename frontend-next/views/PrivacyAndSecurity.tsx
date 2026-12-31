'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
   Lock, Eye,
  ChevronRight, CheckCircle, AlertTriangle, FileText, Mail,
  Database, UserX, ShieldCheck, MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { useTranslation } from 'react-i18next';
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
function PeopleList({ kind, title, undo, empty, done }: { kind: 'blocked' | 'muted' | 'restricted' | 'followers'; title: string; undo: string; empty: string; done?: string }) {
  const [people, setPeople] = useState<Array<{ user_id: string; display_name?: string | null }> | null>(null);
  useEffect(() => {
    client.get('/api/social/people', { params: { kind } }).then(({ data }) => setPeople(Array.isArray(data) ? data : [])).catch(() => setPeople([]));
  }, [kind]);
  const path = kind === 'blocked' ? 'block' : kind === 'muted' ? 'mute' : kind === 'restricted' ? 'restrict' : 'followers';
  return (
    <div className="px-4 py-3">
      <p className="text-sm font-semibold">{title}</p>
      {people === null ? <p className="text-xs text-muted-foreground">Loading…</p>
        : people.length === 0 ? <p className="text-xs text-muted-foreground">{empty}</p>
        : (
          <ul className="mt-1 divide-y divide-border/40">
            {people.map((p) => (
              <li key={p.user_id} className="flex min-h-11 items-center justify-between gap-2">
                <Link href={`/profile/${p.user_id}?view=personal`} className="truncate text-sm hover:underline">{p.display_name || 'Member'}</Link>
                <button type="button" onClick={async () => {
                  try { await client.delete(`/api/social/${path}/${p.user_id}`); setPeople((list) => (list ?? []).filter((x) => x.user_id !== p.user_id)); toast.success(done ?? `${undo} done`); }
                  catch { toast.error('Could not update'); }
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
      toast.error('Could not save this setting');
    }
  };
  const [dataAnalytics, setDataAnalytics] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);
  const [loadingExport, setLoadingExport] = useState(false);

  const handleExportData = async () => {
    setLoadingExport(true);
    try {
      await downloadMyData();
      toast.success('Data exported successfully');
    } catch { toast.error('Export failed'); }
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
            <h1 className="font-bold text-lg leading-tight">Privacy &amp; Security</h1>
            <p className="text-white text-xs">Control your data and account safety</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mt-3 bg-black/10 rounded-xl px-3 py-2">
          <CheckCircle className="w-3.5 h-3.5 text-white shrink-0" />
          <p className="text-xs text-white">Your account is protected. Data encrypted at rest and in transit.</p>
        </div>
      </div>

      {/* ── Messaging Privacy ── */}
      <Section title="Messaging Privacy" icon={Eye} iconColor="text-primary" iconBg="bg-primary-subtle">
        <SelectRow
          label="Last Seen & Online"
          description="Who can see when you were last active"
          value={privacy.presence_visibility}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'nobody', label: 'Nobody' },
          ]}
          onChange={v => savePrivacy({ presence_visibility: v as PrivacySettings['presence_visibility'] }, 'Last seen setting saved')}
        />
        <ToggleRow
          label="Read receipts"
          description="Show “Seen” when you read a message. If you turn this off, you won’t see when others read yours either."
          checked={privacy.read_receipts}
          onChange={v => savePrivacy({ read_receipts: v }, v ? 'Read receipts on' : 'Read receipts off')}
        />
        <SelectRow guide="privacy-messages"
          label="Who can message me"
          description="People who can start a new chat with you"
          value={privacy.message_policy}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'followers', label: 'My followers' },
            { value: 'nobody', label: 'Nobody' },
          ]}
          onChange={v => savePrivacy({ message_policy: v as PrivacySettings['message_policy'] }, 'Message setting saved')}
        />
      </Section>

      {/* ── Posts & Profile ── */}
      <Section title="Posts & Profile" icon={Eye} iconColor="text-success" iconBg="bg-success-subtle">
        <SelectRow guide="privacy-visibility"
          label="Who can see my posts"
          description="Posts and personal stories. Your name and photo stay visible. Unless you choose Everyone, new followers must ask you first."
          value={privacy.profile_visibility}
          options={[
            { value: 'public', label: 'Everyone' },
            { value: 'followers', label: 'My followers' },
            { value: 'private', label: 'Only me' },
          ]}
          onChange={v => savePrivacy({ profile_visibility: v as PrivacySettings['profile_visibility'] }, 'Post visibility saved')}
        />
        {privacy.profile_visibility !== 'public' && (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            People who already follow you stay. <a href="#followers" className="font-medium text-primary underline underline-offset-2">Check your followers</a>
            {' · '}<Link href="/friends#follow-requests" className="font-medium text-primary underline underline-offset-2">See follow requests</Link>
          </p>
        )}
        <SelectRow
          label="Who can comment on my new posts"
          description="You can change it for any single post from its More menu"
          value={privacy.default_comment_policy}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'followers', label: 'My followers' },
            { value: 'off', label: 'No one' },
          ]}
          onChange={v => savePrivacy({ default_comment_policy: v as PrivacySettings['default_comment_policy'] }, 'Comment setting saved')}
        />
        <ToggleRow
          label="Appear in Search"
          description="Let other people find you by name"
          checked={privacy.searchable}
          onChange={v => savePrivacy({ searchable: v }, v ? 'You appear in search' : 'You no longer appear in search')}
        />
        <ToggleRow
          label="Show my reactions"
          description="Show your name in a post's “who reacted” list"
          checked={privacy.show_reactions}
          onChange={v => savePrivacy({ show_reactions: v }, 'Reaction setting saved')}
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
      <Section title="Followers" icon={Lock} iconColor="text-brand-secondary" iconBg="bg-brand-secondary-subtle">
        <p className="px-4 pt-3 text-xs text-muted-foreground">Removing someone stops them seeing posts for “My followers”. They aren’t told. They can follow you again, or ask to if your posts aren’t for everyone; to stop that, block them.</p>
        <PeopleList kind="followers" title="Your followers" undo="Remove" done="Follower removed" empty="No one follows you yet." />
      </Section>
      </div>

      {/* ── People you blocked, muted or restricted ── */}
      <Section guide="privacy-blocked" title="Blocked, Muted & Restricted" icon={Lock} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <PeopleList kind="blocked" title="Blocked" undo="Unblock" empty="You haven’t blocked anyone." />
        <PeopleList kind="muted" title="Muted" undo="Unmute" empty="You haven’t muted anyone." />
        <PeopleList kind="restricted" title="Restricted" undo="Unrestrict" empty="You haven’t restricted anyone." />
      </Section>

      {/* ── Account Security ── */}
      <Section title="Account Security" icon={Lock} iconColor="text-brand-secondary" iconBg="bg-brand-secondary-subtle">
        <LinkRow
          label="Change Password"
          description="Update your account password regularly"
          href="/account"
        />
        <LinkRow guide="privacy-standing"
          label="Account standing"
          description="Moderation decisions about you, and how to appeal them"
          href="/account/standing"
        />
        {/* Two-factor sign-in is set up on the Account page (components/settings/TwoFactorSettings.tsx). */}
        <LinkRow
          label="Two-Factor Authentication"
          description="Add a code from an authenticator app after your password"
          href="/account"
        />
        <div className="px-4 py-3.5 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            We recommend enabling Two-Factor Authentication to protect your wallet and business data.
          </p>
        </div>
      </Section>

      {/* ── Data & Analytics ── */}
      <Section title="Data & Analytics" icon={Database} iconColor="text-success" iconBg="bg-success-subtle">
        <ToggleRow
          label="Usage Analytics"
          description="Help improve Nodbusiness by sharing anonymous usage data"
          checked={dataAnalytics}
          onChange={setDataAnalytics}
        />
        <ToggleRow
          label="Marketing Emails"
          description="Receive product updates, offers, and announcements"
          checked={marketingEmails}
          onChange={setMarketingEmails}
        />
        <ButtonRow guide="privacy-export"
          label="Export My Data"
          description="Download a copy of your account data (JSON)"
          onClick={handleExportData}
          loading={loadingExport}
        />
      </Section>

      {/* ── Legal ── */}
      <Section title="Legal" icon={FileText} iconColor="text-muted-foreground" iconBg="bg-secondary">
        <LinkRow label="Privacy Policy" description="How we collect, use and protect your data" href="/service-agreement?tab=privacy" />
        <LinkRow label="Terms of Service" description="Rules and conditions for using Nodbusiness" href="/service-agreement?tab=terms" />
        <LinkRow label="Cookie Policy" description="The cookies we use and why" href="/service-agreement?tab=cookies" />
        <LinkRow label="Community Guidelines" description="What is allowed, how we enforce it and how to appeal" href="/community-guidelines" />
        <div className="px-4 py-3 flex items-start gap-2">
          <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            Privacy questions? Contact us at{' '}
            <a href={mailto("Privacy request")} className="text-primary underline">{CONTACT_EMAIL}</a>
          </p>
        </div>
      </Section>

      {/* ── Danger Zone ── */}
      <Section title="Danger Zone" icon={UserX} iconColor="text-destructive" iconBg="bg-destructive-subtle">
        <ButtonRow
          label="Deactivate Account"
          description="Temporarily hide your profile and content"
          onClick={() => toast.info('Account deactivation coming soon. Contact support for now.')}
          danger
        />
        <ButtonRow guide="privacy-delete"
          label="Delete Account"
          description="Remove your personal data and your shop. Orders and payment records are kept for accounting."
          onClick={() => setDeleteOpen(true)}
          danger
        />
      </Section>

      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />

      <p className="text-center text-[10px] text-muted-foreground px-4">
        {LEGAL_NAME} · {LEGAL_ADDRESS} · {CONTACT_EMAIL}
        <br />Last updated {POLICIES_UPDATED}
      </p>
    </div>
  );
}

export default function PrivacyAndSecurityPage() {
  return <ErrorBoundary><PrivacyAndSecurityView /></ErrorBoundary>;
}
