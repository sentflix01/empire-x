'use client';
import SafeImage from '@/components/ui/SafeImage';
/**
 * AccountSettings — clean single-tab account settings.
 * Removed Notifications and Privacy tabs (clutter).
 * Shows profile picture at top, edit profile shortcut, change password.
 */
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Lock, Eye, EyeOff, Edit2, Camera, ChevronRight, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { entities, type UserProfile } from '@/lib/api/entities';
import { getPushPermission, isPushOn, subscribeToPush, unsubscribeFromPush } from '@/lib/push';
import { BellOff } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { serverText } from '@/lib/serverText';
import TwoFactorSettings from '@/components/settings/TwoFactorSettings';
import SignInPhone from '@/components/settings/SignInPhone';

function ChangePasswordForm() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) { toast.error(t('account.pwTooShort')); return; }
    if (next !== confirm) { toast.error(t('account.pwMismatch')); return; }
    setSaving(true);
    try {
      await client.put('/api/auth/change-password', { current_password: current, new_password: next });
      toast.success(t('account.pwChanged'));
      setCurrent(''); setNext(''); setConfirm(''); setExpanded(false);
    } catch (err: any) {
      toast.error(serverText(t, apiErrorMessage(err, t('account.pwFailed'))));
    }
    setSaving(false);
  }

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <button data-page-guide="settings-password"
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors"
      >
        <div className="w-9 h-9 rounded-xl bg-primary-subtle flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 text-left">
          <p className="text-sm font-semibold">{t('account.changePassword')}</p>
          <p className="text-xs text-muted-foreground">{t('account.changePasswordHint')}</p>
        </div>
        <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>
      {expanded && (
        <form onSubmit={handleSubmit} className="px-4 pb-4 space-y-3 border-t border-border/40">
          <div data-page-guide="page-form" className="pt-3">
            <label htmlFor="pw-current" className="text-xs font-medium text-muted-foreground">{t('account.currentPassword')}</label>
            <div className="relative mt-1">
              <input id="pw-current" autoComplete="current-password" type={showCurrent ? 'text' : 'password'} value={current} onChange={e => setCurrent(e.target.value)}
                placeholder={t('account.currentPasswordPlaceholder')}
                className="w-full h-11 px-3 pr-10 text-sm bg-secondary/50 border border-border/50 rounded-xl outline-none focus:ring-1 focus:ring-primary/30" />
              <button type="button" onClick={() => setShowCurrent(v => !v)} aria-label={showCurrent ? t('account.hidePassword') : t('account.showPassword')} aria-pressed={showCurrent} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground">
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="pw-new" className="text-xs font-medium text-muted-foreground">{t('account.newPassword')}</label>
            <div className="relative mt-1">
              <input id="pw-new" autoComplete="new-password" type={showNext ? 'text' : 'password'} value={next} onChange={e => setNext(e.target.value)}
                placeholder={t('account.newPasswordPlaceholder')}
                className="w-full h-11 px-3 pr-10 text-sm bg-secondary/50 border border-border/50 rounded-xl outline-none focus:ring-1 focus:ring-primary/30" />
              <button type="button" onClick={() => setShowNext(v => !v)} aria-label={showNext ? t('account.hidePassword') : t('account.showPassword')} aria-pressed={showNext} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground">
                {showNext ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="pw-confirm" className="text-xs font-medium text-muted-foreground">{t('account.confirmPassword')}</label>
            <input id="pw-confirm" autoComplete="new-password" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              placeholder={t('account.confirmPasswordPlaceholder')}
              className="w-full h-11 px-3 text-sm bg-secondary/50 border border-border/50 rounded-xl outline-none focus:ring-1 focus:ring-primary/30 mt-1" />
          </div>
          <button data-page-guide="page-form-save" type="submit" disabled={saving || !current || !next || !confirm}
            className="w-full h-11 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors">
            {saving ? t('product.saving') : t('account.changePassword')}
          </button>
        </form>
      )}
    </div>
  );
}

