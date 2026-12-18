'use client';
/**
 * Studio's live preview. It renders the sections through the same
 * SectionRenderer as the published site (views/ShowroomView.tsx), with the
 * same added contact block and footer, so what owners see is what visitors
 * get. Buttons that would start an order explain themselves instead.
 */
import { showroomSlugPreview } from "@/lib/showroomSlug";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import BrandLogo from "@/components/brand/BrandLogo";
import { entities } from "@/lib/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { serializeShowroomSections } from "@/lib/showroomSectionsCodec";
import { siteFontFamily } from "@/lib/siteFonts";
import SamplePhotoCreditLine from "@/components/showroom/SamplePhotoCreditLine";
import { samplePhotosIn } from "@/lib/samplePhotos";
import PreviewSectionFrame, { type PreviewEditing } from "@/components/showroom/studio/PreviewSectionFrame";
import SectionRenderer, { firstProductsIndex, isCatalogueSection, resolveCtaTarget, sitePhone, siteWhatsapp, siteExportLots } from "@/components/showroom/SectionRenderer";

interface Props {
  formData: Record<string, any>;
  activeSections: string[];
  mode: "desktop" | "tablet" | "mobile";
  showWhatsapp: boolean;
  fontFamily: string;
  /** The business this site belongs to (How to pay me, Live location). */
  businessId?: string | null;
  /**
   * Compact mode — used on the phone Studio layout.
   * Removes the outer browser-chrome frame and padding so the site preview
   * fills the available space edge-to-edge without the decorative grey shell.
   */
  compact?: boolean;
  /**
   * Editing from the preview (flag studio_preview_editing): each section gets
   * a frame with Edit, Move, Delete and Add below. Left out, the preview is
   * view-only, as on the full-screen preview.
   */
  editing?: PreviewEditing;
}

/** Same default as a published site without its own theme colour. */
const THEME = "#D4AF37";

