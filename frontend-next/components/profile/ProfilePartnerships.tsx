'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';
import { profilePartnershipsApi, type ProfilePartnership } from '@/lib/api/profilePartnerships';
import { entities } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import PurchaseModal from '@/components/checkout/PurchaseModal';
import SafeImage from '@/components/ui/SafeImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Store, Handshake, ShoppingBag, Clock, Copy, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import '@/lib/english/billing';
import '@/lib/english/partners';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { promptText } from '@/lib/confirmAction';

type ProfileData = { user_id: string; display_name?: string };
type BusinessData = { id: string; business_name: string };
type ProductData = { id: string; title: string; description?: string; price: number; currency?: string; images?: string };

const defaultEndDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date.toISOString().slice(0, 10);
};

export default function ProfilePartnerships({ profile }: { profile: ProfileData }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const [storefronts, setStorefronts] = useState<ProfilePartnership[]>([]);
  const [mine, setMine] = useState<ProfilePartnership[]>([]);
  const [businesses, setBusinesses] = useState<BusinessData[]>([]);
  const [offerings, setOfferings] = useState<ProductData[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [commissionRows, setCommissionRows] = useState<Array<Record<string, unknown>>>([]);
  const [payoutRows, setPayoutRows] = useState<Array<Record<string, unknown>>>([]);
  const [earned, setEarned] = useState<Record<string, number>>({});
  const [selectedBusiness, setSelectedBusiness] = useState('');
  const partnersLocked = usePlanFeatures(selectedBusiness || null).locked('partner_sales');
  const [rate, setRate] = useState('10');
  const [endsAt, setEndsAt] = useState(defaultEndDate);
  const [busy, setBusy] = useState(false);
  const [purchase, setPurchase] = useState<{ product: ProductData; partnership: ProfilePartnership } | null>(null);

  const reload = useCallback(async () => {
    const publicRows = await profilePartnershipsApi.forProfile(profile.user_id).catch(() => []);
    setStorefronts(publicRows);
    if (!user) return;
    const ownedRows = await profilePartnershipsApi.mine().catch(() => []);
    setMine(ownedRows);
    const [earnings, payouts] = await Promise.all([
      profilePartnershipsApi.commissions().catch(() => ({ commissions: [], totals: { earnedByCurrency: {}, paidByCurrency: {} } })),
      profilePartnershipsApi.payouts().catch(() => []),
    ]);
    setCommissionRows(earnings.commissions);
    setEarned(earnings.totals.earnedByCurrency ?? {});
    setPayoutRows(payouts);
    if (user.id !== profile.user_id) {
      const ownBusinesses = await entities.Business.filter({ owner_id: user.id }, '-created_at', 50).catch(() => []);
      setBusinesses(ownBusinesses as BusinessData[]);
    }
  }, [profile.user_id, user]);

  useEffect(() => { void reload(); }, [reload]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedBusiness) { setOfferings([]); setSelectedProductIds([]); return; }
    void profilePartnershipsApi.products(selectedBusiness).then(rows => {
      if (!cancelled) { setOfferings(rows); setSelectedProductIds([]); }
    }).catch(() => {
      if (!cancelled) { setOfferings([]); setSelectedProductIds([]); toast.error(t('partners.loadOfferingsFailed')); }
    });
    return () => { cancelled = true; };
  }, [selectedBusiness, t]);

  const invites = mine.filter(row => row.profile_owner_id === user?.id && row.status === 'pending');
  const ownedStorefronts = storefronts.filter(row => row.profile_owner_id === profile.user_id);

  const invite = async () => {
    if (!selectedBusiness) { toast.error(t('partners.chooseBusinessFirst')); return; }
    setBusy(true);
    try {
      await profilePartnershipsApi.create({
        business_id: selectedBusiness,
        profile_owner_id: profile.user_id,
        commission_rate: Number(rate),
        ends_at: new Date(`${endsAt}T23:59:59`).toISOString(),
        product_ids: selectedProductIds,
      });
      toast.success(t('partners.offerSent'));
      setSelectedBusiness('');
      setSelectedProductIds([]);
      await reload();
    } catch (error) {
      toast.error(apiErrorMessage(error, t('partners.offerFailed')));
    } finally { setBusy(false); }
  };

  const decide = async (id: string, accepted: boolean) => {
    setBusy(true);
    try {
      if (accepted) await profilePartnershipsApi.accept(id);
      else await profilePartnershipsApi.decline(id);
      toast.success(accepted ? t('partners.accepted') : t('partners.declined'));
      await reload();
    } catch (error) { toast.error(apiErrorMessage(error, t('partners.updateFailed'))); }
    finally { setBusy(false); }
  };

  const endDeal = async (id: string) => {
    setBusy(true);
    try { await profilePartnershipsApi.terminate(id); toast.success(t('partners.ended')); await reload(); }
    catch (error) { toast.error(apiErrorMessage(error, t('partners.endFailed'))); }
    finally { setBusy(false); }
  };

  const recordPayout = async (partnershipId: string) => {
    const eligible = commissionRows.filter(row => row.partnership_id === partnershipId && row.status === 'earned');
    if (!eligible.length) return;
    // One dialog: the confirmation and the optional payment reference (audit NB-331).
    const reference = await promptText({
      title: t('partners.confirmPayout', { amount: eligible.reduce((sum, row) => sum + Number(row.amount || 0), 0).toLocaleString(), currency: String(eligible[0].currency || 'ETB'), count: eligible.length }),
      label: t('partners.referencePrompt'),
      maxLength: 200,
      confirmLabel: t('confirmDialog.recordPayout'),
    });
    if (reference === null) return;
    setBusy(true);
    try {
      await profilePartnershipsApi.recordPayout(partnershipId, eligible.map(row => String(row.id)), reference);
      toast.success(t('partners.payoutRecorded'));
      await reload();
    } catch (error) { toast.error(apiErrorMessage(error, t('partners.payoutFailed'))); }
    finally { setBusy(false); }
  };

  if (!user && ownedStorefronts.length === 0) return null;

  return (
    <section className="space-y-3" aria-label={t('partners.sectionLabel')}>
      {invites.length > 0 && (
        <div className="rounded-2xl border border-primary/30 bg-primary-subtle/80 p-4 space-y-3">
          <h3 className="font-semibold flex items-center gap-2"><Handshake className="w-4 h-4 text-primary" /> {t('partners.offersTitle')}</h3>
          {invites.map(deal => (
            <div key={deal.id} className="rounded-xl border bg-card p-3 space-y-2">
              <p className="text-sm">{t('partners.offerBody', { business: deal.business_name, rate: (Number(deal.commission_rate) * 100).toFixed(1), date: new Date(deal.ends_at).toLocaleDateString() })}</p>
              <p className="text-xs text-muted-foreground">{t('partners.acceptNote')}</p>
              <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void decide(deal.id, true)}>{t('partners.accept')}</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(deal.id, false)}>{t('partners.decline')}</Button></div>
            </div>
          ))}
        </div>
      )}

      {user && (mine.some(deal => deal.status === 'active') || commissionRows.length > 0 || payoutRows.length > 0) && (
        <div className="rounded-2xl border border-border/50 bg-card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{t('partners.commissionsTitle')}</h3><span className="font-bold text-primary text-right">{Object.entries(earned).map(([currency, amount]) => `${amount.toLocaleString()} ${currency}`).join(' · ') || t('partners.noUnpaid')}</span></div>
          <p className="text-xs text-muted-foreground">{t('partners.commissionsNote')}</p>
          {mine.filter(deal => deal.status === 'active').map(deal => <div key={deal.id} className="flex flex-wrap justify-between items-center gap-2 border-t pt-2 text-sm"><span>{deal.business_name} · {(Number(deal.commission_rate) * 100).toFixed(1)}% · {t('partners.until', { date: new Date(deal.ends_at).toLocaleDateString() })}</span>{deal.profile_owner_id === user.id ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void endDeal(deal.id)}>{t('partners.end')}</Button> : <Button size="sm" variant="outline" disabled={busy || !commissionRows.some(row => row.partnership_id === deal.id && row.status === 'earned')} onClick={() => void recordPayout(deal.id)}>{t('partners.recordPayout')}</Button>}</div>)}
          {commissionRows.slice(0, 10).map((row, index) => <div key={String(row.id ?? index)} className="flex justify-between gap-3 border-t pt-2 text-xs"><span>{String(row.business_name)} · {String(row.product_title)}{Number(row.adjustment_count) > 0 && <span className="block text-muted-foreground">{t('partners.adjustments', { amount: Number(row.adjustment_delta).toLocaleString(), currency: String(row.currency), count: Number(row.adjustment_count) })}</span>}</span><span className="shrink-0 text-right">{Number(row.amount).toLocaleString()} {String(row.currency)} · {String(row.status)}</span></div>)}
          {payoutRows.slice(0, 10).map((row, index) => <div key={String(row.id ?? index)} className="flex justify-between border-t pt-2 text-xs"><span>{t('partners.manualPayout')} · {String(row.business_name)} · {new Date(String(row.paid_at)).toLocaleDateString()}{row.payment_reference ? ` · ${t('partners.ref', { ref: String(row.payment_reference) })}` : ''}</span><span>{Number(row.amount).toLocaleString()} {String(row.currency)}</span></div>)}
        </div>
      )}

      {user && user.id !== profile.user_id && businesses.length > 0 && (
        <div className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
          <h3 className="font-semibold flex items-center gap-2"><Handshake className="w-4 h-4 text-primary" /> {t('partners.inviteTitle', { name: profile.display_name || t('partners.thisProfile') })}</h3>
          <p className="text-xs text-muted-foreground">{t('partners.inviteNote')}</p>
          <div className="grid sm:grid-cols-3 gap-2">
            <Select value={selectedBusiness} onValueChange={setSelectedBusiness}><SelectTrigger><SelectValue placeholder={t('partners.yourBusiness')} /></SelectTrigger><SelectContent>{businesses.map(b => <SelectItem key={b.id} value={b.id}>{b.business_name}</SelectItem>)}</SelectContent></Select>
            <Input aria-label={t('partners.commissionPercent')} type="number" min="0.01" max="50" step="0.01" value={rate} onChange={e => setRate(e.target.value)} placeholder={t('partners.commissionPlaceholder')} />
            <Input aria-label={t('partners.expiry')} type="date" value={endsAt} min={new Date().toISOString().slice(0, 10)} onChange={e => setEndsAt(e.target.value)} />
          </div>
          {partnersLocked && <PlanNote text={t('billing.toolNeeds.partners')} tier="pro" businessId={selectedBusiness} testId="partners-plan-note" />}
          {selectedBusiness && !partnersLocked && <fieldset className="rounded-xl border p-3 space-y-2" disabled={busy}>
            <legend className="px-1 text-sm font-medium">{t('partners.chooseOfferings')}</legend>
            {offerings.length === 0 ? <p className="text-xs text-muted-foreground">{t('partners.noOfferings')}</p> : offerings.map(product => <label key={product.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selectedProductIds.includes(product.id)} onChange={event => setSelectedProductIds(current => event.target.checked ? [...current, product.id] : current.filter(id => id !== product.id))} />
              <span className="flex-1">{product.title}</span><span className="text-muted-foreground">{Number(product.price).toLocaleString()} {product.currency}</span>
            </label>)}
          </fieldset>}
          <Button disabled={busy || partnersLocked || !selectedBusiness || !rate || !endsAt || selectedProductIds.length === 0} onClick={() => void invite()}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t('partners.sendOffer')}</Button>
        </div>
      )}

      {ownedStorefronts.length > 0 && (
        <div className="space-y-3">
          {ownedStorefronts.map(deal => (
            <div key={deal.id} className="rounded-2xl border border-border/50 bg-card overflow-hidden">
              <div className="flex items-center gap-3 border-b border-border/50 bg-secondary/30 p-4">
                {deal.business_logo_url ? <SafeImage src={deal.business_logo_url} alt="" className="w-10 h-10 rounded-xl object-cover" /> : <div className="w-10 h-10 rounded-xl bg-primary-subtle text-primary flex items-center justify-center"><Store className="w-5 h-5" /></div>}
                <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wide text-muted-foreground">{t('partners.storefrontBy', { name: deal.profile_owner_name })}</p><h3 className="font-semibold truncate">{deal.business_name}</h3><p className="text-xs text-muted-foreground">{(Number(deal.commission_rate) * 100).toFixed(1)}% {t('partners.commissionUntil', { date: new Date(deal.ends_at).toLocaleDateString() })}</p></div>
                <Button size="icon" variant="ghost" aria-label={t('partners.copyLink')} onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/profile/${profile.user_id}?partner=${deal.share_code}`); toast.success(t('partners.linkCopied')); }}><Copy className="w-4 h-4" /></Button>
              </div>
              {deal.business_description && <p className="px-4 pt-3 text-sm text-muted-foreground">{deal.business_description}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4">
                {(deal.products ?? []).map(product => <button key={product.id} className="text-left rounded-xl border border-border/50 overflow-hidden hover:border-primary transition-colors" onClick={() => user && setPurchase({ product, partnership: deal })}>
                  {product.images ? <SafeImage src={(() => { try { return JSON.parse(product.images)[0]; } catch { return product.images; } })()} alt={product.title} className="aspect-square w-full object-cover bg-secondary/30" /> : <div className="aspect-square w-full bg-secondary/30 flex items-center justify-center"><ShoppingBag className="w-7 h-7 text-muted-foreground" /></div>}
                  <div className="p-2"><p className="text-sm font-medium line-clamp-2">{product.title}</p><p className="text-xs font-bold text-primary mt-1">{Number(product.price).toLocaleString()} {product.currency}</p></div>
                </button>)}
              </div>
              {new Date(deal.ends_at) <= new Date() && <p className="px-4 pb-3 text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {t('partners.expired')}</p>}
            </div>
          ))}
        </div>
      )}

      {purchase && user && <PurchaseModal
        item={{ ...purchase.product, product_type: 'product' }}
        seller={{ user_id: purchase.partnership.business_owner_id!, business_name: purchase.partnership.business_name }}
        buyer={user}
        partnershipCode={purchase.partnership.share_code}
        onClose={() => setPurchase(null)}
        onPurchased={() => { setPurchase(null); router.refresh(); }}
      />}
    </section>
  );
}
