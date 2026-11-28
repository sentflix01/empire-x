'use client';
/**
 * ProductOptionsManager — the owner adds options such as Size or Colour to a
 * product, each with its own stock and an optional price. Buyers pick one with
 * buttons in checkout; the server checks the stock and price (Business &
 * Commerce audit 2026-11-27, F-006). Backed by /api/variants. Shown on a saved
 * product only; hidden when product_variants is off.
 */
import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFeatureFlag } from '@/lib/useFeatureFlag';

interface Option { id: string; name: string; value: string; price: string | number | null; stock: number }
const EMPTY = { name: 'Size', value: '', price: '', stock: '' };

export default function ProductOptionsManager({ productId, productPrice }: { productId: string; productPrice?: number | string }) {
  const on = useFeatureFlag('product-variants', true);
  const [options, setOptions] = useState<Option[]>([]);
  const [draft, setDraft] = useState(EMPTY);
  const [stockEdits, setStockEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    client.get<Option[]>(`/api/variants/product/${encodeURIComponent(productId)}`)
      .then(({ data }) => { if (!cancelled) setOptions(Array.isArray(data) ? data : []); })
      .catch(() => { if (!cancelled) setError('Could not load the options.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId, on]);

  if (!on) return null;

  const add = async () => {
    setBusy(true); setError('');
    try {
      const { data } = await client.post<Option>(`/api/variants/product/${encodeURIComponent(productId)}`, {
        name: draft.name.trim(), value: draft.value.trim(), price: draft.price === '' ? null : Number(draft.price), stock: draft.stock === '' ? 0 : Number(draft.stock),
      });
      setOptions((list) => [...list, data]);
      setDraft({ ...EMPTY, name: draft.name });
      toast.success(`${data.name}: ${data.value} added`);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not add the option.'); }
    finally { setBusy(false); }
  };

  const saveStock = async (o: Option) => {
    const value = stockEdits[o.id];
    if (value === undefined) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.put<Option>(`/api/variants/${encodeURIComponent(o.id)}`, { stock: Number(value) });
      setOptions((list) => list.map((x) => (x.id === o.id ? data : x)));
      setStockEdits(({ [o.id]: _, ...rest }) => rest);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not save the stock.'); }
    finally { setBusy(false); }
  };

  const remove = async (o: Option) => {
    setBusy(true); setError('');
    try {
      await client.delete(`/api/variants/${encodeURIComponent(o.id)}`);
      setOptions((list) => list.filter((x) => x.id !== o.id));
    } catch { setError('Could not remove the option.'); }
    finally { setBusy(false); }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border/50 p-4" aria-labelledby="options-heading">
      <h2 id="options-heading" className="font-semibold">Options (size, colour…)</h2>
      <p className="text-sm text-muted-foreground">Buyers must choose one option when this product has options. Each keeps its own stock.</p>
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : options.length > 0 && (
        <ul className="space-y-2" data-testid="product-options">
          {options.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/50 p-2 text-sm">
              <span className="flex-1 min-w-32"><strong>{o.name}:</strong> {o.value}{o.price !== null && o.price !== '' ? ` · ${Number(o.price).toLocaleString()} ETB` : productPrice ? ` · ${Number(productPrice).toLocaleString()} ETB` : ''}</span>
              <Label htmlFor={`opt-stock-${o.id}`} className="sr-only">Stock of {o.value}</Label>
              <Input id={`opt-stock-${o.id}`} type="number" min={0} className="h-9 w-20" value={stockEdits[o.id] ?? String(o.stock)} onChange={(e) => setStockEdits((m) => ({ ...m, [o.id]: e.target.value }))} onBlur={() => void saveStock(o)} />
              <button type="button" onClick={() => void remove(o)} disabled={busy} className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${o.name} ${o.value}`}><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div><Label htmlFor="opt-name">Option</Label><Input id="opt-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Size" maxLength={40} className="mt-1 h-10" /></div>
        <div><Label htmlFor="opt-value">Value</Label><Input id="opt-value" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} placeholder="XL" maxLength={60} className="mt-1 h-10" /></div>
        <div><Label htmlFor="opt-stock">Stock</Label><Input id="opt-stock" type="number" min={0} value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} placeholder="0" className="mt-1 h-10" /></div>
        <div><Label htmlFor="opt-price">Price (optional)</Label><Input id="opt-price" type="number" min={1} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="Same as product" className="mt-1 h-10" /></div>
      </div>
      <Button type="button" variant="outline" className="rounded-full" onClick={add} disabled={busy || !draft.name.trim() || !draft.value.trim()}>
        <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add option
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