function BuilderPreview({ formData: d, activeSections, mode, showWhatsapp, fontFamily, businessId = null, compact = false, editing }: Props) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const sections = useMemo(() => serializeShowroomSections(activeSections, d) as Array<Record<string, any>>, [activeSections, d]);
  const wantsCatalogue = sections.some(s => isCatalogueSection(s.type));
  const [products, setProducts] = useState<Array<Record<string, any>>>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  // The owner's real active products, as visitors will see them.
  useEffect(() => {
    if (!wantsCatalogue || !user?.id) return;
    let cancelled = false;
    // Only the linked business's products, as on the live site (audit F-007).
    entities.Product.filterPage({ seller_id: user.id, status: "active", ...(businessId ? { for_business: businessId } : {}) }, "-created_at", 24)
      .then(({ items }) => { if (!cancelled) setProducts(items); })
      .catch(() => { if (!cancelled) setProducts([]); });
    return () => { cancelled = true; };
  }, [wantsCatalogue, user?.id, businessId]);

  const categories = useMemo(() => [...new Set(products.map(p => String(p.category || "").trim()).filter(Boolean))].sort(), [products]);
  const shown = products.filter(p =>
    (!category || p.category === category) &&
    (!search.trim() || `${p.title} ${p.description ?? ""} ${p.category ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())));

  const title = String(d.title || "").trim() || t("site.yourBusiness");
  const profile = { business_name: title, business_description: d.subtitle || "", display_name: title };
  const ctaTarget = resolveCtaTarget(sections);
  const productsIdx = firstProductsIndex(sections);
  const explain = () => toast.info(t("site.preview.orderExplain"));
  const whatsapp = String(d.whatsapp || "").replace(/\D/g, "");
  const maxW = mode === "mobile" ? "375px" : mode === "tablet" ? "768px" : "100%";

  /** The site content — shared between compact and full-frame modes. */
  const siteContent = (
    <div className="relative bg-card text-foreground"
      style={{
        fontFamily: siteFontFamily(fontFamily),
        // In compact mode fill edge-to-edge; in full mode cap at maxW with rounded bottom corners.
        borderRadius: compact ? 0 : "0 0 8px 8px",
        overflow: "hidden",
        maxWidth: compact ? "100%" : maxW,
        margin: "0 auto",
        minHeight: 200,
        boxShadow: compact ? "none" : "0 2px 16px rgba(0,0,0,.1)",
      }}>
      {sections.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted-foreground">{t("site.preview.empty")}</p>
      ) : sections.map((section, i) => {
        const rendered = (
        <SectionRenderer
          section={section}
          sectionIndex={i}
          products={isCatalogueSection(section.type) ? shown : []}
          productSearch={search}
          productCategory={category}
          productCategories={categories}
          onProductSearchChange={setSearch}
          onProductCategoryChange={setCategory}
          themeColor={THEME}
          profile={profile}
          showProductLinks={false}
          onBuy={explain}
          onGetQuote={explain}
          ctaTarget={ctaTarget}
              whatsappNumber={siteWhatsapp(sections)}
              exportLots={siteExportLots(sections)}
              phoneNumber={sitePhone(sections)}
          isPrimaryProducts={i === productsIdx}
          businessId={businessId}
          preview
        />
        );
        // section.type is the section's key (serializeShowroomSections).
        return editing ? (
          <PreviewSectionFrame key={String(section.type)} sectionKey={String(section.type)} data={section} index={i} count={sections.length} editing={editing}>
            {rendered}
          </PreviewSectionFrame>
        ) : <React.Fragment key={`${section.type}-${i}`}>{rendered}</React.Fragment>;
      })}
      {sections.length > 0 && !sections.some(s => s.type === "contact") && (
        <SectionRenderer section={{ type: "contact", title: t("site.contact.title") }} sectionIndex={sections.length} themeColor={THEME} profile={profile} preview />
      )}
      {showWhatsapp && whatsapp && (
        <div className="flex justify-end px-3 py-2">
          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#127a45] text-white shadow-md">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" /></svg>
          </span>
        </div>
      )}
      <div className="px-5 py-6 bg-secondary text-center">
        <p className="inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground">© {new Date().getFullYear()} {title}. {t("site.poweredBy")} <BrandLogo className="w-3.5 h-3.5" /> Nodbusiness</p>
        {/* Credits for the sample photos still on the page (only in Studio: a site with one cannot be published). */}
        <SamplePhotoCreditLine urls={samplePhotosIn(sections)} className="mx-auto mt-2 max-w-2xl text-[11px] leading-relaxed" />
      </div>
    </div>
  );

  // ── Compact mode (phone Studio): no outer frame, no browser chrome, fills edge-to-edge ──
  if (compact) {
    return (
      <div style={{ height: "100%", overflow: "auto" }}>
        {siteContent}
      </div>
    );
  }

  // ── Full mode (desktop/tablet Studio): grey outer shell + browser chrome address bar ──
  return (
    <div style={{ background: "#e8ecf1", borderRadius: 12, padding: 10, height: "100%", overflow: "auto" }}>
      <div style={{ background: "#d4d4d4", padding: "5px 8px", display: "flex", alignItems: "center", gap: 4, borderRadius: "8px 8px 0 0", maxWidth: maxW, margin: "0 auto" }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#e74c3c", display: "inline-block" }} />
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f39c12", display: "inline-block" }} />
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#27ae60", display: "inline-block" }} />
        <span style={{ flex: 1, background: "#fff", borderRadius: 8, padding: "2px 8px", fontSize: 10, color: "#64748b", textAlign: "center", marginLeft: 4 }}>
          nodbusiness.vercel.app/showroom/{showroomSlugPreview(title)}
        </span>
      </div>
      {siteContent}
    </div>
  );
}

/** Memoised: Studio re-renders on every keystroke, the preview only when its inputs change. */
export default React.memo(BuilderPreview);
