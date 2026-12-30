'use client';
import React, { useState, useEffect } from "react";
import { TEXT_LIMITS } from "@/lib/textLimits";
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/lib/AuthContext";
import { entities } from "@/lib/api/entities";
import client from "@/lib/api/client";

import Link from "next/link";
import { ArrowLeft, ScanBarcode, Sparkles, X } from "lucide-react";
import BarcodeScanner from "@/components/products/BarcodeScanner";
import { importPhoto, lookupCode, productCategory, PRODUCT_CATEGORIES, SOURCE_LABEL, type ExistingProduct } from "@/lib/productScan";
import { apiErrorBody, apiErrorMessage } from "@/lib/apiErrorMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ImageUpload from "@/components/ui/ImageUpload";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { tx } from "@/lib/tx";
import ErrorBoundary from '@/components/ErrorBoundary';
import ProductOptionsManager from "@/components/products/ProductOptionsManager";

const CATEGORIES = PRODUCT_CATEGORIES;

type CheckoutBlocker = "no_business" | "no_plan" | "no_payment_method";

/** What the seller must do before buyers can order (the API's checkout_blocker). */
function blockerAdvice(blocker: CheckoutBlocker, businessId: string | null | undefined) {
  if (blocker === "no_plan") {
    return { description: tx("productForm.blocker.noPlan", "Publish your business website before buyers can see and order its products. A small website is free."), label: tx("productForm.blocker.choosePlan", "Choose a plan"), href: "/business/subscription" };
  }
  if (blocker === "no_payment_method" && businessId) {
    return { description: tx("productForm.blocker.noPayment", "Add a payment method so buyers know how to pay you."), label: tx("productForm.blocker.addPayment", "Add payment method"), href: `/business/edit?id=${encodeURIComponent(businessId)}#payment-accounts` };
  }
  return { description: tx("productForm.blocker.noBusiness", "Create a business and add a payment method so buyers know how to pay you."), label: tx("productForm.createBusiness", "Create business"), href: "/business/create" };
}

