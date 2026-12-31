'use client';
import SiteNav from '@/components/showroom/SiteNav';
import { pageOf, sectionHref, sitePages, type SitePage } from '@/lib/sitePages';
import BusinessReviews from '@/components/business/BusinessReviews';
import OwnerSiteActions from '@/components/showroom/OwnerSiteActions';
import { RatingSummary } from '@/components/ui/Stars';
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { entities, type Product, type Showroom } from "@/lib/api/entities";
import { sectionList } from "@/lib/showroomSectionsCodec";
import client from "@/lib/api/client";
import { useAuth } from "@/lib/AuthContext";
import ReportButton from "@/components/feed/ReportButton";

import { ArrowLeft, QrCode, X, Send, Loader2, Check } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QRCodeSVG } from "qrcode.react";
import ClosingNotice from "@/components/business/ClosingNotice";
import SectionRenderer, { resolveCtaTarget, sitePhone, siteWhatsapp, siteExportLots, firstProductsIndex, isCatalogueSection } from "@/components/showroom/SectionRenderer";
import { MembersPanel } from "@/components/showroom/Memberships";
import { LoyaltyPanel } from "@/components/showroom/LoyaltyCard";
import { WaitingListPanel } from "@/components/showroom/WaitingListSection";
import NewsletterSignupsPanel from "@/components/showroom/NewsletterSignupsPanel";
import WhatsAppFloat from "@/components/showroom/WhatsAppFloat";
import { siteFontFamily } from "@/lib/siteFonts";
import PurchaseModal from "@/components/checkout/PurchaseModal";

type PurchaseItem = React.ComponentProps<typeof PurchaseModal>['item'];
import QRLandingModal from "@/components/showroom/QRLandingModal";
import TryDemoButton from '@/components/landing/TryDemoButton';
import ErrorBoundary from '@/components/ErrorBoundary';
import SignInRequired, { isSignInRequired } from '@/components/auth/SignInRequired';
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { tx } from "@/lib/tx";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { fillForWhiteText } from '@/lib/contrast';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ProSheet from '@/components/professional/ProSheet';
import QuoteRequestForm from '@/components/professional/QuoteRequestForm';

/* ── Lightweight inquiry / "Get Quote" modal ─────────────────────────────── */
function GetQuoteModal({ serviceName, serviceDesc, businessName, ownerId, businessId, isAuthenticated, onClose }: {
  serviceName: string;
  serviceDesc?: string;
  businessName: string;
  ownerId: string;
  businessId?: string | null;
  isAuthenticated: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(() => tx('site.quote.defaultMessage', "Hi, I'm interested in {{service}}. Please share availability and next steps.", { service: serviceName }));
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!isAuthenticated) return;
    if (!name.trim() || !phone.trim()) {
      toast.error(tx('site.quote.needNamePhone', 'Please enter your name and phone number'));
      return;
    }
    setSending(true);
    try {
      // Send inquiry as a direct message to the business owner
      // With a business, the request opens a business chat with a quote card.
      await client.post('/api/messages/inquiry', {
        receiver_id: ownerId,
        ...(businessId ? { business_id: businessId } : {}),
        subject: `Service request: ${serviceName}`,
        body: `Name: ${name}\nPhone: ${phone}${email ? `\nEmail: ${email}` : ''}\n\n${message}`,
      });
      toast.success(tx('site.quote.sent', 'Request sent. The business will follow up; this is not a confirmed booking.'));
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, tx('site.quote.failed', 'Could not send the request. Please sign in again or contact the business directly.')));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="rounded-t-3xl sm:rounded-3xl w-full max-w-md shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'hsl(var(--card))' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50" style={{ backgroundColor: 'hsl(var(--card))' }}>
          <div>
            <h2 className="font-display text-base font-bold">{t('site.quote.title')}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{serviceName} · {businessName}</p>
          </div>
          <button onClick={onClose} aria-label={t('site.close')} className="p-1.5 rounded-full hover:bg-secondary transition-colors">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="p-5 space-y-3">
            <p className="text-sm text-muted-foreground">{t('site.quote.signInFirst')}</p>
            <Link href="/login" className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
              {t('site.quote.signIn')}
            </Link>
          </div>
        ) : (
        <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
          {serviceDesc && (
            <p className="text-xs text-muted-foreground bg-secondary/40 rounded-xl px-3 py-2">{serviceDesc}</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{t('site.quote.name')} *</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder={t('site.quote.namePlaceholder')} className="mt-1 h-10" />
            </div>
            <div>
              <Label className="text-xs">{t('site.quote.phone')} *</Label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 234 567 8900..." className="mt-1 h-10" />
            </div>
          </div>
          <div>
            <Label className="text-xs">{t('site.quote.email')}</Label>
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" className="mt-1 h-10" />
          </div>
          <div>
            <Label className="text-xs">{t('site.quote.message')}</Label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <Button
            onClick={handleSend}
            disabled={sending || !name.trim() || !phone.trim()}
            className="w-full h-11 rounded-full bg-primary hover:bg-primary-hover text-white font-semibold"
          >
            {sending
              ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('site.quote.sending')}</>
              : <><Send className="w-4 h-4 mr-2" />{t('site.quote.send')}</>}
          </Button>
        </div>
        )}
      </div>
    </div>
  );
}

