'use client';
/**
 * BusinessInventory.tsx — Inventory management dashboard for business owners
 *
 * Features:
 *   - Product table with search, filter by category, sort by stock/price
 *   - Bulk CSV/JSON import (from Premium, for the chosen business; the server checks it too)
 *   - Per-row import results (created count + error details)
 *   - Add a product, and open any product's form to edit it
 *
 * Route: /business/inventory
 * Files touched:
 *   frontend-next/views/BusinessInventory.tsx    (this file)
 *   frontend-next/app/(app)/business/inventory/page.tsx
 *   backend/routes/products.ts                   (POST /bulk-import)
 */
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  Package, Search, Upload, Loader2, AlertTriangle, CheckCircle2,
  Pencil, Plus, RefreshCw, TrendingDown, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import client from '@/lib/api/client';
import { entities, type Business } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { toast } from 'sonner';
import TierGatedSection from '@/components/subscription/TierGatedSection';
import ErrorBoundary from '@/components/ErrorBoundary';

interface Product {
  id: string;
  title: string;
  price: number;
  currency: string;
  stock: number | null;
  category: string | null;
  status: string;
  created_at: string;
}

interface ImportResult {
  created: number;
  errors: { index: number; reason: string }[];
}

function BusinessInventory() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  /** Bulk import adds to this business, on its plan. */
  const [businessId, setBusinessId] = useState('');
  const [products, setProducts]     = useState<Product[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [importing, setImporting]   = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // My business opens one shop's products, or the ones it counted as out of stock.
  const router = useRouter();
  const query = useSearchParams();
  const business = query.get('business');
  const onlyOut = query.get('stock') === 'out';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadProducts(); }, [business, onlyOut]);
  useEffect(() => {
    if (!user?.id) return;
    let live = true;
    entities.Business.filter({ owner_id: user.id }, '-created_at', 50).catch(() => [] as Business[]).then((list) => {
      if (!live) return;
      setBusinesses(list);
      // Opened from My business: import into that business.
      setBusinessId((id) => id || String((list.find((b) => b.id === business) ?? list[0])?.id ?? ''));
    });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function loadProducts() {
    setLoading(true);
    try {
      const { data } = await client.get('/api/products/mine', { params: { ...(business ? { business_id: business } : {}), ...(onlyOut ? { stock: 'out' } : {}) } });
      setProducts(data.products ?? data ?? []);
    } catch {
      toast.error('Failed to load products');
    }
    setLoading(false);
  }

  async function handleBulkImport() {
    let rows: unknown[];
    try {
      rows = JSON.parse(importText);
      if (!Array.isArray(rows)) throw new Error('Must be a JSON array');
    } catch {
      toast.error('Invalid JSON — must be an array of product objects');
      return;
    }

    setImporting(true);
    setImportResult(null);
    try {
      const { data } = await client.post('/api/products/bulk-import', rows, { params: businessId ? { business_id: businessId } : {} });
      setImportResult(data as ImportResult);
      if (data.created > 0) {
        toast.success(`Imported ${data.created} products`);
        await loadProducts();
      }
      if (data.errors?.length) {
        toast.warning(`${data.errors.length} rows had errors`);
      }
    } catch (err: unknown) {
      const e = err as { error?: string; message?: string };
      toast.error(e?.message ?? e?.error ?? 'Import failed');
    }
    setImporting(false);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      // Basic CSV → JSON conversion for simple files
      if (file.name.endsWith('.csv')) {
        const lines = text.split('\n').filter(Boolean);
        const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        const rows = lines.slice(1).map(line => {
          const vals = line.split(',').map(v => v.trim().replace(/"/g, ''));
          return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? '']));
        });
        setImportText(JSON.stringify(rows, null, 2));
      } else {
        setImportText(text);
      }
    };
    reader.readAsText(file);
  }

  const filtered = products.filter(p =>
    !search || p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.category?.toLowerCase().includes(search.toLowerCase())
  );

  const lowStock = products.filter(p => (p.stock ?? 0) <= 5 && p.stock !== null).length;
  const outOfStock = products.filter(p => p.stock === 0).length;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div data-page-guide="inventory-header">
          <h1 className="font-display text-2xl font-bold">{t('business.products')}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your product catalog</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/products/create${business ? `?business=${encodeURIComponent(business)}` : ''}`} data-page-guide="inventory-add-btn" className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
            <Plus className="h-4 w-4" aria-hidden="true" />{t('myBusiness.addProduct')}
          </Link>
          <Link data-page-guide="inventory-scan" href="/products/scan" className="inline-flex h-9 items-center whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-semibold hover:bg-secondary">Scan products</Link>
          <Button variant="outline" size="sm" onClick={loadProducts} aria-label="Refresh products">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </Button>
          <TierGatedSection feature="bulk_import" businessId={businessId || null}>
            <Button data-page-guide="inventory-import" size="sm" onClick={() => setShowImport(v => !v)} className="gap-2">
              <Upload className="w-4 h-4" />
              Bulk Import
            </Button>
          </TierGatedSection>
        </div>
      </div>

      {(business || onlyOut) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary-subtle px-4 py-2 text-sm text-primary-subtle-foreground">
          <span className="font-medium">{onlyOut ? t('myBusiness.showingOutOfStock') : t('myBusiness.showingOneBusiness')}</span>
          <button type="button" onClick={() => router.replace('/business/inventory')} className="min-h-8 font-semibold underline underline-offset-2">{t('myBusiness.showAllProducts')}</button>
        </div>
      )}

      {businesses.length > 1 && (
        <div className="space-y-1">
          <label htmlFor="import-business" className="text-sm font-medium">{t('billing.importInto')}</label>
          <select id="import-business" value={businessId} onChange={(e) => setBusinessId(e.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm sm:max-w-xs">
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.business_name}</option>)}
          </select>
        </div>
      )}

      {/* Summary bar */}
      <div data-page-guide="inventory-tiles" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Products', value: products.length, icon: Package, color: 'text-primary' },
          { label: 'Active',         value: products.filter(p => p.status === 'active').length, icon: CheckCircle2, color: 'text-success' },
          { label: 'Low Stock',      value: lowStock,    icon: TrendingDown, color: 'text-warning' },
          { label: 'Out of Stock',   value: outOfStock,  icon: AlertTriangle, color: 'text-destructive' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border/50 rounded-xl p-3.5">
            <div className="flex items-center gap-2 mb-1">
              <Icon className={`w-4 h-4 ${color}`} />
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {/* Bulk import panel */}
      {showImport && (
        <div className="bg-card border border-border/50 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Upload className="w-4 h-4 text-primary" /> Bulk Import Products
            </h2>
            <button onClick={() => { setShowImport(false); setImportResult(null); }} aria-label="Close bulk import">
              <X className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-muted-foreground">
            Upload a CSV or paste a JSON array. Required fields: <code className="bg-secondary px-1 rounded">title</code>, <code className="bg-secondary px-1 rounded">price</code>.
            Optional: description, category, currency, stock, images, barcode.
          </p>

          {/* File upload */}
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".csv,.json" className="hidden" onChange={handleFileUpload} />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="w-4 h-4 mr-1.5" /> Upload CSV / JSON
            </Button>
          </div>

          {/* JSON editor */}
          <textarea
            value={importText}
            onChange={e => setImportText(e.target.value)}
            placeholder={'[\n  { "title": "Product A", "price": 99, "category": "Electronics", "stock": 50 },\n  { "title": "Product B", "price": 149 }\n]'}
            rows={8}
            className="w-full text-xs font-mono px-3 py-2 rounded-xl border border-border bg-secondary/30 focus:outline-none focus:ring-1 focus:ring-primary resize-y"
          />

          <Button onClick={handleBulkImport} disabled={importing || !importText.trim()} className="w-full bg-primary hover:bg-primary-hover text-white">
            {importing ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Importing...</> : 'Import Products'}
          </Button>

          {/* Results */}
          {importResult && (
            <div className="space-y-2 text-sm">
              <div className={`flex items-center gap-2 p-3 rounded-xl ${importResult.created > 0 ? 'bg-success-subtle text-success' : 'bg-secondary text-muted-foreground'}`}>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importResult.created} product{importResult.created !== 1 ? 's' : ''} created successfully</span>
              </div>
              {importResult.errors.map(err => (
                <div key={err.index} className="flex items-start gap-2 p-3 rounded-xl bg-destructive-subtle text-destructive">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Row {err.index + 1}: {err.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search */}
      <div data-page-guide="inventory-search" className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search products..."
          className="pl-10 rounded-full"
        />
      </div>

      {/* Product table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{search ? `No products matching "${search}"` : 'No products yet'}</p>
          <p className="text-sm mt-1">Add a product, scan one, or use bulk import above.</p>
        </div>
      ) : (
        <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-[minmax(0,1fr)_6rem_3rem] sm:grid-cols-[minmax(0,1fr)_8rem_7rem_3rem_5rem] gap-x-3 px-4 py-2 border-b border-border/30 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            <span>Product</span>
            <span className="hidden sm:block">Category</span>
            <span>Price</span>
            <span>Stock</span>
            <span className="hidden sm:block">Status</span>
          </div>
          {filtered.map(product => (
            <div data-page-guide="inventory-product-card" key={product.id} className="relative grid grid-cols-[minmax(0,1fr)_6rem_3rem] sm:grid-cols-[minmax(0,1fr)_8rem_7rem_3rem_5rem] gap-x-3 items-center px-4 py-3 border-b border-border/20 last:border-0 hover:bg-secondary/30 transition-colors">
              <div className="min-w-0">
                {/* The whole row opens the product's form. */}
                <Link href={`/products/edit?${new URLSearchParams({ id: product.id, ...(business ? { business } : {}), from: 'products' })}`}
                  aria-label={`${t('product.edit')}: ${product.title}`} className="flex items-center gap-1.5 text-sm font-medium after:absolute after:inset-0">
                  <span className="truncate">{product.title}</span><Pencil className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
                <p className="text-xs text-muted-foreground">{new Date(product.created_at).toLocaleDateString()}{product.status !== 'active' && <span className="sm:hidden"> · {product.status.replace(/_/g, ' ')}</span>}</p>
              </div>
              <span className="hidden truncate text-xs text-muted-foreground sm:block">{product.category ?? '—'}</span>
              <span className="text-sm font-medium">{product.price.toLocaleString()} {product.currency}</span>
              <span className={`text-sm font-medium ${product.stock === 0 ? 'text-destructive' : (product.stock ?? 0) <= 5 ? 'text-primary' : 'text-foreground'}`}>
                {product.stock ?? '—'}
              </span>
              <Badge
                variant="outline"
                className={`hidden justify-self-start text-[10px] sm:inline-flex ${
                  product.status === 'active' ? 'text-success border-success/30' :
                  product.status === 'sold_out' ? 'text-destructive border-destructive/30' :
                  'text-muted-foreground'
                }`}
              >
                {product.status}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BusinessInventoryPage() {
  return <ErrorBoundary><BusinessInventory /></ErrorBoundary>;
}