function ProductCreate() {
  const { t } = useTranslation();
  const params = useParams();
  const searchParams = useSearchParams();
  const paramId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const id = searchParams.get("id") || paramId;
  const isEdit = Boolean(id);
  const router = useRouter();
  const { user } = useAuth();
  // Opened from the owner's products or My business: go back there after saving.
  const fromBusiness = searchParams.get("business");
  const afterSave = fromBusiness ? `/business/inventory?business=${encodeURIComponent(fromBusiness)}` : searchParams.get("from") === "products" ? "/business/inventory" : "/marketplace";
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [generating, setGenerating] = useState(false);
  // The AI button shows only when the server has an AI provider (audit F-002).
  const [aiAvailable, setAiAvailable] = useState(false);
  const [images, setImages] = useState([]);
  const [form, setForm] = useState({ title: "", description: "", price: "", stock: "1", category: "", tags: "", status: "active" });
  // Filled by a scan; saved with the product so the next seller's scan finds it.
  const [barcode, setBarcode] = useState("");
  const [brand, setBrand] = useState("");
  const [unit, setUnit] = useState("");
  const [scanning, setScanning] = useState(false);
  const [looking, setLooking] = useState(false);
  const [scanNote, setScanNote] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const [alreadyMine, setAlreadyMine] = useState<ExistingProduct | null>(null);
  // The business that sells the product: checkout shows its payment details (audit FUNC-03).
  const [businesses, setBusinesses] = useState<Array<{ id: string; business_name?: string }>>([]);
  const [businessId, setBusinessId] = useState(searchParams.get("business") || "");
  const [businessesLoaded, setBusinessesLoaded] = useState(false);
  // A product needs a business, or buyers never see it (audit F-033).
  const needsBusiness = !isEdit && businessesLoaded && businesses.length === 0;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await client.get("/api/ai/status");
        if (!cancelled) setAiAvailable(res?.data?.configured === true);
      } catch { /* leave the button hidden */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (isEdit || !user?.id) return;
    let cancelled = false;
    entities.Business.filter({ owner_id: user.id }, "created_at", 50)
      .then((rows) => {
        if (cancelled) return;
        const list = (rows as Array<{ id: string; business_name?: string }>) ?? [];
        setBusinesses(list);
        setBusinessesLoaded(true);
        setBusinessId((current) => (current && list.some((b) => b.id === current)) ? current : list.length === 1 ? list[0].id : "");
      })
      .catch(() => { if (!cancelled) setBusinesses([]); });
    return () => { cancelled = true; };
  }, [isEdit, user?.id]);

  /** A scanned or typed code: fill the form from what the backend knows about it. */
  const handleCode = async (code: string) => {
    setScanning(false);
    setLooking(true);
    setAlreadyMine(null);
    setScanNote(null);
    try {
      const result = await lookupCode(code);
      if (result.kind === "text") { setScanNote({ tone: "warn", text: `${result.message} It says: "${result.text.slice(0, 80)}"` }); return; }
      setBarcode(result.gtin);
      if (result.source === "mine" && result.existing_product) { setAlreadyMine(result.existing_product); return; }
      const sug = result.suggestion;
      if (!sug) {
        setScanNote({ tone: "info", text: t('productForm.scan.unknown') });
        return;
      }
      const category = productCategory(sug.category, result.source);
      setForm(p => ({ ...p, title: sug.title || p.title, description: sug.description || p.description, category: category || p.category }));
      setBrand(sug.brand ?? "");
      setUnit(sug.unit ?? "");
      if (sug.image_url && images.length === 0) {
        try { setImages([await importPhoto(sug.image_url)] as never[]); }
        catch { toast.info(t('productForm.scan.photoFailed')); }
      }
      setScanNote({ tone: "info", text: t('productForm.scan.filled', { source: result.credit || SOURCE_LABEL[result.source] }) });
    } catch (err) {
      setScanNote({ tone: "warn", text: apiErrorMessage(err, t('productForm.scan.lookupFailed')) });
    } finally { setLooking(false); }
  };

  useEffect(() => {
    if (isEdit) loadProduct(user);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id]);

  const loadProduct = async (currentUser: { id?: string; role?: string } | null | undefined) => {
    if (!id) return;
    setLoading(true);
    try {
      const p = await entities.Product.get(id);
      if (p.seller_id !== currentUser?.id && currentUser?.role !== "admin") {
        toast.error(t('productForm.notYours'));
        router.push("/marketplace");
        return;
      }
      let imgs = [];
      try { imgs = JSON.parse((p.images as string) || "[]"); } catch { imgs = (p.images as string) ? [(p.images as string)] : []; }
      setImages(imgs);
      setBarcode((p.barcode as string) || "");
      setBrand((p.manufacturer as string) || "");
      setUnit((p.unit as string) && p.unit !== "pcs" ? (p.unit as string) : "");
      setForm({
        title: (p.title as string) || "",
        description: (p.description as string) || "",
        price: String(p.price ?? ""),
        stock: String(p.stock ?? "1"),
        category: (p.category as string) || "",
        tags: (p.tags as string) || "",
        status: (p.status as string) || "active",
      });
    } catch {
      toast.error(t('product.notFound'));
      router.push("/marketplace");
    }
    setLoading(false);
  };

  const handleGenerateDesc = async () => {
    if (!form.title) return;
    setGenerating(true);
    try {
      const { data } = await client.post("/api/ai/generate-description", { title: form.title, category: form.category, type: "product" });
      if (data?.description) setForm(p => ({ ...p, description: data.description }));
    } catch (err) {
      if (apiErrorBody(err)?.status === 503) {
        setAiAvailable(false);
        toast.info(t('productForm.aiUnavailable'));
      } else {
        toast.error(apiErrorMessage(err, t('productForm.aiFailed')));
      }
    }
    setGenerating(false);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.price || needsBusiness) return;
    if (!isEdit && businesses.length > 1 && !businessId) {
      toast.error(t('productForm.chooseBusinessError'));
      return;
    }
    setSaving(true);
    const payload = {
      seller_id: user?.id || "",
      title: form.title,
      description: form.description,
      price: parseFloat(form.price),
      stock: parseInt(form.stock) || 0,
      category: form.category,
      tags: form.tags,
      images: JSON.stringify(images),
      status: form.status,
      ...(barcode ? { barcode } : {}),
      ...(brand ? { manufacturer: brand } : {}),
      ...(unit ? { unit } : {}),
    };
    try {
      if (isEdit && id) {
        await entities.Product.update(id, payload);
        toast.success(t('productForm.updated'));
      } else {
        const created = await entities.Product.create({ ...payload, status: "active", ...(businessId ? { business_id: businessId } : {}) }) as {
          selling_business_id?: string | null; payment_ready?: boolean; checkout_blocker?: CheckoutBlocker | null;
        };
        if (created?.payment_ready === false) {
          // Listed, but buyers cannot order yet: say why and where to fix it.
          const next = blockerAdvice(created.checkout_blocker ?? "no_business", created.selling_business_id || businessId);
          toast.warning(t('productForm.listedNotOrderable'), {
            description: next.description,
            duration: 12000,
            action: { label: next.label, onClick: () => router.push(next.href) },
          });
        } else {
          toast.success(t('productForm.listed'));
        }
      }
      router.push(afterSave);
    } catch (err) {
      const body = err as { error?: string; existing_product_id?: string };
      const apiBody = apiErrorBody(err);
      if (apiBody?.code === "BUSINESS_REQUIRED" && apiBody.reason === "no_business") {
        toast.error(t('productForm.businessRequired'), { action: { label: t('productForm.createBusiness'), onClick: () => router.push("/business/create") } });
      } else if (body?.error === "barcode_exists" && body.existing_product_id) {
        toast.error(t('productForm.barcodeExists'), { action: { label: t('productForm.openIt'), onClick: () => router.push(`/products/${body.existing_product_id}`) } });
      } else {
        toast.error(apiErrorMessage(err, t('productForm.saveFailed')));
      }
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="max-w-lg mx-auto">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> {t('common.back')}
        </button>
        <h1 className="font-display text-2xl font-bold mb-4">{isEdit ? t('product.edit') : t('productForm.title')}</h1>
        {!isEdit && (
          <div className="mb-5 space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            {scanning ? (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{t('productForm.scan.heading')}</p>
                  <button type="button" onClick={() => setScanning(false)} aria-label={t('productForm.scan.close')} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary"><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>
                <BarcodeScanner onCode={(c) => { void handleCode(c); }} />
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button data-page-guide="product-create-scan" type="button" onClick={() => setScanning(true)} disabled={looking}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white disabled:opacity-60">
                  <ScanBarcode className="h-5 w-5" aria-hidden="true" />{looking ? t('productForm.scan.looking') : t('productForm.scan.button')}
                </button>
                <Link href="/products/scan" className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-secondary">{t('productForm.scan.many')}</Link>
              </div>
            )}
            <p className="text-xs text-muted-foreground">{t('productForm.scan.hint')}</p>
            {alreadyMine && (
              <div role="status" className="rounded-xl border border-primary/30 bg-primary-subtle p-3 text-sm text-primary-subtle-foreground">
                <p className="font-semibold">{t('productForm.scan.alreadyMine', { title: alreadyMine.title })}</p>
                <p className="text-xs">{t('productForm.scan.stock', { count: alreadyMine.stock })}</p>
                <div className="mt-2 flex gap-2">
                  <Link href={`/products/edit?id=${alreadyMine.id}`} className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white">{t('productForm.scan.addStock')}</Link>
                  <Link href={`/products/${alreadyMine.id}`} className="inline-flex min-h-10 items-center rounded-full border border-primary px-4 text-sm">{t('productForm.openIt')}</Link>
                </div>
              </div>
            )}
            {scanNote && (
              <p role="status" className={`rounded-xl px-3 py-2 text-xs ${scanNote.tone === "warn" ? "bg-destructive-subtle text-destructive-subtle-foreground" : "bg-primary-subtle text-primary-subtle-foreground"}`}>{scanNote.text}</p>
            )}
          </div>
        )}
        <div className="space-y-4">
          <div data-page-guide="product-create-images">
            <Label className="text-sm font-medium mb-2 block">{t('productForm.images')}</Label>
            <ImageUpload multiple max={6} value={images} onChange={setImages as any} />
          </div>
          <div data-page-guide="product-create-title">
            <Label htmlFor="product-title">{t('productForm.titleLabel')}</Label>
            <Input id="product-title" maxLength={TEXT_LIMITS.title} value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder={t('productForm.titlePlaceholder')} className="mt-1" />
          </div>
          <div data-page-guide="product-create-desc">
            <div className="flex items-center justify-between">
              <Label htmlFor="product-description">{t('productForm.description')}</Label>
              {aiAvailable && (
                <button type="button" onClick={handleGenerateDesc} disabled={generating || !form.title} className="flex items-center gap-1 text-xs text-rating hover:underline disabled:opacity-50">
                  <Sparkles className="w-3 h-3" aria-hidden="true" /> {generating ? t('productForm.generating') : t('productForm.aiGenerate')}
                </button>
              )}
            </div>
            <Textarea id="product-description" maxLength={TEXT_LIMITS.description} value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder={t('productForm.descriptionPlaceholder')} className="mt-1 min-h-[100px]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div data-page-guide="product-create-price">
              <Label htmlFor="product-price">{t('productForm.price')}</Label>
              <Input id="product-price" type="number" min="0" step="0.01" inputMode="decimal" value={form.price} onChange={e => setForm({...form, price: e.target.value})} className="mt-1" />
            </div>
            <div data-page-guide="product-create-stock">
              <Label htmlFor="product-stock">{t('productForm.stock')}</Label>
              <Input id="product-stock" type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} className="mt-1" />
            </div>
          </div>
          {(barcode || brand || unit) && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="product-barcode">{t('productForm.barcode')}</Label>
                <Input id="product-barcode" value={barcode} onChange={e => setBarcode(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" className="mt-1 font-mono" />
              </div>
              <div>
                <Label htmlFor="product-brand">{t('productForm.brand')}</Label>
                <Input id="product-brand" value={brand} onChange={e => setBrand(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="product-unit">{t('productForm.size')}</Label>
                <Input id="product-unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="500 ml" className="mt-1" />
              </div>
            </div>
          )}
          <div data-page-guide="product-create-category">
            <Label htmlFor="product-category">{t('productForm.category')}</Label>
            <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
              <SelectTrigger id="product-category" className="mt-1"><SelectValue placeholder={t('productForm.selectCategory')} /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{t(`marketplace.categories.${c.toLowerCase()}`)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {needsBusiness && (
            <div role="status" className="rounded-xl border border-border bg-secondary/50 p-3 text-sm">
              <p className="font-medium">{t('productForm.needsBusinessTitle')}</p>
              <p className="mt-1 text-muted-foreground">{t('productForm.needsBusinessText')}</p>
              <Link href="/business/create" className="mt-2 inline-block font-semibold text-primary hover:underline">{t('productForm.createBusiness')}</Link>
            </div>
          )}
          {!isEdit && businesses.length > 1 && (
            <div data-page-guide="product-create-business">
              <Label htmlFor="product-business">{t('productForm.soldBy')}</Label>
              <Select value={businessId} onValueChange={setBusinessId}>
                <SelectTrigger id="product-business" className="mt-1"><SelectValue placeholder={t('productForm.chooseBusiness')} /></SelectTrigger>
                <SelectContent>{businesses.map(b => <SelectItem key={b.id} value={b.id}>{b.business_name || t('productForm.untitledBusiness')}</SelectItem>)}</SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">{t('productForm.soldByHint')}</p>
            </div>
          )}
          {isEdit && (
            <div data-page-guide="product-create-status">
              <Label htmlFor="product-status">{t('productForm.status')}</Label>
              <Select value={form.status} onValueChange={v => setForm({...form, status: v})}>
                <SelectTrigger id="product-status" className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t('productForm.statusActive')}</SelectItem>
                  <SelectItem value="sold_out">{t('productForm.statusSoldOut')}</SelectItem>
                  <SelectItem value="archived">{t('productForm.statusArchived')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {isEdit && id && <ProductOptionsManager productId={String(id)} productPrice={form.price} />}
          <Button data-page-guide="product-create-publish" onClick={handleSubmit} disabled={saving || needsBusiness} className="w-full h-11 rounded-full bg-primary">
            {saving ? t('product.saving') : isEdit ? t('productForm.update') : t('productForm.publish')}
          </Button>
        </div>
      </div>
  );
}

export default function ProductCreatePage() {
  return <ErrorBoundary><ProductCreate /></ErrorBoundary>;
}
