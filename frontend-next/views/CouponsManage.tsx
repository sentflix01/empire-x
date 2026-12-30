'use client'
import React, { useState, useEffect } from "react";
import client from "@/lib/api/client";
import { Tag, Plus, Trash2, Copy, Check, Loader2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { fromNow } from "@/lib/date";
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';
import { formatAmount } from "@/lib/money";

/** A coupon as /api/coupons/mine returns it. Money columns arrive as decimal strings. */
interface Coupon {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed" | string;
  discount_value: number | string;
  min_order: number | string | null;
  usage_limit: number | null;
  usage_count: number;
  expires_at: string | null;
  is_active: boolean;
}

function CouponsManage() {
  const locked = usePlanFeatures().locked('coupons');
  const { t } = useTranslation();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "", discount_type: "percentage", discount_value: "",
    min_order: "", usage_limit: "", expires_at: ""
  });

  useEffect(() => {
    loadCoupons();
  }, []);

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const { data } = await client.get("/api/coupons/mine");
      setCoupons(Array.isArray(data) ? data : []);
    } catch { toast.error("Failed to load coupons"); }
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!form.code || !form.discount_value) {
      toast.error(t('common.required'));
      return;
    }
    setSaving(true);
    try {
      const { data } = await client.post("/api/coupons", {
        code: form.code.toUpperCase(),
        discount_type: form.discount_type,
        discount_value: parseFloat(form.discount_value),
        min_order: form.min_order ? parseFloat(form.min_order) : 0,
        usage_limit: form.usage_limit ? parseInt(form.usage_limit) : null,
        expires_at: form.expires_at || null,
      });
      setCoupons(prev => [data, ...prev]);
      setForm({ code: "", discount_type: "percentage", discount_value: "", min_order: "", usage_limit: "", expires_at: "" });
      setShowForm(false);
      toast.success("Coupon created!");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to create coupon"));
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await client.delete(`/api/coupons/${id}`);
      setCoupons(prev => prev.filter(c => c.id !== id));
      toast.success("Coupon deleted");
    } catch { toast.error("Failed to delete coupon"); }
  };

  const handleToggle = async (id: string) => {
    try {
      const { data } = await client.patch(`/api/coupons/${id}/toggle`);
      setCoupons(prev => prev.map(c => c.id === id ? data : c));
      toast.success(data.is_active ? "Coupon activated" : "Coupon paused");
    } catch { toast.error("Failed to update coupon"); }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(code);
      toast.success("Code copied!");
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const generateCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    // Random numbers from the browser's crypto, so one shop's codes don't reveal the next (252 = 7 × 36: no bias).
    let code = "";
    while (code.length < 8) {
      const [byte] = crypto.getRandomValues(new Uint8Array(1));
      if (byte < 252) code += chars[byte % chars.length];
    }
    setForm(f => ({ ...f, code }));
  };

  return (
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div data-page-guide="coupons-header" className="flex items-center gap-3">
            <Tag className="w-6 h-6 text-primary" />
            <div>
              <h1 className="font-display text-2xl font-bold">{t('common.coupons')}</h1>
              <p className="text-sm text-muted-foreground">Create discount codes for your customers. {t('coupons.allBusinesses')}</p>
            </div>
          </div>
          <Button data-page-guide="coupons-create-btn"
            onClick={() => setShowForm(!showForm)}
            disabled={locked}
            size="sm"
            className="rounded-full bg-primary hover:bg-primary-hover"
          >
            <Plus className="w-4 h-4 mr-1" /> New Coupon
          </Button>
        </div>

        {locked && <div className="mb-5"><PlanNote text={t('billing.toolNeeds.coupons')} tier="premium" testId="coupons-plan-note" /></div>}

        {/* Create Form */}
        {showForm && !locked && (
          <div className="bg-card rounded-2xl border border-border/50 p-5 mb-5 space-y-4">
            <h2 className="font-semibold text-sm">New Discount Code</h2>

            <div className="flex gap-2">
              <div data-page-guide="page-form" className="flex-1">
                <Label>Coupon Code</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="SAVE20"
                  className="mt-1 font-mono tracking-widest"
                />
              </div>
              <div className="flex items-end">
                <Button variant="outline" size="sm" className="h-10 rounded-xl" onClick={generateCode}>
                  Generate
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Discount Type</Label>
                <Select value={form.discount_type} onValueChange={v => setForm(f => ({ ...f, discount_type: v }))}>
                  <SelectTrigger className="mt-1 h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Discount Value</Label>
                <Input
                  type="number"
                  value={form.discount_value}
                  onChange={e => setForm(f => ({ ...f, discount_value: e.target.value }))}
                  placeholder={form.discount_type === "percentage" ? "20" : "50"}
                  className="mt-1 h-10"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Min. Order</Label>
                <Input type="number" value={form.min_order} onChange={e => setForm(f => ({ ...f, min_order: e.target.value }))} placeholder="0" className="mt-1 h-10" />
              </div>
              <div>
                <Label>Usage Limit</Label>
                <Input type="number" value={form.usage_limit} onChange={e => setForm(f => ({ ...f, usage_limit: e.target.value }))} placeholder="Unlimited" className="mt-1 h-10" />
              </div>
              <div>
                <Label>Expires At</Label>
                <Input type="date" value={form.expires_at} onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))} className="mt-1 h-10" />
              </div>
            </div>

            <div className="flex gap-2">
              <Button data-page-guide="page-form-save" onClick={handleCreate} disabled={saving} className="flex-1 h-10 rounded-full bg-primary">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t('common.create')}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)} className="h-10 rounded-full">
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Coupon List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : coupons.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-2xl border border-border/50">
            <Tag className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold">No coupons yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Create discount codes to boost your sales</p>
          </div>
        ) : (
          <div className="space-y-3">
            {coupons.map(c => {
              const isExpired = c.expires_at && new Date() > new Date(c.expires_at);
              const isExhausted = !!c.usage_limit && c.usage_count >= c.usage_limit;
              const isInactive = !c.is_active || isExpired || isExhausted;

              return (
                <div key={c.id} className={`bg-card rounded-2xl border p-4 transition-opacity ${isInactive ? "opacity-60 border-border/30" : "border-border/50"}`}>
                  <div data-page-guide="coupons-list" className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono font-bold text-lg tracking-widest text-primary">{c.code}</span>
                        <button data-page-guide="coupons-copy" onClick={() => handleCopy(c.code)} className="p-1 rounded hover:bg-secondary transition-colors">
                          {copied === c.code ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
                        </button>
                        {isInactive && <Badge variant="outline" className="text-xs text-destructive border-destructive/30">{isExpired ? t('coupons.expired') : isExhausted ? "Used up" : t('common.inactive')}</Badge>}
                      </div>
                      <p className="text-sm font-semibold">
                        {c.discount_type === "percentage" ? `${formatAmount(c.discount_value)}% off` : `${formatAmount(c.discount_value)} ETB off`}
                        {Number(c.min_order) > 0 && <span className="text-muted-foreground font-normal"> on orders over {formatAmount(c.min_order)} ETB</span>}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span data-page-guide="coupons-usage">Used: {c.usage_count}{c.usage_limit ? `/${c.usage_limit}` : ""}</span>
                        {c.expires_at && <span>Expires: {fromNow(c.expires_at)}</span>}
                      </div>
                    </div>
                    <button onClick={() => handleDelete(c.id)} aria-label={t('coupons.deleteCoupon', { code: c.code })} className="p-2 rounded-full hover:bg-destructive-subtle hover:text-destructive text-muted-foreground transition-colors ml-2">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button data-page-guide="coupons-toggle" onClick={() => handleToggle(c.id)}
                      className={`p-2 rounded-full transition-colors ml-1 ${c.is_active ? 'text-success hover:bg-success-subtle' : 'text-muted-foreground hover:bg-secondary'}`}
                      title={c.is_active ? 'Pause coupon' : 'Activate coupon'}>
                      {c.is_active
                        ? <ToggleRight className="w-5 h-5" />
                        : <ToggleLeft className="w-5 h-5" />
                      }
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
  );
}

export default function CouponsManagePage() {
  return <ErrorBoundary><CouponsManage /></ErrorBoundary>;
}
