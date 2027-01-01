'use client'
import React, { useState, useEffect } from "react";
import client from "@/lib/api/client";
import { Copy, Check, Gift, Users, Star, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorBody, apiErrorMessage } from '@/lib/apiErrorMessage';

/** What the server awards (backend/routes/referral.ts): the inviter, and the friend. */
const REFERRER_POINTS = 50;
const REFEREE_POINTS = 20;

/** GET /api/referral/my-code (backend routes/referral.ts). */
interface ReferralData {
  code: string;
  referral_link: string;
  referrals: number;
  total_referred: number;
  /** Points actually earned from referrals (point_transactions). */
  earned: number;
}

function Referral() {
  const { t } = useTranslation();
  const [referralData, setReferralData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [applyCode, setApplyCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [points, setPoints] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [refRes, profileRes] = await Promise.allSettled([
        client.get("/api/referral/my-code"),
        client.get("/api/profiles/me"),
      ]);
      if (refRes.status === "fulfilled") setReferralData(refRes.value.data);
      if (profileRes.status === "fulfilled") setPoints(profileRes.value.data?.points ?? null);
    } catch (err: any) {
      toast.error(apiErrorMessage(err, t('common.error')));
    }
    setLoading(false);
  };

  const copyCode = async () => {
    if (!referralData?.code) return;
    await navigator.clipboard.writeText(referralData.code);
    setCodeCopied(true);
    toast.success(t('referral.copied'));
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const copyLink = async () => {
    if (!referralData?.referral_link) return;
    await navigator.clipboard.writeText(referralData.referral_link);
    setLinkCopied(true);
    toast.success(t('referral.copied'));
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const shareLink = async () => {
    if (!referralData?.referral_link) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('referral.shareTitle'),
          text: t('referral.shareText', { points: REFEREE_POINTS }),
          url: referralData.referral_link,
        });
      } catch (err: any) {
        // User cancelled share — not an error worth toasting
        if (err?.name !== 'AbortError') copyLink();
      }
    } else {
      copyLink();
    }
  };

  const handleApply = async () => {
    if (!applyCode.trim()) return;
    setApplying(true);
    try {
      const { data } = await client.post("/api/referral/apply", { code: applyCode.trim() });
      toast.success(t('referral.applied', { points: data.points_awarded ?? REFEREE_POINTS }));
      setApplyCode("");
      loadData();
    } catch (e) {
      // The server sends no error code here, so its two known refusals are told apart by status.
      const status = apiErrorBody(e)?.status;
      toast.error(status === 404 ? t('referral.invalidCode') : status === 409 ? t('referral.alreadyApplied') : apiErrorMessage(e, t('referral.applyFailed')));
    }
    setApplying(false);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    // Room at the end on phones, so the floating buttons do not cover "Apply".
    <div className="max-w-lg mx-auto space-y-4 pb-32 md:pb-0">
      {/* Header */}
      <div className="flex items-center gap-3 pt-1">
        <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center shrink-0">
          <Gift className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">{t('referral.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('referral.subtitle')}</p>
        </div>
      </div>

      {/* Stats row */}
      <div data-page-guide="referral-stats" className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-border/50 rounded-2xl p-4 text-center">
          <div className="w-8 h-8 rounded-full bg-primary-subtle flex items-center justify-center mx-auto mb-2">
            <Users className="w-4 h-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">{referralData?.total_referred ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{t('referral.totalReferrals')}</p>
        </div>
        <div className="bg-card border border-border/50 rounded-2xl p-4 text-center">
          <div className="w-8 h-8 rounded-full bg-primary-subtle flex items-center justify-center mx-auto mb-2">
            <Star className="w-4 h-4 text-rating" />
          </div>
          <p className="text-2xl font-bold">{referralData?.earned ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{t('referral.bonusEarned')}</p>
        </div>
        <div className="bg-card border border-border/50 rounded-2xl p-4 text-center">
          <div className="w-8 h-8 rounded-full bg-primary-subtle flex items-center justify-center mx-auto mb-2">
            <Gift className="w-4 h-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">{points ?? "—"}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{t('referral.yourPoints')}</p>
        </div>
      </div>

      {/* How it works */}
      <div className="bg-primary rounded-2xl p-5 text-white">
        <h2 className="font-bold text-base mb-3">{t('referral.howItWorks')}</h2>
        <div className="space-y-2.5">
          {[
            { step: "1", text: t('referral.step1') },
            { step: "2", text: t('referral.step2') },
            { step: "3", text: t('referral.step3', { mine: REFERRER_POINTS, theirs: REFEREE_POINTS }) },
          ].map(({ step, text }) => (
            <div key={step} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                {step}
              </span>
              <p className="text-sm text-white">{text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Your referral code */}
      <div className="bg-card border border-border/50 rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-sm">{t('referral.yourCode')}</h2>
        <div data-page-guide="referral-code" className="flex items-center gap-2">
          <div className="flex-1 bg-secondary/50 rounded-xl px-4 py-3 font-mono text-lg font-bold tracking-widest text-primary text-center select-all">
            {referralData?.code ?? "—"}
          </div>
          <Button variant="outline" size="icon" onClick={copyCode} aria-label={codeCopied ? t('referral.codeCopied') : t('referral.copyCode')} className="h-12 w-12 rounded-xl shrink-0">
            {codeCopied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>

        <div className="space-y-2">
          <label htmlFor="referral-link" className="block text-xs text-muted-foreground font-medium">{t('referral.link')}</label>
          <div data-page-guide="referral-copy" className="flex items-center gap-2">
            <Input
              id="referral-link"
              readOnly
              value={referralData?.referral_link ?? ""}
              className="text-xs rounded-xl bg-secondary/30 border-border/50 h-9"
            />
            <Button variant="outline" size="icon" onClick={copyLink} aria-label={linkCopied ? t('referral.linkCopied') : t('referral.copyLink')} className="h-9 w-9 rounded-xl shrink-0">
              {linkCopied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>

        <Button data-page-guide="referral-share"
          onClick={shareLink}
          className="w-full rounded-full bg-primary hover:bg-primary-hover font-semibold"
        >
          <Share2 className="w-4 h-4 mr-2" />
          {t('referral.shareWithFriends')}
        </Button>
      </div>

      {/* Apply a referral code */}
      <div className="bg-card border border-border/50 rounded-2xl p-5 space-y-3">
        <div>
          <h2 className="font-semibold text-sm">{t('referral.haveCode')}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{t('referral.haveCodeHint', { points: REFEREE_POINTS })}</p>
        </div>
        <div data-page-guide="referral-apply" className="flex gap-2">
          <Input
            value={applyCode}
            onChange={e => setApplyCode(e.target.value.toUpperCase())}
            placeholder={t('referral.codePlaceholder')}
            aria-label={t('referral.codeLabel')}
            maxLength={8}
            className="rounded-xl font-mono tracking-wider uppercase"
            onKeyDown={e => { if (e.key === "Enter") handleApply(); }}
          />
          <Button
            onClick={handleApply}
            disabled={applying || !applyCode.trim()}
            className="rounded-xl bg-primary hover:bg-primary-hover shrink-0"
          >
            {applying ? t('referral.applying') : t('common.apply')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ReferralPage() {
  return <ErrorBoundary><Referral /></ErrorBoundary>;
}
