'use client';
import { useSearchParams } from 'next/navigation';
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import Link from 'next/link';
import React, { useState } from "react";
import client from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Loader2, AlertTriangle } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useTranslation } from "react-i18next";
import '@/lib/english/auth';
import ErrorBoundary from '@/components/ErrorBoundary';

function ResetPassword() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const resetToken = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await client.post('/api/auth/reset-password', { token: resetToken, password: newPassword }, { headers: { 'X-Account-Mode': 'real' } });
      window.location.href = '/login';
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to reset password"));
    } finally {
      setLoading(false);
    }
  };

  if (!resetToken) {
    return (
      <AuthLayout icon={AlertTriangle} title={t('auth.invalidResetLink')} subtitle={t('auth.invalidResetSubtitle')}
        footer={<Link href="/forgot-password" className="text-primary font-medium hover:underline">{t('auth.requestNewLink')}</Link>}>
        <p className="text-sm text-foreground text-center">{t('auth.invalidLinkDesc')}</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout icon={Lock} title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">{t('auth.newPassword')}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input id="password" type="password" autoComplete="new-password"
              // eslint-disable-next-line jsx-a11y/no-autofocus -- the reset link opens a page with this one field (audit NB-070)
              autoFocus placeholder="••••••••"
              value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{t('auth.confirmPassword')}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input id="confirm" type="password" autoComplete="new-password" placeholder="••••••••"
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('auth.resetting')}</>) : t('auth.resetPassword')}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return <ErrorBoundary><ResetPassword /></ErrorBoundary>;
}