type ShowroomViewProps = { initialShowroom?: Record<string, unknown> | null };

function ShowroomView({ initialShowroom = null }: ShowroomViewProps) {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.id;
  const slugParam = params.slug;
  // The open page of a website with several: /showroom/<site>/menu, or ?page=menu by id (a draft has no public address).
  const query = useSearchParams();
  const pageQuery = query?.get('page');
  // "View site" in the quick actions menu: the owner sees what visitors see, without the owner's tools.
  const asVisitor = query?.get('view') === 'visitor';
  const wantedPage = slugParam ? params.page : pageQuery;
  const siteRef = useRef<HTMLDivElement>(null);
  const lastPage = useRef(wantedPage);
  // Another page opened: start at its top, or at the section the link names, for the eyes and for a screen reader.
  useEffect(() => {
    if (lastPage.current === wantedPage) return;
    lastPage.current = wantedPage;
    const target = (window.location.hash && document.getElementById(window.location.hash.slice(1))) || siteRef.current;
    siteRef.current?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [wantedPage]);
  /** A button of a section that leads to another page of this website opens it without loading everything again. */
  const openInSite = (e: React.MouseEvent, base: string) => {
    const href = (e.target as Element).closest?.('a[href]')?.getAttribute('href');
    if (!href || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (href.startsWith(`${base}/`) || href.startsWith(`${base}#`) || href.startsWith(`${base}?`)) { e.preventDefault(); router.push(href, { scroll: false }); }
  };
  // Public data fetched on the server (app/showroom/[slug]/page.tsx) renders
  // straight away, so the first HTML has the business name, sections and
  // contact details for visitors and search engines. The browser still
  // refreshes it (which also counts the visit and shows owner-only state).
  const serverShowroom = initialShowroom && slugParam && initialShowroom.slug === slugParam
    ? initialShowroom as unknown as Showroom : null;
  const keepServerShowroom = useRef(Boolean(serverShowroom));
  const [showroom, setShowroom] = useState<Showroom | null>(serverShowroom);
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsLoadingMore, setProductsLoadingMore] = useState(false);
  const [nextProductCursor, setNextProductCursor] = useState<string | null>(null);
  const [productsError, setProductsError] = useState('');
  const catalogRequestId = useRef(0);
  const [loading, setLoading] = useState(!serverShowroom);
  const [signInRequired, setSignInRequired] = useState(false);
  // Set when moderation took the site down (API 410); the owner also gets the reason.
  const [takenDown, setTakenDown] = useState<TakenDown | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [rating, setRating] = useState({ average: 0, count: 0 });
  const onRatingSummary = useCallback((r: { average: number; count: number }) => setRating(r), []);
  const { user } = useAuth();
  const [authResolved] = useState(true); // auth state from useAuth is synchronous
  const [purchaseItem, setPurchaseItem] = useState<PurchaseItem | null>(null);
  const [quoteItem, setQuoteItem] = useState<{ name: string; desc?: string } | null>(null);
  // Guest quote requests (Professional Services audit F-002); off = the older sign-in message.
  const quoteRequestsOn = useFeatureFlag('quote-requests', true);

  const loadShowroom = useCallback(async () => {
    const keep = keepServerShowroom.current;
    keepServerShowroom.current = false;
    if (!keep) setLoading(true);
    setSignInRequired(false);
    setTakenDown(null);
    try {
      const s = slugParam
        ? (await client.get(`/api/showrooms/slug/${slugParam}`)).data
        : await entities.Showroom.get(id as string);
      setShowroom(s);
    } catch (err) {
      // A failed refresh keeps the server copy rather than blanking the page.
      if (!keep) setShowroom(null);
      if (!keep) setSignInRequired(isSignInRequired(err));
      // A takedown always wins over the server copy: the site must not stay on screen.
      const down = takenDownFrom(err);
      if (down) { setShowroom(null); setTakenDown(down); }
    } finally {
      setLoading(false);
    }
  }, [id, slugParam]);

  useEffect(() => {
    loadShowroom();
  }, [loadShowroom]);

  // The catalogue shows this site's business, not every business of its owner (audit F-007).
  const siteBusinessId = typeof showroom?.business_id === 'string' ? showroom.business_id : null;

  useEffect(() => {
    const ownerId = showroom?.owner_id;
    if (!ownerId) return;

    const requestId = ++catalogRequestId.current;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setProductsLoading(true);
      setProductsLoadingMore(false);
      setProductsError('');
      void entities.Product.filterPage({
          seller_id: ownerId,
          status: 'active',
          ...(siteBusinessId ? { for_business: siteBusinessId } : {}),
          ...(productSearch.trim() ? { search: productSearch.trim() } : {}),
          ...(productCategory ? { category: productCategory } : {}),
        }, '-created_at', 24).then(({ items, nextCursor }) => {
        if (cancelled || catalogRequestId.current !== requestId) return;
        setProducts(items);
        setNextProductCursor(nextCursor);
        if (!productSearch.trim() && !productCategory) {
          const categories = [...new Set(items.map(item => String(item.category || '').trim()).filter(Boolean))];
          setProductCategories(categories.sort((a, b) => a.localeCompare(b)));
        }
      }).catch(() => {
        if (cancelled || catalogRequestId.current !== requestId) return;
        setProducts([]);
        setNextProductCursor(null);
        setProductsError(tx('site.view.catalogFailed', 'Could not load the catalog. Please try again.'));
        toast.error(tx('site.view.catalogToast', 'Could not load the business catalog.'));
      }).finally(() => {
        if (!cancelled && catalogRequestId.current === requestId) setProductsLoading(false);
      });
    }, productSearch.trim() ? 250 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (catalogRequestId.current === requestId) catalogRequestId.current += 1;
    };
  }, [showroom?.owner_id, siteBusinessId, productSearch, productCategory]);

  const loadMoreProducts = useCallback(async () => {
    const ownerId = showroom?.owner_id;
    const cursor = nextProductCursor;
    if (!ownerId || !cursor || productsLoadingMore) return;

    const requestId = catalogRequestId.current;
    setProductsLoadingMore(true);
    try {
      const { items, nextCursor } = await entities.Product.filterPage({
        seller_id: ownerId,
        status: 'active',
        ...(siteBusinessId ? { for_business: siteBusinessId } : {}),
        ...(productSearch.trim() ? { search: productSearch.trim() } : {}),
        ...(productCategory ? { category: productCategory } : {}),
      }, '-created_at', 24, cursor);
      if (catalogRequestId.current !== requestId) return;
      setProducts(current => {
        const existingIds = new Set(current.map(item => item.id));
        return [...current, ...items.filter(item => !existingIds.has(item.id))];
      });
      setNextProductCursor(nextCursor);
    } catch {
      if (catalogRequestId.current === requestId) {
        toast.error(tx('site.view.moreFailed', 'Could not load more products. Please try again.'));
      }
    } finally {
      if (catalogRequestId.current === requestId) setProductsLoadingMore(false);
    }
  }, [showroom?.owner_id, siteBusinessId, nextProductCursor, productsLoadingMore, productSearch, productCategory]);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  if (takenDown) return <TakenDownNotice down={takenDown} />;
  if (!showroom && signInRequired) return <SignInRequired />;
  if (!showroom) return <UnavailableNotice title={t('site.view.notFound')} message={t('site.view.notFoundBody')} />;

  const sections = sectionList(showroom.sections);
  // Several pages (lib/sitePages.ts). A page the site does not have (any more) shows Home.
  const pages = sitePages(sections);
  const siteBase = slugParam ? `/showroom/${encodeURIComponent(String(slugParam))}` : `/showrooms/${encodeURIComponent(String(id))}`;
  const pageAddress = (p: SitePage) => {
    const address = p === 'home' ? siteBase : slugParam ? `${siteBase}/${p}` : `${siteBase}?page=${p}`;
    return asVisitor ? `${address}${address.includes('?') ? '&' : '?'}view=visitor` : address;
  };
  const page = pages.find((p) => p === wantedPage) ?? 'home';
  const ctaTarget = sectionHref(resolveCtaTarget(sections), sections, page, pageAddress);
  const contactHref = sectionHref('#section-contact', sections, page, pageAddress);
  const productsIdx = firstProductsIndex(sections);
  const ownsSite = user?.id === showroom.owner_id;
  const isOwner = ownsSite && !asVisitor;
  // Style choices made in Studio travel with the top section (lib/builderSections.ts: siteFont, whatsappButton).
  const hero = sections.find(sec => sec?.type === "hero") ?? {};
  const siteFont = typeof hero.siteFont === "string" && hero.siteFont ? hero.siteFont : null;
  const whatsappNumber = String(sections.find(sec => sec?.type === "contact")?.whatsapp ?? "").replace(/\D/g, "");
  const showWhatsappFloat = hero.whatsappButton !== false && Boolean(whatsappNumber);

  if (showroom.status !== "published" && !(authResolved && ownsSite)) {
    if (!authResolved) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
    return <UnavailableNotice title={t('site.view.unavailable')} message={t('site.view.unavailableBody')} />;
  }

  const showroomUrl = typeof window !== 'undefined'
    ? showroom.slug
      ? `${window.location.origin}/showroom/${showroom.slug}`
      : `${window.location.origin}/showrooms/${showroom.id}`
    : '';
  const themeColor = showroom.theme_color || "#2563EB";
  const profile = {
    ...showroom,
    business_name: showroom.title,
    business_description: showroom.description,
    display_name: showroom.title,
  };

  // Handler called by SectionRenderer when a priced service or product is clicked
  const handleBuy = (item: Record<string, any>) => {
    // Guests can buy — they'll enter name/phone at checkout
    setPurchaseItem({ ...item, title: String(item.title ?? item.name ?? '') });
  };

  // Handler for "Get Quote" service items
  const handleGetQuote = (serviceName: string, serviceDesc?: string) => {
    // Guests can request quotes — they'll enter contact info in the modal
    setQuoteItem({ name: serviceName, desc: serviceDesc });
  };

  const handleGoBack = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push('/showrooms');
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* QR Landing Modal — shown to first-time unauthenticated visitors */}
      {!user && (
        <QRLandingModal
          businessName={showroom.title}
          businessCategory={showroom.category}
          logoUrl={showroom.logo_url ?? undefined}
          currentPath={typeof window !== 'undefined' ? window.location.pathname : ''}
          themeColor={themeColor}
          businessId={showroom.business_id}
        />
      )}
        {/* Hero and banner sections render the page's <h1>; without one, name the page for screen readers (audit F-042). */}
        {page !== 'home' ? <h1 className="sr-only">{t(`site.pages.${page}`)} | {showroom.title}</h1>
          : !sections.some(sec => sec?.type === "hero" || sec?.type === "banner") && <h1 className="sr-only">{showroom.title}</h1>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={handleGoBack} className="tap-target flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Go back
          </button>
          <div className="flex items-center gap-2">
            {!user && <TryDemoButton className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:cursor-wait disabled:opacity-70" />}
            {showroom.status !== "published" && isOwner && (
              <Badge variant="outline" className="text-primary border-primary/50">{t('site.view.draftPreview')}</Badge>
            )}
            {rating.count > 0 && (
              <a href={page === 'home' ? '#section-reviews' : `${siteBase}#section-reviews`} className="rounded-full px-1 hover:underline" aria-label={t('site.view.rated', { average: rating.average.toFixed(1), count: rating.count })}>
                <RatingSummary average={rating.average} count={rating.count} />
              </a>
            )}
            {/* The website itself is reported (DECISIONS 2026-12-18); moderators can take it down from the report. */}
            <ReportButton targetType="showroom" targetId={showroom.id} ownerId={showroom.owner_id} subject="site" iconOnly
              context={`Reported website: ${showroom.title ?? ''} (site ${showroom.id}${showroom.business_id ? `, business ${showroom.business_id}` : ''})`} className="h-8 min-h-8 w-8 min-w-8" />
            {isOwner && (
              <>
                <Badge variant="outline">{showroom.status === 'archived' ? 'unpublished' : showroom.status}</Badge>
                <Button size="sm" variant="outline" className="rounded-full h-8" onClick={() => setShowQr(v => !v)}>
                  <QrCode className="w-3 h-3 mr-1" /> QR Code
                </Button>
                {showroom.status === "published" && (
                  <Link href={`/profile/${showroom.owner_id}?view=business`}>
                    <Button size="sm" className="rounded-full h-8 bg-primary text-white hover:bg-primary-hover">
                      <Check className="w-3 h-3 mr-1" /> Finish
                    </Button>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        {ownsSite && asVisitor && (
          <p role="status" className="mb-4 rounded-2xl border border-border bg-secondary px-4 py-3 text-sm">
            {t('site.view.asVisitor')}{' '}
            <Link href={page === 'home' ? siteBase : slugParam ? `${siteBase}/${page}` : `${siteBase}?page=${page}`} className="font-semibold text-primary underline underline-offset-2">{t('site.view.ownerTools')}</Link>
          </p>
        )}
        {ownsSite && showroom.hidden_from_customers === true && (
          <p role="status" className="mb-4 rounded-2xl border border-destructive/30 bg-destructive-subtle px-4 py-3 text-sm text-destructive">
            {t('myBusiness.stateHelp.hidden')}{' '}
            <Link href={`/business/subscription?businessId=${encodeURIComponent(String(showroom.business_id ?? ''))}`} className="font-semibold underline underline-offset-2">{t('myBusiness.renewPlan')}</Link>
          </p>
        )}
        {isOwner && (
          <div data-page-guide="showroom-owner" className="mb-4">
            <OwnerSiteActions
              site={{ id: String(showroom.id), title: showroom.title, status: showroom.status, slug: showroom.slug }}
              publicUrl={showroomUrl}
              onStatusChange={(status) => setShowroom((prev) => (prev ? { ...prev, status } as Showroom : prev))}
            />
          </div>
        )}

        {showQr && (
          <div className="bg-card rounded-2xl border border-border/50 p-6 mb-4 flex flex-col items-center gap-3">
            <h3 className="font-semibold text-sm">{t('site.view.qr')}</h3>
            <QRCodeSVG value={showroomUrl} size={180} level="H" includeMargin />
            <p className="text-xs text-muted-foreground text-center">Scan to visit {showroom.title}</p>
          </div>
        )}

        {isOwner && sections.some(sec => sec?.type === "newsletter") && <NewsletterSignupsPanel showroomId={String(showroom.id)} />}
        {isOwner && <WaitingListPanel showroomId={String(showroom.id)} onPage={sections.some(sec => sec?.type === "waiting_list")} />}
        {isOwner && showroom.business_id && <LoyaltyPanel showroomId={String(showroom.id)} onPage={sections.some(sec => sec?.type === "loyalty_card")} />}
        {isOwner && showroom.business_id && <MembersPanel showroomId={String(showroom.id)} onPage={sections.some(sec => sec?.type === "memberships")} />}

        <ClosingNotice businessId={showroom.business_id} className="mb-4" />

        <div ref={siteRef} tabIndex={-1} onClick={(e) => openInSite(e, siteBase)} className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm outline-none" style={siteFont ? { fontFamily: siteFontFamily(siteFont) } : undefined}>
          {page !== 'home' && (
            <p className="px-5 pt-4 text-center font-display text-lg font-bold"><Link href={pageAddress('home')} className="tap-target hover:underline">{showroom.title}</Link></p>
          )}
          <SiteNav pages={pages} current={page} address={pageAddress} />
          <div className="peer">
          {sections.map((section, i) => pageOf(section) === page && (
            <SectionRenderer
              key={i}
              section={section}
              sectionIndex={i}
              products={isCatalogueSection(section.type) ? products : []}
              productSearch={productSearch}
              productCategory={productCategory}
              productCategories={productCategories}
              productsLoading={productsLoading}
              productsLoadingMore={productsLoadingMore}
              productsError={productsError}
              hasMoreProducts={Boolean(nextProductCursor)}
              onLoadMoreProducts={loadMoreProducts}
              themeColor={themeColor}
              profile={profile}
              isOwner={isOwner}
              showProductLinks
              onBuy={isOwner ? undefined : handleBuy}
              onGetQuote={isOwner ? undefined : handleGetQuote}
              onProductSearchChange={setProductSearch}
              onProductCategoryChange={setProductCategory}
              ctaTarget={ctaTarget}
              contactHref={contactHref}
              whatsappNumber={siteWhatsapp(sections)}
              exportLots={siteExportLots(sections)}
              phoneNumber={sitePhone(sections)}
              isPrimaryProducts={i === productsIdx}
              showroomId={String(showroom.id)}
              businessId={showroom.business_id ?? null}
            />
          ))}
          </div>
          {/* Its sections are still empty, so they draw nothing: say so, rather than show a blank page. */}
          {page !== 'home' && <p className="hidden px-5 py-10 text-center text-sm text-muted-foreground peer-empty:block">{t('site.pages.empty')}</p>}
          {page === 'home' && <BusinessReviews businessId={showroom.business_id ? String(showroom.business_id) : null} businessName={showroom.title} onSummary={onRatingSummary} />}
          {!sections.some(s => s.type === "contact") && (
            <SectionRenderer section={{ type: "contact", title: t("site.contact.title") }} sectionIndex={sections.length} themeColor={themeColor} profile={profile} />
          )}
          {showWhatsappFloat && <WhatsAppFloat number={whatsappNumber} />}
          <div className="px-5 py-6 bg-secondary text-center">
            <p className="inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground">© {new Date().getFullYear()} {showroom.title}. {t("site.poweredBy")} <BrandLogo className="w-3.5 h-3.5" /> Nodbusiness</p>
          </div>
        </div>

        {/* Payment modal — opens when user clicks a priced service or product */}
        {purchaseItem && (
          <PurchaseModal
            item={purchaseItem}
            seller={{ user_id: showroom.owner_id, business_name: showroom.title }}
            showroomId={showroom.id}
            buyer={user ? { id: user.id, full_name: user.full_name, email: user.email } : undefined}
            onClose={() => setPurchaseItem(null)}
          />
        )}

        {/* Get Quote modal — opens when user clicks a "Get Quote" service */}
        {quoteItem && quoteRequestsOn && (
          <ProSheet title={t('site.quote.requestTitle')} subtitle={`${quoteItem.name} · ${showroom.title}`} onClose={() => setQuoteItem(null)}>
            {quoteItem.desc && <p className="text-xs text-muted-foreground bg-secondary/40 rounded-xl px-3 py-2">{quoteItem.desc}</p>}
            <QuoteRequestForm showroomId={String(showroom.id)} businessType={(showroom as { business_type?: string | null }).business_type ?? null}
              initialService={quoteItem.name} lots={siteExportLots(sections)} idPrefix="quote-sheet" />
          </ProSheet>
        )}
        {quoteItem && !quoteRequestsOn && (
          <GetQuoteModal
            serviceName={quoteItem.name}
            serviceDesc={quoteItem.desc}
            businessName={showroom.title}
            ownerId={showroom.owner_id}
            businessId={showroom.business_id ?? null}
            isAuthenticated={Boolean(user)}
            onClose={() => setQuoteItem(null)}
          />
        )}

        {/* Guest sticky bottom bar — shown after modal is dismissed */}
        {!user && (
          <div className="sticky bottom-0 left-0 right-0 z-40 border-t border-border/50 bg-card/95 backdrop-blur-xl px-4 py-3">
            <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">{t('site.view.like')}</p>
                <p className="text-[11px] text-muted-foreground">{t('site.view.join')}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Link
                  href={`/login?return=${encodeURIComponent(pathname ?? '')}`}
                  className="h-8 px-3 rounded-xl border border-border text-xs font-semibold hover:bg-secondary/50 transition-colors flex items-center"
                >
                  {t('site.view.signIn')}
                </Link>
                <Link
                  href="/register"
                  className="h-8 px-3 rounded-xl text-white text-xs font-semibold flex items-center transition-opacity hover:opacity-90"
                  style={{ backgroundColor: fillForWhiteText(themeColor) }}
                >
                  {t('site.view.joinFree')}
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}

type TakenDown = { isOwner: boolean; reason: string | null };

/**
 * The API's answer for a site moderation took down: 410 site_unavailable
 * (owner: with the reason). lib/api/client.ts rejects with the response body
 * plus `status`.
 */
function takenDownFrom(err: unknown): TakenDown | null {
  const body = err && typeof err === 'object' ? err as Record<string, unknown> : null;
  if (body?.status !== 410 || body.error !== 'site_unavailable') return null;
  return {
    isOwner: body.is_owner === true,
    reason: typeof body.removal_reason === 'string' ? body.removal_reason : null,
  };
}

/**
 * "This website is unavailable" for a site moderation took down. Visitors get
 * no reason and no business details; the owner sees the reason and the way
 * to appeal (Account standing).
 */
function TakenDownNotice({ down }: { down: TakenDown }) {
  const { t } = useTranslation();
  if (!down.isOwner) {
    return <UnavailableNotice title={tx('site.view.takenDown', 'This website is unavailable')}
      message={tx('site.view.takenDownBody', 'This website is not available on Nodbusiness right now.')} />;
  }
  return (
    <div className="max-w-2xl mx-auto text-center py-20" data-testid="site-taken-down-owner">
      <BrandLogo size={48} className="w-12 h-12 text-primary/40 mx-auto mb-3" />
      <h1 data-page-guide="page-notice" className="font-display text-xl font-bold">{tx('site.view.takenDownOwner', 'Your website was taken down')}</h1>
      <p className="text-sm text-muted-foreground mt-1">{tx('site.view.takenDownOwnerBody', 'Our team took this website down, so visitors see that it is unavailable. Your content is kept, but you cannot edit, publish or delete it while the decision stands.')}</p>
      {down.reason && <p className="text-sm mt-3"><span className="font-medium">{tx('site.view.takenDownReason', 'Reason')}:</span> {down.reason}</p>}
      <div data-page-guide="page-notice-action" className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href="/account/standing"><Button className="rounded-full">{tx('site.view.takenDownAppeal', 'Appeal this decision')}</Button></Link>
        <Link href="/"><Button variant="outline" className="rounded-full">{t('site.view.goHome')}</Button></Link>
      </div>
    </div>
  );
}

/** 404-like notice for missing / unpublished showrooms viewed anonymously */
function UnavailableNotice({ title, message }: { title: string; message: string }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-2xl mx-auto text-center py-20">
      <BrandLogo size={48} className="w-12 h-12 text-primary/40 mx-auto mb-3" />
      <h1 data-page-guide="page-notice" className="font-display text-xl font-bold">{title}</h1>
      <p className="text-sm text-muted-foreground mt-1">{message}</p>
      <Link data-page-guide="page-notice-action" href="/" className="inline-block mt-4">
        <Button variant="outline" className="rounded-full">{t('site.view.goHome')}</Button>
      </Link>
    </div>
  );
}

export default function ShowroomViewPage({ initialShowroom = null }: ShowroomViewProps) {
  return <ErrorBoundary><ShowroomView initialShowroom={initialShowroom} /></ErrorBoundary>;
}