function AccountSettingsView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [pushPerm, setPushPerm] = useState(() => getPushPermission());
  const [pushOn, setPushOn] = useState(() => isPushOn(user?.id));
  const [pushLoading, setPushLoading] = useState(false);

  const displayName = typeof user?.full_name === 'string' ? user.full_name : t('account.userFallback');
  const userEmail   = typeof user?.email    === 'string' ? user.email    : '';
  const initial     = displayName.charAt(0).toUpperCase() || 'E';
  const avatarUrl   = (profile?.avatar_url as string) || '';

  useEffect(() => {
    if (!user?.id) return;
    entities.UserProfile.filter({ user_id: user.id }).then(profiles => {
      if (profiles.length > 0) setProfile(profiles[0] as UserProfile);
    }).catch(() => {});
  }, [user?.id]);

  useEffect(() => { setPushOn(isPushOn(user?.id)); }, [user?.id]);

  const handlePushToggle = async () => {
    if (!user?.id) return;
    setPushLoading(true);
    if (pushOn) {
      const ok = await unsubscribeFromPush();
      if (ok) { setPushOn(false); toast.success(t('account.pushDisabled')); }
      else toast.error(t('account.pushDisableFailed'));
    } else {
      const ok = await subscribeToPush(user.id);
      const permission = getPushPermission();
      setPushPerm(permission);
      if (ok) { setPushOn(true); toast.success(t('account.pushEnabled')); }
      else toast.error(t(permission === 'granted' ? 'push.failed' : 'account.pushDenied'));
    }
    setPushLoading(false);
  };

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-8">

      {/* ── Profile card at top ── */}
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        {/* Cover gradient */}
        <div className="h-20 bg-primary" />
        {/* Avatar + name */}
        <div className="px-5 pb-4">
          <div className="flex items-end justify-between -mt-10 mb-3">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl ring-4 ring-card overflow-hidden bg-primary flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                {avatarUrl
                  ? <SafeImage fill={false} width={800} height={600} loading="lazy" src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                  : initial}
              </div>
              <Link href="/profile/edit" aria-label={t('account.changePhoto')}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary hover:bg-primary-hover flex items-center justify-center shadow transition-colors">
                <Camera className="w-3 h-3 text-white" aria-hidden="true" />
              </Link>
            </div>
            <Link data-page-guide="settings-edit" href="/profile/edit"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/60 bg-secondary/40 hover:bg-secondary text-xs font-semibold transition-colors">
              <Edit2 className="w-3 h-3" />
              {t('account.editProfile')}
            </Link>
          </div>
          <h2 data-page-guide="settings-header" className="text-lg font-bold">{displayName}</h2>
          <p className="text-sm text-muted-foreground">{userEmail}</p>
        </div>
      </div>

      {/* ── Account info (read-only) ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">{t('account.info')}</p>
        <div className="bg-card rounded-2xl border border-border/50 divide-y divide-border/40">
          <div data-page-guide="settings-email" className="px-4 py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground mb-0.5">{t('checkout.email')}</p>
            <p className="text-sm font-semibold">{userEmail || '—'}</p>
          </div>
          <SignInPhone />
          <div className="px-4 py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground mb-0.5">{t('account.displayName')}</p>
            <p className="text-sm font-semibold">{profile?.display_name || displayName || '—'}</p>
          </div>
          {profile?.location && (
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-muted-foreground mb-0.5">{t('account.location')}</p>
              <p className="text-sm font-semibold">{profile.location}</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Security ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">{t('account.security')}</p>
        <ChangePasswordForm />
        <TwoFactorSettings />
      </div>

      {/* ── Notifications ── */}
      {getPushPermission() !== 'unsupported' && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">{t('account.notifications')}</p>
          <div data-page-guide="settings-notifications" className="bg-card rounded-2xl border border-border/50 px-4 py-3.5 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pushOn ? 'bg-primary-subtle' : 'bg-secondary/50'}`}>
              {pushOn ? <Bell className="w-4 h-4 text-primary" /> : <BellOff className="w-4 h-4 text-muted-foreground" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">{t('account.push')}</p>
              <p className="text-xs text-muted-foreground">
                {pushOn ? t('account.pushOn')
                  : pushPerm === 'denied' ? t('account.pushBlockedHint')
                  : t('account.pushOff')}
              </p>
            </div>
            {pushPerm !== 'denied' && (
              <Switch
                checked={pushOn}
                onCheckedChange={() => { void handlePushToggle(); }}
                disabled={pushLoading}
                aria-label={t('account.push')}
                className="shrink-0 duration-200 data-[state=checked]:bg-primary data-[state=unchecked]:bg-secondary"
              />
            )}
            {pushPerm === 'denied' && <span className="text-[10px] text-muted-foreground shrink-0">{t('account.blocked')}</span>}
          </div>
        </div>
      )}

    </div>
  );
}

export default function AccountSettingsViewPage() {
  return <ErrorBoundary><AccountSettingsView /></ErrorBoundary>;
}
