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
import ErrorBoundary from '@/components/ErrorBoundary';
import ProductOptionsManager from "@/components/products/ProductOptionsManager";

const CATEGORIES = PRODUCT_CATEGORIES;

type CheckoutBlocker = "no_business" | "no_plan" | "no_payment_method";

/** What the seller must do before buyers can order (the API's checkout_blocker). */
function blockerAdvice(blocker: CheckoutBlocker, businessId: string | null | undefined) {
  if (blocker === "no_plan") {
    return { description: "Your business needs an active plan before buyers can see and order its products.", label: "Choose a plan", href: "/business/subscription" };
  }
  if (blocker === "no_payment_method" && businessId) {
    return { description: "Add a payment method so buyers know how to pay you.", label: "Add payment method", href: `/business/edit?id=${encodeURIComponent(businessId)}` };
  }
  return { description: "Create a business and add a payment method so buyers know how to pay you.", label: "Create business", href: "/business/create" };
}

function ProductCreate() {
  const params = useParams();
  const searchParams = useSearchParams();
  const paramId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const id = searchParams.get("id") || paramId;
  const isEdit = Boolean(id);
  const router = useRouter();
  const { user } = useAuth();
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
        setScanNote({ tone: "info", text: "We don't know this product yet. Fill it in once: the next seller who scans it gets your name and photo (never your price)." });
        return;
      }
      const category = productCategory(sug.category, result.source);
      setForm(p => ({ ...p, title: sug.title || p.title, description: sug.description || p.description, category: category || p.category }));
      setBrand(sug.brand ?? "");
      setUnit(sug.unit ?? "");
      if (sug.image_url && images.length === 0) {
        try { setImages([await importPhoto(sug.image_url)] as never[]); }
        catch { toast.info("We couldn't copy the photo. Add your own."); }
      }
      setScanNote({ tone: "info", text: `Filled from ${result.credit || SOURCE_LABEL[result.source]}. Check it, add your price, and save.` });
    } catch (err) {
      setScanNote({ tone: "warn", text: apiErrorMessage(err, "Could not look up this barcode. Type the details instead.") });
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
        toast.error("You can only edit your own products");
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
      toast.error("Product not found");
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
        toast.info("AI descriptions aren't available right now. Please write your own.");
      } else {
        toast.error(apiErrorMessage(err, "AI couldn't write a description. Please try again."));
      }
    }
    setGenerating(false);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.price || needsBusiness) return;
    if (!isEdit && businesses.length > 1 && !businessId) {
      toast.error("Choose which business sells this product.");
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
        toast.success("Product updated");
      } else {
        const created = await entities.Product.create({ ...payload, status: "active", ...(businessId ? { business_id: businessId } : {}) }) as {
          selling_business_id?: string | null; payment_ready?: boolean; checkout_blocker?: CheckoutBlocker | null;
        };
        if (created?.payment_ready === false) {
          // Listed, but buyers cannot order yet: say why and where to fix it.
          const next = blockerAdvice(created.checkout_blocker ?? "no_business", created.selling_business_id || businessId);
          toast.warning("Product listed, but buyers can't order it yet", {
            description: next.description,
            duration: 12000,
            action: { label: next.label, onClick: () => router.push(next.href) },
          });
        } else {
          toast.success("Product listed");
        }
      }
      router.push("/marketplace");
    } catch (err) {
      const body = err as { error?: string; existing_product_id?: string };
      const apiBody = apiErrorBody(err);
      if (apiBody?.code === "BUSINESS_REQUIRED" && apiBody.reason === "no_business") {
        toast.error("Create a business first, then add products to it.", { action: { label: "Create business", onClick: () => router.push("/business/create") } });
      } else if (body?.error === "barcode_exists" && body.existing_product_id) {
        toast.error("You already sell a product with this barcode.", { action: { label: "Open it", onClick: () => router.push(`/products/${body.existing_product_id}`) } });
      } else {
        toast.error(apiErrorMessage(err, "Failed to save product"));
      }
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div data-page-guide="product-create-title" className="max-w-lg mx-auto">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h1 className="font-display text-2xl font-bold mb-4">{isEdit ? "Edit Product" : "List a Product"}</h1>
        {!isEdit && (
          <div className="mb-5 space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            {scanning ? (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Scan the product's barcode</p>
                  <button type="button" onClick={() => setScanning(false)} aria-label="Close scanner" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary"><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>
                <BarcodeScanner onCode={(c) => { void handleCode(c); }} />
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setScanning(true)} disabled={looking}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white disabled:opacity-60">
                  <ScanBarcode className="h-5 w-5" aria-hidden="true" />{looking ? "Looking it up…" : "Scan barcode"}
                </button>
                <Link href="/products/scan" className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-secondary">Scan many</Link>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Point your camera at the barcode and we fill in the name, photo and details for you.</p>
            {alreadyMine && (
              <div role="status" className="rounded-xl border border-primary/30 bg-primary-subtle p-3 text-sm text-primary-subtle-foreground">
                <p className="font-semibold">You already sell this: {alreadyMine.title}</p>
                <p className="text-xs">In stock: {alreadyMine.stock}</p>
                <div className="mt-2 flex gap-2">
                  <Link href={`/products/edit?id=${alreadyMine.id}`} className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white">Add stock</Link>
                  <Link href={`/products/${alreadyMine.id}`} className="inline-flex min-h-10 items-center rounded-full border border-primary px-4 text-sm">Open it</Link>
                </div>
              </div>
            )}
            {scanNote && (
              <p role="status" className={`rounded-xl px-3 py-2 text-xs ${scanNote.tone === "warn" ? "bg-destructive-subtle text-destructive-subtle-foreground" : "bg-primary-subtle text-primary-subtle-foreground"}`}>{scanNote.text}</p>
            )}
          </div>
        )}
        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Product Images</Label>
            <ImageUpload multiple max={6} value={images} onChange={setImages as any} />
          </div>
          <div>
            <Label htmlFor="product-title">Title</Label>
            <Input id="product-title" maxLength={TEXT_LIMITS.title} value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Product name" className="mt-1" />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="product-description">Description</Label>
              {aiAvailable && (
                <button type="button" onClick={handleGenerateDesc} disabled={generating || !form.title} className="flex items-center gap-1 text-xs text-rating hover:underline disabled:opacity-50">
                  <Sparkles className="w-3 h-3" aria-hidden="true" /> {generating ? "Generating..." : "AI Generate"}
                </button>
              )}
            </div>
            <Textarea id="product-description" maxLength={TEXT_LIMITS.description} value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe your product..." className="mt-1 min-h-[100px]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="product-price">Price</Label>
              <Input id="product-price" type="number" min="0" step="0.01" inputMode="decimal" value={form.price} onChange={e => setForm({...form, price: e.target.value})} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="product-stock">Stock</Label>
              <Input id="product-stock" type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} className="mt-1" />
            </div>
          </div>
          {(barcode || brand || unit) && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="product-barcode">Barcode</Label>
                <Input id="product-barcode" value={barcode} onChange={e => setBarcode(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" className="mt-1 font-mono" />
              </div>
              <div>
                <Label htmlFor="product-brand">Brand</Label>
                <Input id="product-brand" value={brand} onChange={e => setBrand(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="product-unit">Size</Label>
                <Input id="product-unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="500 ml" className="mt-1" />
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="product-category">Category</Label>
            <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
              <SelectTrigger id="product-category" className="mt-1"><SelectValue placeholder="Select category" /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {needsBusiness && (
            <div role="status" className="rounded-xl border border-border bg-secondary/50 p-3 text-sm">
              <p className="font-medium">Create a business first</p>
              <p className="mt-1 text-muted-foreground">Products are sold by a business. Buyers can&apos;t see a product without one.</p>
              <Link href="/business/create" className="mt-2 inline-block font-semibold text-primary hover:underline">Create business</Link>
            </div>
          )}
          {!isEdit && businesses.length > 1 && (
            <div>
              <Label htmlFor="product-business">Sold by</Label>
              <Select value={businessId} onValueChange={setBusinessId}>
                <SelectTrigger id="product-business" className="mt-1"><SelectValue placeholder="Choose a business" /></SelectTrigger>
                <SelectContent>{businesses.map(b => <SelectItem key={b.id} value={b.id}>{b.business_name || "Untitled business"}</SelectItem>)}</SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">Buyers pay into this business's payment methods.</p>
            </div>
          )}
          {isEdit && (
            <div>
              <Label htmlFor="product-status">Status</Label>
              <Select value={form.status} onValueChange={v => setForm({...form, status: v})}>
                <SelectTrigger id="product-status" className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="sold_out">Sold Out</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {isEdit && id && <ProductOptionsManager productId={String(id)} productPrice={form.price} />}
          <Button onClick={handleSubmit} disabled={saving || needsBusiness} className="w-full h-11 rounded-full bg-primary">
            {saving ? "Saving..." : isEdit ? "Update Product" : "Publish Product"}
          </Button>
        </div>
      </div>
  );
}

export default function ProductCreatePage() {
  return <ErrorBoundary><ProductCreate /></ErrorBoundary>;
}
