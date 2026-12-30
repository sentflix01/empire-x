'use client';
/**
 * DeliveryOptionsManager — the owner sets pickup and the areas they deliver
 * to, each with a fee, an optional free-delivery amount and a time. Buyers
 * choose one in checkout and the fee is part of the total, worked out by the
 * server (Business & Commerce audit 2026-11-27, F-004). Backed by
 * /api/businesses/:id/delivery (owner only). Hidden when checkout_delivery is off.
 */
import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Truck } from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useFeatureFlag } from '@/lib/useFeatureFlag';

interface ZoneDraft { name: string; fee: string; free_over: string; eta_text: string }
interface SavedZone { name: string; fee: number; free_over: number | null; eta_text: string | null }

const toDraft = (z: SavedZone): ZoneDraft => ({ name: z.name, fee: String(z.fee ?? 0), free_over: z.free_over ? String(z.free_over) : '', eta_text: z.eta_text ?? '' });
const EMPTY: ZoneDraft = { name: '', fee: '', free_over: '', eta_text: '' };

export default function DeliveryOptionsManager({ businessId }: { businessId: string }) {
  const on = useFeatureFlag('checkout-delivery', true);
  const [pickup, setPickup] = useState(true);
  // Menu orders (Food audit F-004): the earliest an order can be ready.
  const [prep, setPrep] = useState('30');
  const [zones, setZones] = useState<ZoneDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    client.get<{ pickup_enabled: boolean; order_prep_minutes?: number; zones: SavedZone[] }>(`/api/businesses/${encodeURIComponent(businessId)}/delivery`)
      .then(({ data }) => { if (!cancelled) { setPickup(data.pickup_enabled); setPrep(String(data.order_prep_minutes ?? 30)); setZones(data.zones.map(toDraft)); } })
      .catch(() => { if (!cancelled) setError('Could not load your delivery options.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [businessId, on]);

  if (!on) return null;

  const update = (i: number, patch: Partial<ZoneDraft>) => setZones((list) => list.map((z, j) => (j === i ? { ...z, ...patch } : z)));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const body = {
        pickup_enabled: pickup,
        order_prep_minutes: Math.max(0, Math.min(1440, Math.round(Number(prep || 0)))),
        zones: zones.filter((z) => z.name.trim()).map((z) => ({
          name: z.name.trim(), fee: Number(z.fee || 0), free_over: z.free_over ? Number(z.free_over) : null, eta_text: z.eta_text.trim() || null,
        })),
      };
      const { data } = await client.put<{ pickup_enabled: boolean; zones: SavedZone[] }>(`/api/businesses/${encodeURIComponent(businessId)}/delivery`, body);
      setPickup(data.pickup_enabled);
      setZones(data.zones.map(toDraft));
      toast.success('Delivery options saved');
    } catch (err) {
      setError((err as { error?: string })?.error ?? 'Could not save your delivery options.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="delivery-options" className="scroll-mt-20 rounded-2xl border border-border/50 bg-card p-4 space-y-4" aria-labelledby="delivery-options-heading">
      <div data-page-guide="biz-edit-delivery" className="flex items-center gap-2">
        <Truck className="w-5 h-5 text-primary" aria-hidden="true" />
        <h2 id="delivery-options-heading" className="font-semibold">Pickup and delivery</h2>
      </div>
      <p className="text-sm text-muted-foreground">Buyers choose one of these when they order, and see the fee in their total before they pay.</p>
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/50 p-3">
            <Label htmlFor="pickup-enabled" className="text-sm">Buyers can pick up from you (free)</Label>
            <Switch id="pickup-enabled" checked={pickup} onCheckedChange={setPickup} />
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/50 p-3">
            <Label htmlFor="order-prep" className="text-sm">Menu orders are ready at the earliest after</Label>
            <Input id="order-prep" type="number" min={0} max={1440} value={prep} onChange={(e) => setPrep(e.target.value)} className="h-10 w-20" />
            <span className="text-sm text-muted-foreground">minutes, inside your opening hours.</span>
          </div>

          {zones.length === 0 && <p className="text-sm text-muted-foreground">No delivery areas yet. Add the areas you deliver to and your fee for each.</p>}
          <ul className="space-y-3">
            {zones.map((z, i) => (
              <li key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-border/50 p-3 sm:grid-cols-4">
                <div className="col-span-2 sm:col-span-1">
                  <Label htmlFor={`zone-name-${i}`}>Area</Label>
                  <Input id={`zone-name-${i}`} value={z.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="Bole" maxLength={80} className="mt-1 h-10" />
                </div>
                <div>
                  <Label htmlFor={`zone-fee-${i}`}>Fee (ETB)</Label>
                  <Input id={`zone-fee-${i}`} type="number" min={0} inputMode="decimal" value={z.fee} onChange={(e) => update(i, { fee: e.target.value })} placeholder="0" className="mt-1 h-10" />
                </div>
                <div>
                  <Label htmlFor={`zone-free-${i}`}>Free over (optional)</Label>
                  <Input id={`zone-free-${i}`} type="number" min={1} inputMode="decimal" value={z.free_over} onChange={(e) => update(i, { free_over: e.target.value })} placeholder="2000" className="mt-1 h-10" />
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor={`zone-eta-${i}`}>Time (optional)</Label>
                    <Input id={`zone-eta-${i}`} value={z.eta_text} onChange={(e) => update(i, { eta_text: e.target.value })} placeholder="1–2 hours" maxLength={60} className="mt-1 h-10" />
                  </div>
                  <button type="button" onClick={() => setZones((list) => list.filter((_, j) => j !== i))} className="mb-2 text-muted-foreground hover:text-destructive" aria-label={`Remove ${z.name || 'this area'}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="rounded-full" onClick={() => setZones((list) => [...list, { ...EMPTY }])} disabled={zones.length >= 30}>
              <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add a delivery area
            </Button>
            <Button type="button" className="rounded-full" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save delivery options'}</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </>
      )}
    </section>
  );
}
