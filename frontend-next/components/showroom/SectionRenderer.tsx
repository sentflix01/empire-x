import SafeImage from '@/components/ui/SafeImage';
import CardList, { LayoutContext } from '@/components/showroom/CardList';
import { sectionLayout } from '@/lib/sectionLayout';
import SectionBackground from '@/components/showroom/SectionBackground';
import { sectionBackground } from '@/lib/sectionBackground';
import { itemChoiceLists } from '@/lib/itemChoices';
/**
 * Shared section renderer for business mini-websites and showrooms.
 */
import RoomsSection from '@/components/rooms/RoomsSection';
import React, { useState } from "react";
import Link from 'next/link';

import {
  Clock, ShoppingBag, Mail, Phone, MessageCircle, MapPin, PlayCircle, Search,
  Medal, Send, Share2, Bookmark, Truck, BadgeCheck, Tag, CalendarDays, ArrowLeftRight, UserPlus,
  Navigation,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BookmarkButton from "@/components/ui/BookmarkButton";
import { isGetQuote, periodSuffix, planBuyPayload, sectionItemBuyPayload, type SectionItem } from "@/lib/sectionItemPurchase";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import type { FarmFlags } from "@/lib/agriculture";

/** Free-form section entries stored as JSON; only the fields shown here are read. */
interface StepItem { name?: string; title?: string; desc?: string }
interface FaqItem { question?: string; title?: string; answer?: string; desc?: string }
import client from "@/lib/api/client";
import { useTranslation } from "react-i18next";
import { tx } from "@/lib/tx";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import LiveLocationSection from "@/components/showroom/LiveLocationSection";
import { MenuSection, OfferSection, OpeningHoursSection, PaymentInfoSection } from "@/components/showroom/NewPieces";
import { MembershipsSection } from "@/components/showroom/Memberships";
import { LoyaltySection } from "@/components/showroom/LoyaltyCard";
import { WaitingListSection } from "@/components/showroom/WaitingListSection";
import ExtraSection, { isExtraSection } from "@/components/showroom/ExtraSections";
import { themeTextStyle, fillForWhiteText } from '@/lib/contrast';
import { formatAmount } from '@/lib/money';
import { RETIRED_SECTION_TYPES, getSectionType } from '@/lib/builderSections';

/** Sections that list the business's real products (search, categories, Order). */
export const CATALOGUE_TYPES = ["products", "featured_products", "inventory_catalog"];
export const isCatalogueSection = (type: unknown) => CATALOGUE_TYPES.includes(String(type));

/**
 * Sections whose whole content is what the owner types. Left unfilled, they
 * are hidden from visitors (audit 2026-11-14: a template published without
 * filling it showed empty blocks); the owner still sees them, to fill in.
 * Sections that show server data (products, rooms, payment accounts, hours,
 * contact with the profile's details, newsletter and booking forms) are not
 * in this list.
 */
const OWNER_CONTENT_TYPES = new Set([
  "about", "gallery", "items", "services", "menu", "delivery", "pricing", "team", "faq", "features", "stats",
  "portfolio", "before_after", "job_openings", "process", "caseStudies", "partners", "awards",
  "industries", "certifications", "brands", "event_schedule", "social", "offer", "video", "vehicles_for_sale", "properties", "animals", "branches",
  "free_text", "good_to_know", "info_table", "downloads", "countdown", "compare", "journey", "payment_plan",
]);

const filled = (v: unknown): boolean =>
  typeof v === "string" ? v.trim().length > 0
    : Array.isArray(v) ? v.some(filled)
      : !!v && typeof v === "object" && Object.values(v as Record<string, unknown>).some(filled);

/** Whether a section has anything the owner wrote besides its heading. */
export function sectionHasOwnerContent(s: Record<string, any>): boolean {
  const def = getSectionType(String(s.type));
  const keys = def
    ? def.fields.filter((f) => f.type !== "hidden" && f.type !== "color" && f.type !== "toggle" && f.key !== "title" && !/Title$/.test(f.key)).map((f) => f.key)
    : [];
  // Legacy business-template shapes keep their content in items/content/description.
  for (const key of [...keys, "items", "content", "description", "subtitle"]) if (filled(s[key])) return true;
  return false;
}

/** A YouTube link in any common shape → privacy-friendly embed URL (lib/youtube.ts). */
import { youtubeEmbedUrl } from "@/lib/youtube";
import BookingSectionAction from '@/components/appointments/BookingSectionAction';
import ServiceCardBook from '@/components/appointments/ServiceCardBook';
import GiftCardsSection from '@/components/gifts/GiftCardsSection';
import CateringSection from '@/components/food/CateringSection';
import QuoteRequestSection from '@/components/professional/QuoteRequestSection';
import JobApplyButton from '@/components/professional/JobApplyButton';
import { CALL_FIRST_TYPES, tyreSize } from '@/lib/transport';
import { isEmergencyService, licenceLapse } from '@/lib/construction';
import TileBoxes from '@/components/construction/TileBoxes';
import VehiclesForSaleSection from '@/components/transport/VehiclesForSaleSection';
import PropertiesSection from '@/components/construction/PropertiesSection';
import AnimalsSection from '@/components/agriculture/AnimalsSection';
import FarmItemExtras from '@/components/agriculture/FarmItemExtras';
import { EMERGENCY_VET_TYPES } from '@/lib/agriculture';
import ParcelTrackingSection from '@/components/transport/ParcelTrackingSection';
import ToursSection from '@/components/tours/ToursSection';
import ClassesSection from '@/components/education/ClassesSection';
import SchoolApplicationSection from '@/components/education/SchoolApplicationSection';
import ScheduleRowButton from '@/components/education/ScheduleRowButton';
import { isTeachingType } from '@/lib/education';
import { FactsLine, ValueIn, type Fact } from '@/components/showroom/ValueText';
export { youtubeEmbedUrl };

/** Map for a typed address (no key needed); a saved Google "embed" link still works. */
export function mapEmbedUrl(mapUrl: unknown, address: unknown): string | null {
  const saved = String(mapUrl ?? "").trim();
  if (/^https:\/\/www\.google\.com\/maps\/embed/.test(saved)) return saved;
  const where = String(address ?? "").trim();
  return where ? `https://www.google.com/maps?q=${encodeURIComponent(where)}&output=embed` : null;
}

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

const parseImages = (img?: string | string[] | null) => { try { return JSON.parse(String(img || "[]")); } catch { return img ? [img].flat() : []; } };

/**
 * Resolve the anchor the hero CTA should scroll to, based on the sections
 * that actually exist in the template. Prefers the FIRST products-type
 * section, falls back to a menu/services section, and returns null when
 * there is no sensible target (the CTA is then hidden, not a dead link).
 *
 * Targets are always the index-based ids emitted by SectionRenderer
 * (`section-{index}`), so they resolve even when multiple products-type
 * sections exist (only the first gets the semantic `section-products` alias).
 */
/** The distinct tyre sizes found, sorted. */
const sizesIn = (list: Array<string | null>): string[] => [...new Set(list.filter((x): x is string => !!x))].sort();

/** "All tyre sizes" select; shown only when there are two or more sizes (Transport & Logistics audit F-006). */
function TyreSizeSelect({ sizes, value, onChange }: { sizes: string[]; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  if (sizes.length < 2) return null;
  return (
    <select aria-label={t('site.section.tyreFilter')} data-testid="tyre-size-filter" value={value} onChange={(e) => onChange(e.target.value)}
      className="h-10 rounded-md border border-input bg-background px-3 text-sm sm:w-40">
      <option value="">{t('site.section.allTyres')}</option>
      {sizes.map((size) => <option key={size} value={size}>{size}</option>)}
    </select>
  );
}

/** The WhatsApp number typed in the site's Contact section, digits only ('' when none). */
export function siteWhatsapp(sections: Array<Record<string, any>>): string {
  return digits(sections.find((sec) => sec?.type === "contact")?.whatsapp);
}

/** The phone typed in the site's Contact section ('' when none): published sites do not carry the profile's phone. */
/** Names of the site's export lots, for the exporters' quote form (Agriculture audit F-006). */
export function siteExportLots(sections: Array<Record<string, any>>): string[] {
  const list = Array.isArray(sections) ? sections : [];
  return list.flatMap((sec) => (Array.isArray(sec?.items) ? sec.items : []))
    .filter((it: Record<string, any>) => it?.exportLot && String(it?.name ?? '').trim())
    .map((it: Record<string, any>) => String(it.name).trim()).slice(0, 30);
}

export function sitePhone(sections: Array<Record<string, any>>): string {
  return String(sections.find((sec) => sec?.type === "contact")?.phone ?? "").trim();
}

/** A tel: target: the site's phone, else the business profile's; '' when neither. */
const dialable = (sitePhoneNumber: string, biz: Record<string, any>) => String(sitePhoneNumber || biz.business_contact_phone || "").replace(/[^\d+]/g, "");

export function resolveCtaTarget(sections: Array<Record<string, any>>): string {
  const list = Array.isArray(sections) ? sections : [];
  const productsIdx = list.findIndex(s => isCatalogueSection(s?.type));
  if (productsIdx >= 0) return `#section-${productsIdx}`;
  const menuIdx = list.findIndex(s => ["menu", "services", "items", "pricing"].includes(s?.type));
  // Every site page ends with a contact block, so this always lands somewhere.
  return menuIdx >= 0 ? `#section-${menuIdx}` : "#section-contact";
}

/** Index of the first products/featured_products section, or -1. */
export function firstProductsIndex(sections: Array<Record<string, any>>): number {
  const list = Array.isArray(sections) ? sections : [];
  return list.findIndex(s => isCatalogueSection(s?.type));
}

interface SectionRendererProps {
  section: Record<string, any>;
  sectionIndex: number;
  products?: Array<Record<string, any>>;
  productSearch?: string;
  productCategory?: string;
  productCategories?: string[];
  productsLoading?: boolean;
  productsLoadingMore?: boolean;
  productsError?: string;
  hasMoreProducts?: boolean;
  onLoadMoreProducts?: () => void;
  themeColor?: string;
  profile?: Record<string, any>;
  isOwner?: boolean;
  onBuy?: (product: Record<string, any>) => void;
  onGetQuote?: (serviceName: string, serviceDesc?: string) => void;
  onProductSearchChange?: (value: string) => void;
  onProductCategoryChange?: (value: string) => void;
  hours?: Array<{ day: string; hours: string }>;
  showProductLinks?: boolean;
  /** Anchor for the hero CTA; null hides the CTA (no valid target). */
  ctaTarget?: string | null;
  /** Where "contact us" links go; the contact section can be on another page (lib/sitePages.ts). */
  contactHref?: string;
  /**
   * True for the FIRST products/featured_products section only — renders the
   * semantic `section-products` anchor exactly once (no duplicate DOM ids).
   */
  isPrimaryProducts?: boolean;
  /** The website being shown (sign-ups, Save button); absent in Studio before the first publish. */
  showroomId?: string | null;
  /** The business the site belongs to (live location). */
  businessId?: string | null;
  /** Studio preview: forms explain they work once published instead of sending. */
  preview?: boolean;
  /** The site's WhatsApp number (digits), for the hero's WhatsApp button. */
  whatsappNumber?: string;
  /** The site's phone (Contact section), for the hero's and roadside services' Call buttons. */
  phoneNumber?: string;
  /** The site's export lot names, offered in the exporters' quote form. */
  exportLots?: string[];
}

/** One section of a website, with the background and the layout its owner chose (lib/sectionBackground.ts, lib/sectionLayout.ts). */
export default function SectionRenderer(props: SectionRendererProps) {
  const backgroundsOn = useFeatureFlag('section-backgrounds', true);
  const layoutsOn = useFeatureFlag('section-layouts', true);
  const choice = backgroundsOn ? sectionBackground(props.section) : null;
  const content = (
    <LayoutContext.Provider value={layoutsOn ? sectionLayout(props.section) : null}><SectionContent {...props} /></LayoutContext.Provider>
  );
  return choice ? <SectionBackground choice={choice}>{content}</SectionBackground> : content;
}

function SectionContent({
  section,
  sectionIndex,
  products = [],
  productSearch = '',
  productCategory = '',
  productCategories = [],
  productsLoading = false,
  productsLoadingMore = false,
  productsError = '',
  hasMoreProducts = false,
  onLoadMoreProducts,
  themeColor = "#2563EB",
  profile = {},
  isOwner = false,
  onBuy,
  onGetQuote,
  onProductSearchChange,
  onProductCategoryChange,
  hours = [],
  showProductLinks = true,
  ctaTarget = null,
  contactHref = '#section-contact',
  isPrimaryProducts = false,
  showroomId = null,
  businessId = null,
  preview = false,
  whatsappNumber = '',
  phoneNumber = '',
  exportLots = [],
}: SectionRendererProps) {
  const { t } = useTranslation();
  const s = section;
  const biz = (profile ?? {}) as Record<string, any>;
  // Tyres: filter a catalogue or item list by the size printed on the tyre (Transport & Logistics audit F-006).
  const [tyre, setTyre] = useState("");
  // Farm selling rules apply only while their flags are on, as on the server (seventh review, 2026-12-10).
  const choicesOn = useFeatureFlag('item-choices', true);
  const farmFlags: FarmFlags = { units: useFeatureFlag('farm-units', true), repeats: useFeatureFlag('repeat-orders', true), lots: useFeatureFlag('export-lots', true) };
  // Retired types (owner-typed testimonials) never render: reviews come from the platform.
  if (RETIRED_SECTION_TYPES.has(String(s.type))) return null;
  if (!isOwner && !preview && OWNER_CONTENT_TYPES.has(String(s.type)) && !sectionHasOwnerContent(s)
    && !(s.type === "gallery" && parseImages(biz.business_cover_url || biz.cover_url || biz.cover_image).length)) return null;

  if (s.type === "hero" || s.type === "banner") {
    // Builder heroes may carry their own gradient colors (heroBg/heroBg2);
    // legacy templates fall back to the soft theme-color wash.
    // A background photo (owner decision 10 Dec 2026) sits under a dark wash so white text stays readable.
    const heroPhoto = typeof s.heroImage === "string" && s.heroImage ? s.heroImage : "";
    const hasCustomBg = Boolean(s.heroBg) || Boolean(heroPhoto);
    const on = (v: unknown) => v === true || v === "true";
    const heroPhone = on(s.heroCall) ? dialable(phoneNumber, biz) : "";
    const heroWa = on(s.heroWhatsApp) ? digits(whatsappNumber) : "";
    const bg = hasCustomBg
      // White text sits on this gradient, so both stops are kept readable (F-041).
      ? `linear-gradient(135deg, ${fillForWhiteText(s.heroBg || themeColor)}, ${fillForWhiteText(s.heroBg2 || s.heroBg || themeColor)})`
      : `linear-gradient(135deg, ${themeColor}15, ${themeColor}05)`;
    return (
      <div id={`section-${sectionIndex}`} className={`relative overflow-hidden px-5 text-center ${heroPhoto ? "py-20" : "py-12"}`} style={{ background: bg }} data-hero-photo={heroPhoto ? "" : undefined}>
        {heroPhoto && (
          <>
            <SafeImage src={heroPhoto} alt="" sizes="100vw" priority className="object-cover" />
            <div className="absolute inset-0 bg-black/55" aria-hidden="true" />
          </>
        )}
        <div className="relative max-w-md mx-auto">
          <h1 data-page-guide="showroom-hero" className={`font-display text-2xl font-bold mb-2 ${hasCustomBg ? "text-white" : "biz-text"}`} style={hasCustomBg ? undefined : themeTextStyle(themeColor)}>{s.title || biz.business_name || biz.title || "Welcome"}</h1>
          {(s.subtitle || biz.description || biz.business_description) && (
            <p className={`text-sm mb-4 ${hasCustomBg ? "text-white/85" : "text-muted-foreground"}`}>{s.subtitle || biz.description || biz.business_description}</p>
          )}
          {/* One link styled as a button (a button inside a link is invalid and confuses screen readers). */}
          {s.cta && ctaTarget && (hasCustomBg ? (
            <Button asChild className="rounded-full px-6 bg-white/90 hover:bg-white" style={{ color: fillForWhiteText(s.heroBg || themeColor) }}>
              <a href={ctaTarget}>{s.cta}</a>
            </Button>
          ) : (
            <Button asChild className="rounded-full text-white px-6" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
              <a href={ctaTarget}>{s.cta}</a>
            </Button>
          ))}
          {(heroPhone || heroWa) && (
            // Call now / WhatsApp for businesses people call rather than browse (Transport & Logistics audit F-007).
            <div className={`flex flex-wrap justify-center gap-2 ${s.cta && ctaTarget ? 'mt-3' : ''}`} data-testid="hero-contact">
              {heroPhone && (
                <a href={`tel:${heroPhone}`} className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-5 text-sm font-semibold ${hasCustomBg ? 'border-white/80 text-white hover:bg-white/10' : 'border-border bg-card hover:bg-secondary'}`}>
                  <Phone className="w-4 h-4" aria-hidden="true" /> Call now
                </a>
              )}
              {heroWa && (
                <a href={`https://wa.me/${heroWa}`} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-5 text-sm font-semibold ${hasCustomBg ? 'border-white/80 text-white hover:bg-white/10' : 'border-border bg-card hover:bg-secondary'}`}>
                  <MessageCircle className="w-4 h-4" aria-hidden="true" /> WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isCatalogueSection(s.type)) {
    const sizeOf = (p: { title?: string; description?: string | null }) => tyreSize(`${p.title ?? ""} ${p.description ?? ""}`);
    const tyreSizes = sizesIn(products.map(sizeOf));
    const shownProducts = tyreSizes.length > 1 && tyre ? products.filter((p) => sizeOf(p) === tyre) : products;
    const showStock = s.type !== "inventory_catalog" || s.showStock === true || s.showStock === "true";
    return (
      // Index-based id is the PRIMARY anchor for nav links; the semantic
      // `section-products` id is added ONLY for the first products-type
      // section (via isPrimaryProducts) so the DOM never has duplicate ids.
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {isPrimaryProducts && <span id="section-products" className="sr-only" aria-hidden="true" />}
        <h2 data-page-guide={isPrimaryProducts && (s.title || s.catalogTitle) ? 'showroom-products' : undefined} className="font-display text-lg font-bold mb-4">{s.title || s.catalogTitle}</h2>
        {s.enableSearch !== false && onProductSearchChange && (
          <div data-page-guide={isPrimaryProducts ? 'showroom-products' : undefined} className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label={t('site.section.searchLabel')}
                placeholder={s.searchPlaceholder || t('site.section.searchPlaceholder')}
                value={productSearch}
                onChange={event => onProductSearchChange(event.target.value)}
                className="pl-9"
              />
            </div>
            <TyreSizeSelect sizes={tyreSizes} value={tyre} onChange={setTyre} />
            {productCategories.length > 1 && onProductCategoryChange && (
              <select
                aria-label={t('site.section.categoryFilter')}
                value={productCategory}
                onChange={event => onProductCategoryChange(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm sm:w-48"
              >
                <option value="">{t('site.section.allCategories')}</option>
                {productCategories.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            )}
          </div>
        )}
        {productsLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground" role="status">{t('site.section.loadingCatalog')}</p>
        ) : productsError ? (
          <p className="py-6 text-center text-sm text-destructive" role="alert">{productsError}</p>
        ) : products.length === 0 ? (
          <div className="text-center py-8">
            <ShoppingBag className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              {productSearch || productCategory ? t('site.section.noMatch') : t('site.section.noProducts')}
            </p>
            {(isOwner || preview) && <Link href="/products/create" className="text-xs text-primary hover:underline mt-2 inline-block">{t('site.section.addFirst')}</Link>}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3" aria-live="polite">
            {shownProducts.map(p => {
              const imgs = parseImages(p.images);
              const cardContent = (
                <div className="group">
                  <div className="aspect-square bg-secondary/20 relative overflow-hidden">
                    {imgs[0] ? (
                      <SafeImage fill={false} width={800} height={600} loading="lazy" src={imgs[0]} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground/20"><ShoppingBag className="w-8 h-8" /></div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    {p.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{p.description}</p>}
                    <div className="flex items-center justify-between mt-2">
                      <p className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{formatAmount(p.price)} {p.currency || "USD"}</p>
                      {!isOwner && onBuy && showStock && (
                        <span className="text-xs text-muted-foreground">{Number(p.stock) > 0 ? t('site.section.left', { count: Number(p.stock) }) : t('site.section.checkAvailability')}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
              const productCard = (
                <div key={p.id} className="rounded-xl border border-border/40 overflow-hidden hover:shadow-md transition-all">
                  {showProductLinks ? (
                    <Link href={`/products/${p.id}`} className="block">{cardContent}</Link>
                  ) : cardContent}
                  {!isOwner && onBuy && (
                    <div className="px-3 pb-3">
                      <Button size="sm" className="h-8 w-full rounded-full text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }} onClick={() => onBuy(p)}>
                        {t('site.menu.order')}
                      </Button>
                    </div>
                  )}
                </div>
              );
              return productCard;
            })}
          </div>
        )}
        {!productsLoading && !productsError && products.length > 0 && hasMoreProducts && onLoadMoreProducts && (
          <div className="mt-5 flex justify-center">
            <Button
              type="button"
              variant="outline"
              className="h-11 min-w-36 rounded-full"
              onClick={onLoadMoreProducts}
              disabled={productsLoadingMore}
            >
              {productsLoadingMore ? t('site.loading') : t('site.section.loadMore')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (s.type === "about" || s.type === "story") {
    // Builder shape: aboutTitle/aboutDesc/aboutImage; legacy: title/content.
    const aboutTitle = s.aboutTitle || s.title;
    const aboutDesc = s.aboutDesc || s.content || biz.business_description || biz.description;
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {aboutTitle && <h2 className="font-display text-lg font-bold mb-3">{aboutTitle}</h2>}
        {s.aboutImage && <SafeImage fill={false} width={800} height={600} loading="lazy" src={s.aboutImage} alt={aboutTitle || t('site.section.about')} className="w-full max-w-sm rounded-xl object-cover mb-3 max-h-56" />}
        <p className="text-sm text-muted-foreground leading-relaxed max-w-md whitespace-pre-line">{aboutDesc}</p>
      </div>
    );
  }

  // Studio menus (dishes); older template menus fall through to the services layout.
  if (s.type === "menu" && Array.isArray(s.dishes)) {
    return <MenuSection s={s} sectionIndex={sectionIndex} onBuy={onBuy} themeColor={themeColor} showroomId={showroomId} preview={preview} businessName={biz.business_name ?? undefined} />;
  }

  if (s.type === "offer") {
    return <OfferSection s={s} sectionIndex={sectionIndex} ctaTarget={ctaTarget} isOwner={isOwner} preview={preview} themeColor={themeColor} />;
  }

  if (s.type === "payment_info") {
    return <PaymentInfoSection s={s} sectionIndex={sectionIndex} businessId={businessId || biz.business_id || null} isOwner={isOwner} preview={preview} themeColor={themeColor} />;
  }

  if (s.type === "services" || s.type === "menu") {
    // Builder shape: servTitle + services[]{name,desc}; legacy: title + items[]{name|title,description,price}.
    const servTitle = s.servTitle || s.title;
    const servList: SectionItem[] = s.services || s.items || [];
    const callAll = CALL_FIRST_TYPES.has(String(biz.business_type ?? ""));
    const sitePhone = dialable(phoneNumber, biz);
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {servTitle && <h2 className="font-display text-lg font-bold mb-4">{servTitle}</h2>}
        <CardList className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {servList.map((item, i) => {
            const isQuote = isGetQuote(item);
            // Roadside help: "Call" replaces "Request" (Transport & Logistics audit F-007);
            // so does an emergency trade's "emergency" or "urgent" service (Construction & Trade audit F-006).
            // An emergency vet visit says Call too (Agriculture & Farming audit F-007).
            const itemName = String(item.name || item.title || "");
            const emergencyVet = EMERGENCY_VET_TYPES.has(String(biz.business_type ?? "")) && /\b(emergency|urgent|24\s*\/\s*7|24 ?h(ours)?)\b/i.test(itemName);
            const callPhone = callAll || emergencyVet || isEmergencyService(biz.business_type, itemName) ? sitePhone : "";
            const buy = callPhone ? null : sectionItemBuyPayload(item, 'Service', farmFlags);
            return (
              <div key={i} className="p-4 rounded-xl border border-border/40 hover:border-border transition-colors hover:shadow-sm">
                {typeof item.photo === "string" && item.photo && <SafeImage fill={false} width={800} height={600} loading="lazy" data-card-photo="" src={item.photo} alt={itemName} className="-mx-4 -mt-4 mb-3 aspect-[4/3] w-[calc(100%+2rem)] max-w-none rounded-t-xl object-cover" />}
                <h3 className="text-sm font-semibold">{item.name || item.title}</h3>
                {(item.desc || item.description) && <p className="text-xs text-muted-foreground mt-1">{item.desc || item.description}</p>}
                <FarmItemExtras item={item} name={itemName} showroomId={showroomId ?? null} businessName={biz.business_name ?? undefined} themeColor={themeColor} preview={preview} />
                {(item.price || buy) && (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    {/* A service the business takes bookings for books that service (Beauty audit F-007). */}
                    <ServiceCardBook businessId={businessId || biz.business_id || null} businessName={biz.business_name ?? undefined} itemName={item.name || item.title} businessType={biz.business_type}
                      price={item.price ? String(item.price) : undefined} preview={preview} textStyle={{ ...themeTextStyle(themeColor) }}>
                    {isQuote ? (
                      <button
                        type="button"
                        onClick={() => onGetQuote?.(item.name || item.title || 'Service', item.desc || item.description)}
                        className="tap-target biz-text min-h-6 text-sm font-bold transition-opacity hover:opacity-80 active:scale-95"
                        style={{ ...themeTextStyle(themeColor) }}
                      >
                        {t('site.section.getQuote')}
                      </button>
                    ) : item.price && buy && onBuy ? (
                      <button
                        type="button"
                        onClick={() => onBuy(buy)}
                        className="tap-target biz-text text-sm font-bold hover:underline underline-offset-2 transition-opacity hover:opacity-80 active:scale-95"
                        style={{ ...themeTextStyle(themeColor) }}
                      >
                        {item.price}
                      </button>
                    ) : item.price ? (
                      // Nothing to order here (owner view, Studio preview, or "Free"/"Included"): plain text, not a dead button.
                      <span className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{item.price}</span>
                    ) : <span />}
                    {/* A service is not a product: only a card linked to a catalogue product says "Buy Now"; others ask the owner (a request they price). */}
                    {buy && onBuy && !isQuote && <CardBuyButton themeColor={themeColor} onClick={() => onBuy(buy)} label={buy.id ? t('site.section.buyNow') : t('site.section.request')} />}
                    </ServiceCardBook>
                  </div>
                )}
                {callPhone && (
                  // Roadside help and emergency call-outs are called, not booked (Transport F-007, Construction F-006).
                  <a href={`tel:${callPhone}`} data-testid="service-call" className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" /> Call
                  </a>
                )}
              </div>
            );
          })}
        </CardList>
      </div>
    );
  }

  if (s.type === "features" || s.type === "process") {
    // Builder shapes: featTitle/features[]{name,desc} OR processTitle/processSteps[]{title,desc};
    // legacy business templates: title + items[]{title,desc}.
    const headTitle = s.featTitle || s.processTitle || s.title;
    const steps: StepItem[] = s.processSteps || s.features || s.items || [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {headTitle && <h2 className="font-display text-lg font-bold mb-4">{headTitle}</h2>}
        <CardList className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {steps.map((item, i) => (
            <div key={i} className="text-center">
              <div data-card-icon="" className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center text-white text-xl font-bold" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{i + 1}</div>
              <h3 className="text-sm font-semibold">{item.name || item.title}</h3>
              {item.desc && <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "faq") {
    // Builder shape: faqTitle + faqs[]{question,answer}; legacy: title + items[].
    const faqTitle = s.faqTitle || s.title;
    const faqs: FaqItem[] = s.faqs || s.items || [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {faqTitle && <h2 className="font-display text-lg font-bold mb-4">{faqTitle}</h2>}
        <div className="space-y-2">
          {faqs.map((item, i) => (
            <details key={i} className="p-4 rounded-xl border border-border/40 bg-card">
              <summary className="text-sm font-medium cursor-pointer">{item.question || item.title}</summary>
              <p className="text-sm text-muted-foreground mt-2">{item.answer || item.desc}</p>
            </details>
          ))}
        </div>
      </div>
    );
  }

  if (s.type === "hours") {
    return <OpeningHoursSection s={s} sectionIndex={sectionIndex} legacyHours={hours} isOwner={isOwner} preview={preview} themeColor={themeColor} />;
  }

  if (s.type === "gallery") {
    // Builder shape: galleryTitle + galleryImages[]{url,caption}; legacy: business cover image(s).
    const galleryTitle = s.galleryTitle || s.title;
    const builderImages: Array<Record<string, any>> = Array.isArray(s.galleryImages) ? s.galleryImages.filter((g: any) => g?.url) : [];
    if (builderImages.length > 0) {
      return (
        <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
          {galleryTitle && <h2 className="font-display text-lg font-bold mb-4">{galleryTitle}</h2>}
          <CardList className="grid grid-cols-3 gap-2">
            {builderImages.map((img, i) => (
              <figure key={i} className="relative">
                <SafeImage fill={false} width={800} height={600} loading="lazy" src={img.url} alt={img.caption || ""} className="w-full aspect-square object-cover rounded-lg" />
                {img.caption && <figcaption className="absolute bottom-0 inset-x-0 bg-black/75 text-white text-[11px] px-1.5 py-0.5 rounded-b-lg truncate">{img.caption}</figcaption>}
              </figure>
            ))}
          </CardList>
        </div>
      );
    }
    // Only the business's own pictures: never stock photos that look like theirs.
    const galleryImages: string[] = parseImages(biz.business_cover_url || biz.cover_url || biz.cover_image);
    if (!galleryImages.length) {
      return (
        <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
          {galleryTitle && <h2 className="font-display text-lg font-bold mb-2">{galleryTitle}</h2>}
          <p className="text-sm text-muted-foreground">{t('site.section.galleryEmpty')}</p>
        </div>
      );
    }
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {galleryTitle && <h2 className="font-display text-lg font-bold mb-4">{galleryTitle}</h2>}
        <CardList className="grid grid-cols-3 gap-2">
          {galleryImages.map((img, i) => <SafeImage fill={false} width={800} height={600} loading="lazy" key={i} src={img} alt="" className="w-full aspect-square object-cover rounded-lg" />)}
        </CardList>
      </div>
    );
  }

  if (s.type === "instructor" || s.type === "team") {
    // Builder shape: teamTitle + members[]{name,role,image,bio}; legacy instructor: profile-based card.
    const members: Array<Record<string, any>> = Array.isArray(s.members) ? s.members.filter((m: any) => m?.name) : [];
    if (members.length > 0) {
      return (
        <div id={`section-${sectionIndex}`} className="px-5 py-10">
          {(s.teamTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.teamTitle || s.title}</h2>}
          <CardList className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {members.map((m, i) => (
              <div key={i} className="p-4 rounded-xl border border-border/40 text-center">
                {m.image ? (
                  <SafeImage fill={false} width={800} height={600} loading="lazy" data-card-icon="" src={m.image} alt={m.name} className="w-16 h-16 rounded-full object-cover mx-auto mb-2" />
                ) : (
                  <div data-card-icon="" className="w-16 h-16 rounded-full mx-auto mb-2 flex items-center justify-center text-white text-xl font-bold" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{(m.name || "?").charAt(0)}</div>
                )}
                <h3 className="text-sm font-semibold">{m.name}</h3>
                {m.role && <p className="biz-text text-xs mt-0.5" style={{ ...themeTextStyle(themeColor) }}>{m.role}</p>}
                {m.bio && <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{m.bio}</p>}
              </div>
            ))}
          </CardList>
        </div>
      );
    }
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 text-center">
        {s.title && <h2 className="font-display text-lg font-bold mb-4">{s.title}</h2>}
        <div className="w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center text-white text-2xl font-bold" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
          {(biz.display_name || biz.business_name || biz.title)?.charAt(0) || "E"}
        </div>
        <h3 className="font-semibold">{biz.display_name || biz.business_name || biz.title}</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">{biz.bio || biz.business_description || biz.description || t('site.section.bioPlaceholder')}</p>
      </div>
    );
  }

  if (s.type === "contact") {
    const hasContact = [s.email, biz.business_contact_email, s.phone, biz.business_contact_phone, s.location, biz.business_address, s.hours, s.areas].some(filled) || !!digits(s.whatsapp);
    if (!hasContact) {
      if (!isOwner && !preview) return null;
      return (
        <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/30 border-t border-border/30">
          <span id="section-contact" className="sr-only" aria-hidden="true" />
          <div className="max-w-md mx-auto text-center">
            <h2 data-page-guide="showroom-contact" className="font-display text-xl font-bold mb-2">{s.title || t('site.contact.title')}</h2>
            <p className="text-sm text-muted-foreground">{t('site.section.contactEmpty')}</p>
          </div>
        </div>
      );
    }
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/30 border-t border-border/30">
        <span id="section-contact" className="sr-only" aria-hidden="true" />
        <div className="max-w-md mx-auto text-center">
          <h2 data-page-guide="showroom-contact" className="font-display text-xl font-bold mb-4">{s.title || t('site.contact.title')}</h2>
          <div className="space-y-2 text-sm text-muted-foreground">
            {(s.email || biz.business_contact_email) && <a href={`mailto:${s.email || biz.business_contact_email}`} className="flex min-h-10 items-center justify-center gap-2 hover:text-foreground"><Mail className="w-4 h-4" /> {s.email || biz.business_contact_email}</a>}
            {(s.phone || biz.business_contact_phone) && <a href={`tel:${String(s.phone || biz.business_contact_phone).replace(/[^\d+]/g, "")}`} className="flex min-h-10 items-center justify-center gap-2 hover:text-foreground"><Phone className="w-4 h-4" /> {s.phone || biz.business_contact_phone}</a>}
            {(s.location || biz.business_address) && <p className="flex items-center justify-center gap-2"><MapPin className="w-4 h-4" /> {s.location || biz.business_address}</p>}
            {s.hours && <p className="flex items-center justify-center gap-2"><Clock className="w-4 h-4" /> {s.hours}</p>}
            {/* Where a trade travels to (Construction & Trade audit F-006). */}
            {filled(s.areas) && <p data-testid="areas-served" className="flex items-center justify-center gap-2"><Navigation className="w-4 h-4" aria-hidden="true" /> <ValueIn text={`We serve: ${s.areas}`} value={s.areas} /></p>}
            {digits(s.whatsapp) && (
              <a href={`https://wa.me/${digits(s.whatsapp)}`} target="_blank" rel="noopener noreferrer"
                className="mx-auto mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#127a45] px-5 text-sm font-semibold text-white">
                <WhatsAppIcon /> Chat on WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Builder-only section types (registry: lib/builderSections.ts) ──────────

  if (s.type === "items") {
    const allItems: SectionItem[] = Array.isArray(s.items) ? s.items : [];
    // Tyres listed with their size can be filtered by it (Transport & Logistics audit F-006).
    const itemSize = (it: SectionItem) => tyreSize(`${it.name ?? ""} ${it.desc ?? ""}`);
    const tyreSizes = sizesIn(allItems.map(itemSize));
    const items = tyreSizes.length > 1 && tyre ? allItems.filter((it) => itemSize(it) === tyre) : allItems;
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.itemsTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.itemsTitle || s.title}</h2>}
        {tyreSizes.length > 1 && <div className="mb-4"><TyreSizeSelect sizes={tyreSizes} value={tyre} onChange={setTyre} /></div>}
        <CardList className="grid grid-cols-2 gap-3">
          {items.map((it, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 text-center hover:shadow-md transition-all">
              {/* A photo of the product when the owner adds one (reference-sites review, Dec 2026). */}
              {typeof it.photo === "string" && it.photo ? (
                <SafeImage fill={false} width={800} height={800} loading="lazy" data-card-photo="" src={it.photo} alt={String(it.name ?? "")} className="-mx-4 -mt-4 mb-3 aspect-square w-[calc(100%+2rem)] max-w-none rounded-t-xl object-cover" />
              ) : (
              <div data-card-icon="" className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center" style={{ backgroundColor: themeColor + "15" }}>
                <ShoppingBag className="biz-text w-5 h-5" style={{ ...themeTextStyle(themeColor) }} />
              </div>
              )}
              <h3 className="text-sm font-semibold">{it.name}</h3>
              {it.desc && <p className="text-xs text-muted-foreground mt-1">{it.desc}</p>}
              {it.price && <p className="biz-text text-sm font-bold mt-2" style={{ ...themeTextStyle(themeColor) }}>{it.price}</p>}
              {/* Price per size (owner decision 11 Dec 2026): "4 L: 1,100 ETB · 20 L: 4,800 ETB". */}
              {(() => {
                const first = itemChoiceLists(it as Record<string, unknown>)[0];
                return choicesOn && first?.prices ? (
                  <p data-testid="choice-prices" className="mt-1 text-xs text-muted-foreground">
                    {first.values.filter((v) => first.prices![v]).map((v) => `${v}: ${first.prices![v]}`).join(" · ")}
                  </p>
                ) : null;
              })()}
              {/* Tiles: how many boxes for an area (Construction & Trade audit F-010). */}
              {Number(it.boxCoverage) > 0 && <TileBoxes m2PerBox={Number(it.boxCoverage)} name={String(it.name ?? '')} />}
              {/* Unit, minimum, season, registration, export lot or "Ask before buying" (Agriculture & Farming audit F-002 to F-006, F-009). */}
              <FarmItemExtras item={it} name={String(it.name ?? '')} showroomId={showroomId ?? null} businessName={biz.business_name ?? undefined} themeColor={themeColor} preview={preview} />
              {(() => {
                const buy = sectionItemBuyPayload(it, 'Item', farmFlags);
                return buy && onBuy ? <div className="mt-2 flex justify-center"><CardBuyButton themeColor={themeColor} onClick={() => onBuy(buy)} /></div> : null;
              })()}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "pricing") {
    const plans = Array.isArray(s.plans) ? s.plans : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {(s.pricingTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.pricingTitle || s.title}</h2>}
        <CardList className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {plans.map((p, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 bg-card text-center">
              <h3 className="text-sm font-semibold">{p.name}</h3>
              <p className="biz-text text-xl font-bold my-2" style={{ ...themeTextStyle(themeColor) }}>
                <ValueIn text={String(p.price ?? '')} value={p.price} /><span className="text-xs text-muted-foreground font-normal">{periodSuffix(p.period)}</span>
              </p>
              {p.features && (
                <ul className="text-xs text-muted-foreground space-y-1">
                  {String(p.features).split(",").map((f, j) => f.trim() ? <li key={j}>{f.trim()}</li> : null)}
                </ul>
              )}
              {(() => {
                // A package is chosen, not bought on the spot (Professional Services audit F-004).
                const buy = planBuyPayload(p, farmFlags);
                return buy && onBuy ? <div className="mt-3 flex justify-center"><CardBuyButton themeColor={themeColor} label={t('site.section.choosePackage')} onClick={() => onBuy(buy)} /></div> : null;
              })()}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "stats") {
    const stats = Array.isArray(s.stats) ? s.stats : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {(s.statsTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4 text-center">{s.statsTitle || s.title}</h2>}
        <CardList className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((st, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 bg-card text-center">
              <p className="biz-text text-2xl font-bold" style={{ ...themeTextStyle(themeColor) }}>{st.number ?? st.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{st.label}</p>
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "portfolio") {
    const projects = Array.isArray(s.portfolio) ? s.portfolio : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.portTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.portTitle || s.title}</h2>}
        <CardList className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {projects.map((p, i) => (
            <div key={i} className="rounded-xl border border-border/40 overflow-hidden bg-card">
              {p.image ? (
                <SafeImage fill={false} width={800} height={600} loading="lazy" data-card-photo="" src={p.image} alt={p.title || ""} className="w-full h-32 object-cover" />
              ) : (
                <div data-card-photo="" className="w-full h-32 bg-secondary/40 flex items-center justify-center text-muted-foreground/30"><ShoppingBag className="w-8 h-8" /></div>
              )}
              <div className="p-3">
                <h3 className="text-sm font-semibold">{p.title}</h3>
                {p.client && <p className="biz-text text-xs mt-0.5" style={{ ...themeTextStyle(themeColor) }}>{p.client}</p>}
                {/* Project facts a buyer compares (Construction & Trade audit F-003). */}
                {(() => { const facts = [p.kind, p.location, p.size, p.year, p.value, p.status].map((x: unknown) => String(x ?? '').trim()).filter(Boolean); return facts.length ? <p data-testid="project-facts" className="text-xs text-muted-foreground mt-1"><FactsLine facts={facts} /></p> : null; })()}
                {p.desc && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.desc}</p>}
              </div>
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "video") {
    const embedUrl = youtubeEmbedUrl(s.vidUrl);
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.vidTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.vidTitle || s.title}</h2>}
        {embedUrl ? (
          <div className="relative pb-[56.25%] h-0 overflow-hidden rounded-xl">
            <iframe src={embedUrl} title={s.vidTitle || t('site.section.video')} className="absolute inset-0 w-full h-full border-none" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
          </div>
        ) : (
          <div className="rounded-xl bg-black/85 h-32 flex flex-col items-center justify-center gap-1 text-white/80">
            <PlayCircle className="w-10 h-10" />
            {(isOwner || preview) && <p className="text-xs">{s.vidUrl ? t('site.section.notYoutube') : t('site.section.pasteYoutube')}</p>}
          </div>
        )}
        {s.vidDesc && <p className="text-xs text-muted-foreground text-center mt-2">{s.vidDesc}</p>}
      </div>
    );
  }

  if (s.type === "branches") {
    // Every branch with Call and Directions (reference-sites review, Dec 2026).
    const branches: Array<Record<string, string>> = (Array.isArray(s.branches) ? s.branches : []).filter((b: Record<string, string>) => b && (b.name || b.address));
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.branchesTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.branchesTitle || s.title}</h2>}
        <CardList as="ul" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {branches.map((b, i) => {
            const phone = String(b.phone || "").replace(/[^\d+]/g, "");
            return (
              <li key={i} className="rounded-xl border border-border/40 bg-card p-4">
                <h3 className="text-sm font-semibold">{b.name || b.address}</h3>
                {b.name && b.address && <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{b.address}</p>}
                {b.hours && <p className="mt-1 text-xs text-muted-foreground">{b.hours}</p>}
                {b.services && <p className="mt-1 text-xs">{b.services}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {phone.length >= 6 && <a href={`tel:${phone}`} className="inline-flex min-h-9 items-center rounded-full border border-border px-4 text-xs font-semibold hover:bg-secondary">{t('site.section.call')}</a>}
                  {b.address && <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.address)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded-full px-4 text-xs font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{t('site.section.directions')}<span className="sr-only"> {t('site.section.directionsTo', { place: b.name || b.address })}</span></a>}
                </div>
              </li>
            );
          })}
        </CardList>
      </div>
    );
  }

  if (s.type === "map") {
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {(s.mapTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.mapTitle || s.title}</h2>}
        {mapEmbedUrl(s.mapUrl, s.address || s.location || biz.business_address) ? (
          <div className="space-y-2">
            <div className="rounded-xl overflow-hidden h-48">
              <iframe src={mapEmbedUrl(s.mapUrl, s.address || s.location || biz.business_address)!} title={s.mapTitle || t('site.section.map')} className="w-full h-full border-none" loading="lazy" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{s.address || s.location || biz.business_address}</p>
              {(s.address || s.location || biz.business_address) && (
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address || s.location || biz.business_address)}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                  <MapPin className="h-4 w-4" aria-hidden="true" />{t('site.section.directions')}
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-card border border-border/40 p-6 text-center">
            <MapPin className="biz-text w-7 h-7 mx-auto mb-2" style={{ ...themeTextStyle(themeColor) }} />
            <p className="text-sm">{s.address || s.location || biz.business_address || t('site.section.addressPlaceholder')}</p>
          </div>
        )}
      </div>
    );
  }

  if (s.type === "cta") {
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-12 text-center" style={{ background: s.ctaBg || themeColor }}>
        <h2 className="font-display text-xl font-bold text-white mb-2">{s.ctaTitle || s.title || t('site.section.ctaTitle')}</h2>
        {(s.ctaDesc || s.content) && <p className="text-sm text-white/85 mb-4">{s.ctaDesc || s.content}</p>}
        {(s.ctaBtn || s.cta) && (
          <a href={contactHref}>
            <Button className="rounded-full px-6 bg-white/90 hover:bg-white" style={{ color: s.ctaBg || themeColor }}>{s.ctaBtn || s.cta}</Button>
          </a>
        )}
      </div>
    );
  }

  if (isExtraSection(s.type)) {
    return <ExtraSection s={s} sectionIndex={sectionIndex} themeColor={themeColor} ownerView={isOwner || preview} preview={preview} showroomId={showroomId} ctaTarget={ctaTarget} />;
  }

  if (s.type === "memberships") {
    return <MembershipsSection s={s} sectionIndex={sectionIndex} themeColor={themeColor} showroomId={showroomId} isOwner={Boolean(isOwner)} preview={preview} />;
  }

  if (s.type === "loyalty_card") {
    return <LoyaltySection s={s} sectionIndex={sectionIndex} themeColor={themeColor} showroomId={showroomId} isOwner={Boolean(isOwner)} preview={preview} />;
  }

  if (s.type === "waiting_list") {
    return <WaitingListSection s={s} sectionIndex={sectionIndex} themeColor={themeColor} showroomId={showroomId} preview={preview} />;
  }

  if (s.type === "catering") {
    // Catering request with date and guests (Food & Beverage audit F-006).
    return <CateringSection showroomId={showroomId ?? null} title={s.cateringTitle || s.title} description={s.cateringDesc} themeColor={themeColor} preview={preview} sectionIndex={sectionIndex} />;
  }

  if (s.type === "quote_request") {
    // Guest quote request: what is needed, a budget range and a deadline (Professional Services audit F-002).
    const quoteServices = String(s.quoteServices ?? '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20);
    return <QuoteRequestSection showroomId={showroomId ?? null} businessType={biz.business_type} title={s.quoteTitle || s.title} description={s.quoteDesc} services={quoteServices} lots={exportLots} themeColor={themeColor} preview={preview} sectionIndex={sectionIndex} />;
  }

  if (s.type === "vehicles_for_sale") {
    // Cars for sale with "Ask about this car" and "Book a viewing" (Transport & Logistics audit F-005).
    return <VehiclesForSaleSection sectionIndex={sectionIndex} title={s.vehiclesTitle || s.title || t('site.section.cars')} description={s.vehiclesDesc}
      vehicles={Array.isArray(s.vehicles) ? s.vehicles : []} showroomId={showroomId ?? null} businessName={biz.business_name} themeColor={themeColor} preview={preview} />;
  }

  if (s.type === "properties") {
    // Flats, houses and plots with "Ask about this unit" and "Book a site visit" (Construction & Trade audit F-005).
    return <PropertiesSection sectionIndex={sectionIndex} title={s.unitsTitle || s.title || t('site.section.homes')} description={s.unitsDesc}
      units={Array.isArray(s.units) ? s.units : []} showroomId={showroomId ?? null} businessName={biz.business_name} themeColor={themeColor} preview={preview} />;
  }

  if (s.type === "animals") {
    // Animals for sale with "Ask about this animal" and "Book a viewing" (Agriculture & Farming audit F-008).
    return <AnimalsSection sectionIndex={sectionIndex} title={s.animalsTitle || s.title || t('site.section.animals')} description={s.animalsDesc}
      animals={Array.isArray(s.animals) ? s.animals : []} showroomId={showroomId ?? null} businessName={biz.business_name ?? undefined} themeColor={themeColor} preview={preview} />;
  }

  if (s.type === "parcel_tracking") {
    // A tracking-number box (Transport & Logistics audit F-003).
    return <ParcelTrackingSection sectionIndex={sectionIndex} title={s.trackTitle || s.title || t('site.section.track')} description={s.trackDesc} themeColor={themeColor} />;
  }

  if (s.type === "event_request") {
    // "Check a date" for venues: the date, guests and kind of event (Hospitality & Tourism audit F-004).
    return <CateringSection kind="event" showroomId={showroomId ?? null} title={s.eventTitle || s.title} description={s.eventDesc} themeColor={themeColor} preview={preview} sectionIndex={sectionIndex} />;
  }

  if (s.type === "tours") {
    // Tours with departure dates and seats (Hospitality & Tourism audit F-002).
    return (
      <ToursSection sectionIndex={sectionIndex} title={s.toursTitle || s.title || t('site.section.tours')} description={s.toursDesc || s.content} policy={s.tourPolicy}
        businessId={businessId || biz.business_id || null} businessName={biz.business_name ?? null}
        themeColor={themeColor} isOwner={isOwner} preview={preview} />
    );
  }

  if (s.type === "classes") {
    // Classes with a start date, places left and a waiting list (Education audit F-002, F-003).
    return (
      <ClassesSection sectionIndex={sectionIndex} title={s.classesTitle || s.title || t('site.section.classes')} description={s.classesDesc || s.content}
        businessId={businessId || biz.business_id || null} businessName={biz.business_name ?? null}
        themeColor={themeColor} isOwner={isOwner} preview={preview} />
    );
  }

  if (s.type === "school_application") {
    // "Apply for a place" for a child (Education audit F-004).
    const listed = (v: unknown) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 30);
    return <SchoolApplicationSection showroomId={showroomId ?? null} title={s.applyTitle || s.title} description={s.applyDesc}
      programs={listed(s.programs)} terms={listed(s.terms)} themeColor={themeColor} preview={preview} sectionIndex={sectionIndex} />;
  }

  if (s.type === "rentals") {
    // Vehicles rented by the day on the rooms calendar (Hospitality & Tourism audit F-005).
    return (
      <RoomsSection kind="vehicle" sectionIndex={sectionIndex} title={s.rentalsTitle || s.title || t('site.section.rentals')} description={s.rentalsDesc || s.content}
        policy={{ text: s.rentalPolicy }}
        // Car hire is Transport or Hospitality; any other business hires out machines or gear (camera, tool, event hire).
        machinesFirst={![biz.business_main_category, biz.category, biz.business_category].some((c) => c === 'Transport & Logistics' || c === 'Hospitality & Tourism')}
        businessId={businessId || biz.business_id || null} businessName={biz.business_name ?? null}
        themeColor={themeColor} isOwner={isOwner} preview={preview} />
    );
  }

  if (s.type === "gift_cards") {
    // Gift cards and packages (Beauty & Personal Care audit F-005).
    return (
      <div id={`section-${sectionIndex}`}>
        <GiftCardsSection businessId={businessId || biz.business_id || null} title={s.giftTitle || s.title} description={s.giftDesc} themeColor={themeColor} preview={preview} isOwner={isOwner} />
      </div>
    );
  }

  if (s.type === "booking") {
    const requestName = s.requestName || s.bookingTitle || s.title || "Appointment request";
    const buttonLabel = s.bookingBtn || t('site.section.bookingButton');
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20 text-center">
        <h2 className="font-display text-lg font-bold mb-2">{s.bookingTitle || s.title || t('site.section.bookingTitle')}</h2>
        {(s.bookingDesc || s.content) && <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">{s.bookingDesc || s.content}</p>}
        {/* Real booking when the business lists bookable services (Health & Medical audit F-003). */}
        <BookingSectionAction
          businessId={businessId || biz.business_id || null}
          businessName={biz.business_name || undefined}
          businessType={biz.business_type}
          label={buttonLabel}
          color={fillForWhiteText(themeColor)}
          preview={preview || isOwner}
          contactHref={contactHref}
          onRequest={onGetQuote ? () => onGetQuote(requestName, s.bookingDesc || s.content) : undefined}
        />
      </div>
    );
  }

  if (s.type === "rooms") {
    return (
      <RoomsSection sectionIndex={sectionIndex} title={s.roomsTitle || s.title || t('site.section.rooms')} description={s.roomsDesc || s.content}
        policy={{ checkIn: s.checkInTime, checkOut: s.checkOutTime, text: s.stayPolicy }}
        businessId={businessId || biz.business_id || null} businessName={biz.business_name ?? null}
        themeColor={themeColor} isOwner={isOwner} preview={preview} />
    );
  }

  if (s.type === "caseStudies") {
    const cases = Array.isArray(s.caseStudies) ? s.caseStudies : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.caseTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.caseTitle || s.title}</h2>}
        <CardList className="space-y-3">
          {cases.map((c, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 bg-card" style={{ borderLeft: `4px solid ${themeColor}` }}>
              <h3 className="text-sm font-semibold">{c.title}</h3>
              {c.summary && <p className="text-xs text-muted-foreground mt-1">{c.summary}</p>}
              {c.result && <p className="text-xs font-semibold text-success mt-2">✅ <ValueIn text={String(c.result)} value={c.result} /></p>}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "partners") {
    const partners = Array.isArray(s.partners) ? s.partners : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20">
        {(s.partnersTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4 text-center">{s.partnersTitle || s.title}</h2>}
        <CardList className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {partners.map((p, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 bg-card text-center">
              {p.logo ? (
                <SafeImage fill={false} width={800} height={600} loading="lazy" data-card-icon="" src={p.logo} alt={p.name || ""} className="h-10 mx-auto mb-2 object-contain" />
              ) : (
                <div data-card-icon="" className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{(p.name || "?").charAt(0)}</div>
              )}
              <h3 className="text-sm font-semibold">{p.name}</h3>
              {p.note && <p className="text-xs text-muted-foreground mt-0.5">{p.note}</p>}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "awards") {
    const awards = Array.isArray(s.awards) ? s.awards : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.awardsTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4">{s.awardsTitle || s.title}</h2>}
        <CardList className="space-y-2">
          {awards.map((a, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-border/40">
              <Medal className="biz-text w-5 h-5 shrink-0 mt-0.5" style={{ ...themeTextStyle(themeColor) }} />
              <div>
                <h3 className="text-sm font-semibold">{a.title}</h3>
                {a.detail && <p className="text-xs text-muted-foreground mt-0.5">{a.detail}</p>}
              </div>
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "industries") {
    const industries = Array.isArray(s.industries) ? s.industries : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        {(s.industriesTitle || s.title) && <h2 className="font-display text-lg font-bold mb-4 text-center">{s.industriesTitle || s.title}</h2>}
        <CardList className="grid grid-cols-2 gap-3">
          {industries.map((ind, i) => (
            <div key={i} className="p-4 rounded-xl border border-border/40 text-center">
              <h3 className="text-sm font-semibold">{ind.name}</h3>
              {ind.desc && <p className="text-xs text-muted-foreground mt-1">{ind.desc}</p>}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  if (s.type === "social") {
    const socials = [
      { url: s.facebook, label: "Facebook" },
      { url: s.instagram, label: "Instagram" },
      { url: s.telegram, label: "Telegram" },
      { url: s.youtube, label: "YouTube" },
      { url: s.tiktok, label: "TikTok" },
      { url: s.twitter, label: "Twitter / X" },
      { url: s.linkedin, label: "LinkedIn" },
    ].filter(x => x.url);
    if (socials.length > 0) {
      return (
        <div id={`section-${sectionIndex}`} className="px-5 py-6 border-t border-border/30">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {socials.map(({ url, label }) => (
              <a key={label} href={url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/50 text-xs font-medium text-muted-foreground hover:text-foreground hover:shadow-sm transition-all">
                <Share2 className="biz-text w-3 h-3" style={{ ...themeTextStyle(themeColor) }} /> {label}
              </a>
            ))}
          </div>
        </div>
      );
    }
  }

  if (s.type === "newsletter") {
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 bg-secondary/20 text-center">
        <h2 className="font-display text-lg font-bold mb-2">{s.newsTitle || s.title || t('site.section.newsTitle')}</h2>
        {(s.newsDesc || s.content) && <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">{s.newsDesc || s.content}</p>}
        <NewsletterForm showroomId={showroomId} preview={preview} buttonLabel={s.newsBtn || t('site.section.subscribe')} themeColor={themeColor} />
      </div>
    );
  }

  if (s.type === "live_location_tracking") {
    return (
      <div id={`section-${sectionIndex}`}>
        <LiveLocationSection businessId={businessId || biz.business_id || null} title={s.locationTitle || s.title || t('site.live.title')} isOwner={isOwner} themeColor={themeColor} />
      </div>
    );
  }

  if (s.type === "save_showroom") {
    // The showroom/business ID to bookmark — use profile.id (business entity id)
    const saveId = (showroomId || biz.id) as string | undefined;
    const showroomName = (biz.business_name || biz.title || t('site.section.thisShowroom')) as string;
    const title = s.saveTitle || s.title || t('site.section.saveTitle');
    const desc = s.saveDesc || s.content || t('site.section.saveDesc');


    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10 text-center bg-secondary/10 border-t border-border/30">
        <Bookmark className="biz-text w-8 h-8 mx-auto mb-3" style={{ ...themeTextStyle(themeColor) }} />
        <h2 className="font-display text-lg font-bold mb-1">{title}</h2>
        {desc && <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">{desc}</p>}
        <div className="flex items-center justify-center">
          {saveId && !preview ? (
            <BookmarkButton
              targetId={saveId}
              targetType="showroom"
              itemData={{ title: showroomName }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full border-2 text-sm font-semibold transition-all"
            />
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-5 text-sm font-semibold text-muted-foreground">
              <Bookmark className="h-4 w-4" aria-hidden="true" /> {t('site.section.save')}
            </span>
          )}
        </div>
        {(preview || !saveId) && <p className="mt-2 text-xs text-muted-foreground">{t('site.section.saveLater')}</p>}
      </div>
    );
  }

  // ── Delivery options ──────────────────────────────────────────────
  if (s.type === "delivery") {
    const zones = Array.isArray(s.deliveryZones) ? s.deliveryZones : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <Truck className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.deliveryTitle || s.title || t('site.section.delivery')}</h2>
        </div>
        {zones.length > 0 && (
          <div className="divide-y divide-border/40 rounded-xl border border-border/40 overflow-hidden mb-3">
            {zones.map((z: { zone?: string; fee?: string; time?: string }, i: number) => (
              <div key={i} className="flex items-center justify-between gap-4 px-4 py-3 bg-card">
                <div>
                  <p className="text-sm font-semibold">{z.zone}</p>
                  {z.time && <p className="text-xs text-muted-foreground">{z.time}</p>}
                </div>
                {z.fee && <p className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{z.fee}</p>}
              </div>
            ))}
          </div>
        )}
        {s.deliveryNote && <p className="text-xs text-muted-foreground">{s.deliveryNote as string}</p>}
      </div>
    );
  }

  // ── Licences & certificates ────────────────────────────────────────
  if (s.type === "certifications") {
    const certs = Array.isArray(s.certs) ? s.certs : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <BadgeCheck className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.certsTitle || s.title || t('site.section.certs')}</h2>
        </div>
        <CardList className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {certs.map((c: { name?: string; issuer?: string; year?: string; number?: string; grade?: string; validUntil?: string }, i: number) => (
            <div key={i} className="flex items-start gap-3 rounded-xl border border-border/40 bg-card p-4">
              <BadgeCheck className="biz-text w-5 h-5 mt-0.5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
              <div>
                <p className="text-sm font-semibold">{c.name}</p>
                {c.issuer && <p className="text-xs text-muted-foreground">{c.issuer}</p>}
                {/* A licence number lets a client check it with the regulator (Professional Services audit F-009). */}
                {c.grade && <p className="text-xs text-muted-foreground">{c.grade}</p>}
                {c.number && <p className="text-xs text-muted-foreground"><ValueIn text={t('site.section.licenceNo', { number: c.number })} value={c.number} /></p>}
                {/* Never show a lapsed licence as current (Construction & Trade audit F-004). */}
                {c.validUntil && <p data-testid="cert-valid-until" className="text-xs text-muted-foreground"><ValueIn text={licenceLapse(c.validUntil) === 'expired' ? t('site.section.expired', { date: c.validUntil }) : t('site.section.validUntil', { date: c.validUntil })} value={c.validUntil} /></p>}
                {c.year && <p className="text-xs text-muted-foreground">{c.year}</p>}
              </div>
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  // ── Brands we carry ────────────────────────────────────────────────
  if (s.type === "brands") {
    const brandList = Array.isArray(s.brands) ? s.brands : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <Tag className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.brandsTitle || s.title || t('site.section.brands')}</h2>
        </div>
        <CardList className="flex flex-wrap gap-3">
          {brandList.map((b: { name?: string; logo?: string; note?: string }, i: number) => (
            <div key={i} className="flex flex-col items-center gap-1 rounded-xl border border-border/40 bg-card px-4 py-3 min-w-[80px]">
              {b.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.logo} alt={b.name || ""} className="h-8 w-auto object-contain" loading="lazy" />
              ) : (
                <Tag className="biz-text w-6 h-6" style={{ ...themeTextStyle(themeColor) }} />
              )}
              <p className="text-xs font-semibold text-center">{b.name}</p>
              {b.note && <p className="text-[10px] text-muted-foreground text-center">{b.note}</p>}
            </div>
          ))}
        </CardList>
      </div>
    );
  }

  // ── Events & schedule ──────────────────────────────────────────────
  if (s.type === "event_schedule") {
    const eventList = Array.isArray(s.events) ? s.events : [];
    // A site's category comes from the showroom (category) or the business (business_main_category).
    const educationSite = [biz.business_main_category, biz.category, biz.business_category].includes('Education') || isTeachingType(biz.business_type);
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.eventsTitle || s.title || t('site.section.events')}</h2>
        </div>
        <div className="space-y-3">
          {eventList.map((ev: { title?: string; date?: string; price?: string; seats?: string; product_id?: string }, i: number) => (
            <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-border/40 bg-card px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{ev.title}</p>
                <p className="text-xs text-muted-foreground"><FactsLine facts={[ev.date && String(ev.date), ev.seats && { text: t('site.section.seats', { seats: ev.seats }), value: ev.seats }].filter(Boolean) as Fact[]} /></p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                {ev.price && <p className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{ev.price}</p>}
                {!isOwner && (
                  <ScheduleRowButton row={ev} category={educationSite ? 'Education' : null} showroomId={showroomId ?? null} businessName={biz.business_name ?? null}
                    themeColor={themeColor} preview={preview} onBuy={onBuy} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── Before & after ─────────────────────────────────────────────────
  if (s.type === "before_after") {
    const pairs = Array.isArray(s.baPairs) ? s.baPairs : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <ArrowLeftRight className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.baTitle || s.title || t('site.section.beforeAfter')}</h2>
        </div>
        <div className="space-y-4">
          {pairs.map((p: { label?: string; before?: string; after?: string }, i: number) => (
            <div key={i} className="rounded-xl border border-border/40 overflow-hidden bg-card">
              {p.label && <p className="px-4 pt-3 text-sm font-semibold">{p.label}</p>}
              <div className="grid grid-cols-2 gap-0.5 p-3">
                <div className="relative rounded-lg overflow-hidden aspect-square bg-secondary/30">
                  {p.before
                    ? <SafeImage fill={false} width={400} height={400} src={p.before} alt={t('site.section.before')} className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">{t('site.section.before')}</div>}
                  <span className="absolute bottom-1 left-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white">{t('site.section.before')}</span>
                </div>
                <div className="relative rounded-lg overflow-hidden aspect-square bg-secondary/30">
                  {p.after
                    ? <SafeImage fill={false} width={400} height={400} src={p.after} alt={t('site.section.after')} className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">{t('site.section.after')}</div>}
                  <span className="absolute bottom-1 right-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{t('site.section.after')}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── We're hiring ───────────────────────────────────────────────────
  if (s.type === "job_openings") {
    const jobList = Array.isArray(s.jobs) ? s.jobs : [];
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} />
          <h2 className="font-display text-lg font-bold">{s.jobsTitle || s.title || t('site.section.hiring')}</h2>
        </div>
        <div className="space-y-3">
          {jobList.map((j: { title?: string; type?: string; desc?: string; salary?: string }, i: number) => (
            <div key={i} className="rounded-xl border border-border/40 bg-card p-4">
              <div className="flex items-start justify-between gap-3 mb-1">
                <p className="text-sm font-semibold">{j.title}</p>
                {j.type && <span className="shrink-0 rounded-full border border-border/60 px-2 py-0.5 text-[11px] text-muted-foreground">{j.type}</span>}
              </div>
              {j.desc && <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{j.desc}</p>}
              <div className="flex items-center justify-between gap-2">
                {j.salary && <p className="biz-text text-xs font-medium" style={{ ...themeTextStyle(themeColor) }}>{j.salary}</p>}
                {/* "Apply" sends a short application (Professional Services audit F-005). */}
                <JobApplyButton showroomId={showroomId} jobTitle={String(j.title ?? '')} businessName={biz.business_name} themeColor={themeColor} preview={preview} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── Feed announcement ticker ───────────────────────────────────────
  // This section type does NOT render inside the showroom page itself —
  // its content is read by BusinessFeedCard and shown as a TickerBar at
  // the bottom of the business card in the feed.  Inside the Studio
  // preview we show a small info card so the owner can see what they typed.
  if (s.type === "feed_ticker") {
    const text = (s.tickerText as string | undefined) ?? '';
    const type = (s.tickerType as string | undefined) ?? 'auto';
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-6">
        <div className="rounded-xl border border-border/40 bg-secondary/30 p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-semibold">📢 {t('site.ticker.title')}</span>
            {preview && (
              <span className="ml-auto rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-semibold text-primary">
                {t('site.ticker.previewOnly')}
              </span>
            )}
          </div>
          {text ? (
            /* Show a live preview of the TickerBar so the owner sees exactly
               how it will look at the bottom of their feed card */
            <div className="rounded-lg overflow-hidden border border-border/40">
              {/* Inline mini ticker — same colours as the real TickerBar */}
              <div className="flex items-center overflow-hidden bg-card">
                <div className={`shrink-0 flex items-center gap-1 px-3 py-2 text-white text-[10px] font-bold tracking-widest uppercase ${
                  type === 'promo' ? 'bg-primary' :
                  type === 'news'  ? 'bg-destructive' :
                  type === 'contact' ? 'bg-primary' :
                  type === 'location' ? 'bg-primary' :
                  'bg-brand-secondary'
                }`}>
                  {type === 'promo' ? `🏷 ${t('site.ticker.promo')}` : type === 'news' ? `🔴 ${t('site.ticker.live')}` : type === 'contact' ? `📞 ${t('site.ticker.contact')}` : type === 'location' ? `📍 ${t('site.ticker.location')}` : `📢 ${t('site.ticker.info')}`}
                </div>
                <p className="flex-1 truncate px-3 text-xs font-medium text-foreground">{text}</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t('site.ticker.empty')}
            </p>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t('site.ticker.where')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-8">
      <h2 className="font-display text-lg font-bold mb-2">{s.title}</h2>
      <p className="text-sm text-muted-foreground">{s.content || s.subtitle || ""}</p>
    </div>
  );
}


/** Email sign-up that saves to the owner's list (POST /api/showrooms/:id/newsletter). */
function NewsletterForm({ showroomId, preview, buttonLabel, themeColor }: { showroomId?: string | null; preview: boolean; buttonLabel: string; themeColor: string }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const live = Boolean(showroomId) && !preview;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!live) return;
    setError("");
    setState("sending");
    try {
      await client.post(`/api/showrooms/${showroomId}/newsletter`, { email });
      setState("done");
    } catch (err) {
      setError(apiErrorMessage(err, tx('site.news.failed', 'Could not sign you up. Try again.')));
      setState("idle");
    }
  };
  if (state === "done") return <p role="status" className="text-sm font-medium text-success">{t('site.news.done')}</p>;
  return (
    <form onSubmit={submit} className="mx-auto max-w-md">
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t('site.news.placeholder')} aria-label={t('site.news.label')}
          className="min-h-11 px-4 py-2 rounded-full border border-border/60 bg-card text-sm w-56 outline-none focus:border-primary" />
        <Button type="submit" disabled={!live || state === "sending"} className="min-h-11 rounded-full text-white px-5" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
          <Send className="w-3.5 h-3.5 mr-1" /> {buttonLabel}
        </Button>
      </div>
      {!live && <p className="mt-2 text-xs text-muted-foreground">{t('site.news.later')}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </form>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

/** The small "Buy Now" pill on website cards ("Request" for a service the owner prices). */
function CardBuyButton({ themeColor, onClick, label }: { themeColor: string; onClick: () => void; label?: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[11px] font-semibold px-2.5 py-1 rounded-full text-white transition-opacity hover:opacity-90 active:scale-95"
      style={{ backgroundColor: fillForWhiteText(themeColor) }}
    >
      {label || t('site.section.buyNow')}
    </button>
  );
}
