'use client';
import { hasPageChoice, inPageOrder, isSitePage, neighbour, pageAfterDrop, pageKey, studioPage, studioPages, type SitePage } from '@/lib/sitePages';
import React, { useState, useEffect, useEffectEvent, useLayoutEffect, useRef, useCallback, useMemo, useDeferredValue } from "react";
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/lib/AuthContext";
import { entities } from "@/lib/api/entities";
import { apiFetch } from "@/lib/api/client";
import { Trans, useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

import { ArrowLeft, Check, CheckCircle, Cloud, Eye, Layers, Loader2, PanelLeftClose, PanelLeftOpen, PenLine, RotateCcw, RotateCw, Save, X } from "lucide-react";
import { toast } from "sonner";
import { SECTION_TYPES, CATEGORY_DEFAULT_SECTIONS, SCRATCH_SECTIONS, getSectionType } from "@/lib/builderSections";
import { moveSectionBefore, moveSectionTo } from "@/lib/sectionOrder";
import { withoutStandIns } from "@/lib/inlineTextFields";
import { checkField, fieldRule } from "@/lib/builderFieldRules";
import { Button } from "@/components/ui/button";
import SectionsPanel from "@/components/showroom/studio/SectionsPanel";
import SeeThroughPanel from "@/components/showroom/studio/SeeThroughPanel";
import { MoreMenu, StyleMenu, type PreviewMode } from "@/components/showroom/studio/StudioMenus";
import { useStudioLayout } from "@/hooks/useStudioLayout";
import { useDragResize } from "@/hooks/useDragResize";
import { serializeShowroomSections } from "@/lib/showroomSectionsCodec";
import { findSamplePhotos, samplePhotoMessage } from "@/lib/samplePhotos";
import { showroomCoverImage } from "@/lib/showroomCover";
import { unsetHoursSection } from '@/lib/openingHours';
import { allSampleText, collectSampleText, findSampleText, groupFieldKeys, sampleTextMessage } from "@/lib/sampleText";
import { canonicalTypeName, findSamplePlaceholders, samplePlaceholderKeys, getShowroomTemplateSample, type SampleOptions } from "@/lib/showroomTemplateSamples";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import { hasCategoryStarter } from "@/lib/starterContent";
import BuilderForm from "@/components/showroom/BuilderForm";
import BuilderPreview from "@/components/showroom/BuilderPreview";
import type { PreviewEditing } from "@/components/showroom/studio/PreviewSectionFrame";
import { emptyFields, filledShare, publishStops, todoFieldId, type StoppingKind, type TodoPlace } from '@/lib/studioTodo';
import WebsiteHistoryDialog from '@/components/showroom/studio/WebsiteHistoryDialog';
import { readStoredSite, readVersion, siteFontFamilyName, type SiteCopy } from '@/lib/websiteHistory';
import PageHint from '@/components/showroom/studio/PageHint';
import { createSelectionStore } from "@/lib/selectionStore";
import { useLocalizedSections } from "@/lib/useLocalizedSections";
import ErrorBoundary from '@/components/ErrorBoundary';
import { VisibilitySelect, asVisibility, type BusinessVisibility } from '@/components/business/VisibilityChoice';
import PublishBusinessDialog, { type NewBusiness } from '@/components/showroom/PublishBusinessDialog';
import PublishChecklistDialog, { type ChecklistTopic } from '@/components/showroom/PublishChecklistDialog';
import { riskyPhrases, type RiskyHit } from '@/lib/contentRules';
import { getBusinessCategoryForBuilder } from '@/lib/showroomCategoryMapping';
import { baseKey, withoutSection } from '@/lib/sectionCopies';
import { getSectionPlanRequirement, keptSectionsOf } from '@/lib/sectionPlanRequirement';
import FeedSpotlightPanel from '@/components/showroom/studio/FeedSpotlightPanel';
import FeedSpotlightPreview from '@/components/showroom/studio/FeedSpotlightPreview';
import { spotlightSectionIds as spotlightSectionIdsFrom } from '@/lib/spotlightSections';

// ── Phone sheet constants (module-level — shared, never recreated) ────────────
/** Distance from viewport top the sheet cannot go above — equals app header h-14. */
const PHONE_SHEET_MIN_TOP = 56;
const PHONE_EDITOR_TOP_KEY  = 'nb_studio_phone_editor_top';
/** "Hide form" in Studio's Live preview, remembered on this device. */
const FORM_HIDDEN_KEY = 'nb_studio_form_hidden';
const PHONE_SECTION_TOP_KEY = 'nb_studio_phone_section_top';

const PAGE_HINT_SEEN_KEY = 'nb_studio_page_hint_seen';

/** Whether the one-time hint above the preview has done its job on this device (Step 13). */
function readPageHintSeen(): boolean {
  try { return localStorage.getItem(PAGE_HINT_SEEN_KEY) === '1'; } catch { return false; }
}

/** The owner's own "Hide form" / "Show form" choice on this device, or null when they never chose. */
function readFormChoice(): boolean | null {
  try {
    const v = localStorage.getItem(FORM_HIDDEN_KEY);
    return v === null ? null : v === '1';
  } catch { return null; } // private mode, or drawn on the server
}

function readSheetTop(key: string): number | null {
  // Null means "not yet measured" — initialised on first mount.
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}

function saveSheetTop(key: string, v: number) {
  try { localStorage.setItem(key, String(Math.round(v))); } catch { /* ok */ }
}

// Smart category-aware default form data — ported from use 1.html
function getSmartDefaults(templateName: string, category: string): Record<string, any> {
  const base = {
    title: templateName || "My Business",
    subtitle: `Welcome to ${templateName || "our business"}`,
    cta: "Contact Us",
    heroBg: "#b8860b", heroBg2: "#d4a843",
    aboutTitle: "About Us", aboutDesc: "",
    galleryTitle: "Gallery", galleryImages: [],
    teamTitle: "Our Team", members: [],
    faqTitle: "Frequently Asked Questions", faqs: [],
    featTitle: "Why Choose Us", features: [],
    statsTitle: "By the Numbers", stats: [],
    pricingTitle: "Pricing", plans: [],
    portTitle: "Our Work", portfolio: [],
    newsTitle: "Stay Updated", newsDesc: "Subscribe to our newsletter", newsBtn: "Subscribe",
    vidTitle: "Watch Our Story", vidUrl: "", vidDesc: "",
    mapTitle: "Find Us", mapUrl: "", address: "",
    ctaTitle: "Ready to Get Started?", ctaDesc: "Contact us today", ctaBtn: "Contact Us", ctaBg: "#b8860b",
    bookingTitle: "Book an Appointment", bookingDesc: "Schedule your session", bookingBtn: "Book Now",
    processTitle: "How It Works", processSteps: [],
    caseTitle: "Success Stories", caseStudies: [],
    partnersTitle: "Our Partners", partners: [],
    awardsTitle: "Awards & Recognition", awards: [],
    resourcesTitle: "Resources", resources: [],
    industriesTitle: "Industries We Serve", industries: [],
    // Never a fact the owner did not give (audit 2026-11-14): no default opening hours.
    location: "", phone: "", email: "", hours: "",
    whatsapp: "", facebook: "", instagram: "", telegram: "",
    youtube: "", tiktok: "", twitter: "", linkedin: "",
  };

  // Category-aware item defaults (from use 1.html getSmartDefaults)
  const cat = category || "";
  if (cat.includes("Food") || cat.includes("Beverage"))
    return { ...base, heroBg:"#f39c12", heroBg2:"#d68910", itemsTitle:"Our Menu",
      items:[{name:"Signature Dish",desc:"Delicious & fresh",price:"ETB 250",icon:"fa-utensils"},{name:"Special Drink",desc:"Refreshing",price:"ETB 80",icon:"fa-mug-hot"},{name:"Dessert",desc:"Sweet treat",price:"ETB 120",icon:"fa-ice-cream"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Health") || cat.includes("Medical"))
    return { ...base, heroBg:"#27ae60", heroBg2:"#1e8449", itemsTitle:"Our Services",
      items:[{name:"Consultation",desc:"Expert medical advice",price:"ETB 500",icon:"fa-stethoscope"},{name:"Treatment",desc:"Personalized care",price:"ETB 1,200",icon:"fa-heart-pulse"},{name:"Follow-up",desc:"Ongoing support",price:"ETB 300",icon:"fa-calendar-check"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Beauty") || cat.includes("Personal"))
    return { ...base, heroBg:"#ff6f91", heroBg2:"#e91e7a", itemsTitle:"Our Services",
      items:[{name:"Haircut",desc:"Stylish cut",price:"ETB 300",icon:"fa-scissors"},{name:"Color Treatment",desc:"Premium coloring",price:"ETB 800",icon:"fa-paint-brush"},{name:"Facial",desc:"Deep cleanse",price:"ETB 600",icon:"fa-spa"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Construction") || cat.includes("Trade"))
    return { ...base, heroBg:"#8e44ad", heroBg2:"#6c3483", itemsTitle:"Our Work",
      items:[{name:"Consultation",desc:"Expert advice",price:"Free",icon:"fa-hard-hat"},{name:"Residential",desc:"Full construction",price:"Get Quote",icon:"fa-house"},{name:"Commercial",desc:"Business builds",price:"Get Quote",icon:"fa-building"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Education"))
    return { ...base, heroBg:"#1abc9c", heroBg2:"#148f77", itemsTitle:"Our Programs",
      items:[{name:"Beginner Course",desc:"Start your journey",price:"ETB 500/mo",icon:"fa-book"},{name:"Advanced Program",desc:"Level up skills",price:"ETB 900/mo",icon:"fa-graduation-cap"},{name:"Workshop",desc:"Intensive 1-day",price:"ETB 300",icon:"fa-chalkboard-teacher"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Transport") || cat.includes("Logistics"))
    return { ...base, heroBg:"#2980b9", heroBg2:"#1f618d", itemsTitle:"Our Services",
      items:[{name:"Standard Delivery",desc:"Same-day delivery",price:"ETB 50",icon:"fa-truck"},{name:"Express",desc:"2-hour delivery",price:"ETB 120",icon:"fa-rocket"},{name:"Bulk",desc:"Large orders",price:"Get Quote",icon:"fa-boxes-stacked"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Professional"))
    return { ...base, heroBg:"#d4a017", heroBg2:"#b8860b", itemsTitle:"Our Services",
      items:[{name:"Consultation",desc:"Expert advice",price:"ETB 800",icon:"fa-briefcase"},{name:"Full Service",desc:"End-to-end support",price:"ETB 3,500",icon:"fa-handshake"},{name:"Retainer",desc:"Monthly support",price:"ETB 5,000/mo",icon:"fa-calendar"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Agriculture"))
    return { ...base, heroBg:"#2e7d32", heroBg2:"#1b5e20", itemsTitle:"Our Products",
      items:[{name:"Fresh Produce",desc:"Farm fresh",price:"ETB 50/kg",icon:"fa-leaf"},{name:"Organic Bundle",desc:"Weekly box",price:"ETB 350",icon:"fa-seedling"},{name:"Wholesale",desc:"Bulk orders",price:"Get Quote",icon:"fa-truck"}], servTitle:"Our Services", services:[] };
  if (cat.includes("Hospitality") || cat.includes("Tourism"))
    return { ...base, heroBg:"#e91e63", heroBg2:"#c2185b", itemsTitle:"Our Packages",
      items:[{name:"City Tour",desc:"Half-day city highlights",price:"ETB 800",icon:"fa-map"},{name:"Day Trip",desc:"Full-day experience",price:"ETB 1,500",icon:"fa-camera"},{name:"Package Tour",desc:"3-day adventure",price:"ETB 5,000",icon:"fa-plane"}], servTitle:"Our Services", services:[] };
  // Business & Commerce default
  return { ...base, itemsTitle:"Our Products", servTitle:"Our Services",
    items:[{name:"Product One",desc:"Quality item",price:"ETB 500",icon:"fa-box"},{name:"Product Two",desc:"Premium option",price:"ETB 900",icon:"fa-star"},{name:"Product Three",desc:"Best value",price:"ETB 1,200",icon:"fa-gem"}], services:[] };
}

function getDefaultFormData(templateName: string, category: string, sampleId = "", options: SampleOptions = {}): Record<string, any> {
  if (sampleId) return getShowroomTemplateSample(templateName, category, sampleId, options).formData;
  // A type with its own starter content opens on it (lib/starterContent.ts).
  if (hasCategoryStarter(templateName, category, options)) {
    return getShowroomTemplateSample(templateName, category, "starter", options).formData;
  }
  if (!templateName) {
    return Object.fromEntries(SECTION_TYPES.flatMap(section => section.fields.map(field => [
      field.key,
      field.type === "repeater" ? [] : field.type === "color" ? "#b8860b" : "",
    ])));
  }
  return getSmartDefaults(templateName, category);
}

function getDefaultSections(templateName: string, category: string, sampleId = "", options: SampleOptions = {}): string[] {
  if (sampleId) return getShowroomTemplateSample(templateName, category, sampleId, options).activeSections;
  if (hasCategoryStarter(templateName, category, options)) {
    return getShowroomTemplateSample(templateName, category, "starter", options).activeSections;
  }
  if (!templateName) return SCRATCH_SECTIONS[category] || ["hero", "services", "contact", "social"];
  return CATEGORY_DEFAULT_SECTIONS[category] || ["hero", "services", "contact", "social"];
}

export interface ShowroomCreateProps {
  /** Wizard overrides — take precedence over URL search params */
  templateParamOverride?: string;
  categoryParamOverride?: string;
  sampleParamOverride?: string;
  /** Back navigation handler (wizard step 2). Falls back to /showroom/templates. */
  onBack?: () => void;
}

function ShowroomCreate({
  templateParamOverride,
  categoryParamOverride,
  sampleParamOverride,
  onBack,
}: ShowroomCreateProps = {}) {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateParam = templateParamOverride ?? (searchParams.get("template") || "");
  const categoryParam = categoryParamOverride ?? (searchParams.get("category") || "");
  const sampleParam = sampleParamOverride ?? (searchParams.get("sample") || "");
  const editId = searchParams.get("edit") || "";
  const addSectionsParam = searchParams.get("add") || "";
  const openSectionParam = searchParams.get("section") || "";
  // The type's own name ("Bakery & Pastry"), not the address form ("bakery pastry"), so its sample text and photos load (ninth review).
  const templateName = canonicalTypeName(templateParam.replace(/-/g, " "), categoryParam);
  // Starter content flags (lib/starterContent.ts). Read through a ref so a late
  // flag answer never resets a site the owner has started editing; it applies
  // to the next template opened in this session.
  const commerceStarterOn = useFeatureFlag("commerce-starter-content", true);
  const healthStarterOn = useFeatureFlag("health-starter-content", true);
  // Item fold-outs Studio hides while their flag is off (BuilderForm); their example text is not checked.
  const itemChoicesOn = useFeatureFlag("item-choices", true);
  const farmUnitsOn = useFeatureFlag("farm-units", true);
  const exportLotsOn = useFeatureFlag("export-lots", true);
  const beautyStarterOn = useFeatureFlag("beauty-starter-content", true);
  const foodStarterOn = useFeatureFlag("food-starter-content", true);
  const hospitalityStarterOn = useFeatureFlag("hospitality-starter-content", true);
  const professionalStarterOn = useFeatureFlag("professional-starter-content", true);
  const educationStarterOn = useFeatureFlag("education-starter-content", true);
  const transportStarterOn = useFeatureFlag("transport-starter-content", true);
  const constructionStarterOn = useFeatureFlag("construction-starter-content", true);
  const agricultureStarterOn = useFeatureFlag("agriculture-starter-content", true);
  // Edit from the Live preview (owner, 17 Dec 2026): section toolbar, list/preview sync, "Hide form".
  const previewEditingOn = useFeatureFlag("studio-preview-editing", true);
  // Type on the page in the Live preview (owner, 18 Dec 2026): Step 2, plain words first.
  const inlineTextOn = useFeatureFlag("studio-inline-text", true);
  // Change or remove photos on the page (owner, 18 Dec 2026): Step 2, part 2.
  const inlinePhotosOn = useFeatureFlag("studio-inline-photos", true);
  // Type item names, descriptions and prices on the page (owner, 18 Dec 2026): Step 2, part 3.
  const inlineItemsOn = useFeatureFlag("studio-inline-items", true);
  // Move, copy and delete list items on the page (Step 3, DECISIONS 2026-12-18).
  const inlineListItemsOn = useFeatureFlag("studio-inline-list-items", true);
  // Step 4 (DECISIONS 2026-12-18): drag sections to a new place by a grip.
  const sectionDragOn = useFeatureFlag("studio-section-drag", true);
  // Drag a list item on the page by its grip (owner, 20 Dec 2026: "Start Step 8").
  const itemDragOn = useFeatureFlag("studio-item-drag", true);
  const inlineSettingsOn = useFeatureFlag("studio-inline-settings", true);
  // Step 10 (owner, 21 Dec 2026: "Start Step 10"): the last words on the page, facts in a line first.
  const pageWordsOn = useFeatureFlag("studio-page-words", true);
  // Step 11 (owner, 21 Dec 2026: "Popover fix first"): Settings open beside the section, not over it.
  const settingsBesideOn = useFeatureFlag("studio-settings-beside", true);
  // Step 13 (owner, 21 Dec 2026: "Start Step 13"): the form starts hidden on computers and tablets.
  const formHiddenByDefault = useFeatureFlag("studio-form-hidden-default", true);
  // Step 13 part 3: Publish opens the field it stopped on, and "% filled" lists what is left.
  const showProblemsOn = useFeatureFlag("studio-show-problems", true);
  // Step 14 (owner, 22 Dec 2026: "Start Step 14"): earlier versions of a published website.
  const historyOn = useFeatureFlag("website-history", true);
  // Step 5 (DECISIONS 2026-12-18): "Add …" for a section's empty words, typed on the page.
  const addMissingWordsOn = useFeatureFlag("studio-add-missing-words", true);
  // Step 5 part 2: phone, WhatsApp, email, social and video links changed on the page.
  const inlineDetailsOn = useFeatureFlag("studio-inline-details", true);
  // Step 6 part 2: a "Words" menu in each section's toolbar, for keyboard and screen-reader users.
  const wordsMenuOn = useFeatureFlag("studio-words-menu", true);
  // Lists filled from a connected data source (editing a live site): the form
  // hides them, so the page offers no item buttons on them either.
  const [lockedLists, setLockedLists] = useState<string[]>([]);
  useEffect(() => {
    if (!editId || !inlineListItemsOn) { setLockedLists([]); return; }
    let live = true;
    apiFetch(`/api/showrooms/${editId}/external-sources`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((sources: Array<{ section_key?: string; is_enabled?: boolean }>) => {
        if (live) setLockedLists(Array.isArray(sources) ? sources.filter((s) => s?.is_enabled && s.section_key).map((s) => String(s.section_key)) : []);
      })
      .catch(() => { /* no sources known: the buttons show; the server keeps the list as saved */ });
    return () => { live = false; };
  }, [editId, inlineListItemsOn]);
  const sampleOptionsRef = useRef<SampleOptions>({ commerceStarter: true, healthStarter: true, beautyStarter: true, foodStarter: true, hospitalityStarter: true, professionalStarter: true, educationStarter: true, transportStarter: true, constructionStarter: true, agricultureStarter: true });
  const starterOptions: SampleOptions = { commerceStarter: commerceStarterOn, healthStarter: healthStarterOn, beautyStarter: beautyStarterOn, foodStarter: foodStarterOn, hospitalityStarter: hospitalityStarterOn, professionalStarter: professionalStarterOn, educationStarter: educationStarterOn, transportStarter: transportStarterOn, constructionStarter: constructionStarterOn, agricultureStarter: agricultureStarterOn };
  sampleOptionsRef.current = starterOptions;

  const { user, refreshHasBusiness } = useAuth();
  // Each site being edited keeps its own device copy. One shared key let
  // changes to a live site land in the new-site draft (owner's return-visit
  // test, 15 Nov 2026), so "Create showroom" could reopen them as a new site.
  const draftKey = `nodbusiness_builder_draft:${user?.id ?? "guest"}:${user?.is_demo ? "demo" : "real"}${editId ? `:edit:${editId}` : ""}`;
  const serverDraftKey = `${draftKey}:server_id`;
  const [loadedDraftKey, setLoadedDraftKey] = useState("");
  const [serverDraftId, setServerDraftId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<string | null>(null);
  // The published site being edited, once fetched. The initialization effect
  // below applies it, so a later reset (e.g. when the signed-in user finishes
  // loading) can never replace the real site with template defaults (F-H5).
  const [takenDownId, setTakenDownId] = useState<string | null>(null);
  const [editSnapshot, setEditSnapshot] = useState<{ sections: string[]; fields: Record<string, unknown>; updatedAt: string | null } | null>(null);
  // Editing a live site: changes kept on this device that are not live yet,
  // or older device changes set aside because the site was updated elsewhere.
  type DeviceCopy = { formData: Record<string, any>; activeSections: string[]; savedAt: number };
  const [unpublished, setUnpublished] = useState<DeviceCopy | null>(null);
  const [setAside, setSetAside] = useState<DeviceCopy | null>(null);
  const [businesses, setBusinesses] = useState<Array<{ id: string; business_name: string; visibility: BusinessVisibility }>>([]);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  // 'loading' until the owner's Business profiles are known; 'failed' leaves the check to the API.
  const [businessesState, setBusinessesState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const [businessDialog, setBusinessDialog] = useState<'create' | 'choose' | null>(null);
  // "Before you publish": topics the owner must confirm (409 acknowledgement_required).
  const [ackPrompt, setAckPrompt] = useState<{ businessId: string; topics: ChecklistTopic[]; phrases: RiskyHit[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [darkBuilder, setDarkBuilder] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("desktop");
  const studioRef = useRef<HTMLDivElement>(null);
  const layout = useStudioLayout(studioRef);
  // Phone: Edit or Preview fills the screen; Sections slides up over the preview.
  const [mobileTab, setMobileTab] = useState<"content"|"preview">("content");
  const [sectionsOpen, setSectionsOpen] = useState(false);
  // Tablet: the left column shows Sections or Edit, the preview stays on the right.
  const [tabletPane, setTabletPane] = useState<"sections"|"content">("content");
  const [fullPreview, setFullPreview] = useState(false);
  // Feed Spotlight config
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  // Dialog focus: into the Spotlight dialog on open, back to what opened it on close.
  const spotlightDialogRef = useRef<HTMLDivElement | null>(null);
  const spotlightOpener = useRef<HTMLElement | null>(null);
  const spotlightFill = useRef<((type: string) => void) | null>(null);
  // "Fill it in" from the Spotlight dialog: show the editor and bring that
  // section's form into view, focused (owner, 16 Nov 2026).
  /** A new item from "Add item" on the page is waiting for the focus: the form and panel skip their first-field focus. */
  const itemFocusPending = useRef(false);
  const openSectionForm = useCallback((type: string) => {
    setSectionsOpen(false);
    setMobileTab("content");
    let tries = 0;
    const reveal = () => {
      const el = document.getElementById(`builder-section-${type}`);
      if (!el) { if (tries++ < 20) window.setTimeout(reveal, 50); return; }
      // The new item takes the focus instead (once).
      if (itemFocusPending.current) { itemFocusPending.current = false; return; }
      el.scrollIntoView({ block: "start", behavior: "smooth" });
      const field = el.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select");
      (field ?? el).focus({ preventScroll: true });
    };
    // After the dialog has closed and handed focus back to its opener.
    window.setTimeout(reveal, 120);
  }, []);
  const closeSpotlight = useCallback(() => {
    setSpotlightOpen(false);
    const opener = spotlightOpener.current;
    if (opener) requestAnimationFrame(() => opener.focus());
  }, []);
  useEffect(() => {
    if (!spotlightOpen) return;
    const dialog = spotlightDialogRef.current;
    dialog?.focus();
    // Esc is handled by FeedSpotlightPanel (it asks before discarding changes).
    // Keep focus inside the dialog while it is open (aria-modal).
    const onFocus = (e: FocusEvent) => { if (dialog && e.target instanceof Node && !dialog.contains(e.target)) dialog.focus(); };
    document.addEventListener('focusin', onFocus);
    return () => { document.removeEventListener('focusin', onFocus); };
  }, [spotlightOpen, closeSpotlight]);
  const [spotlightMode, setSpotlightMode] = useState<'single' | 'carousel' | 'off' | null>(null);
  const [spotlightSectionIds, setSpotlightSectionIds] = useState<string[]>([]);
  const [spotlightCarouselCount, setSpotlightCarouselCount] = useState(1);
  const [spotlightSaving, setSpotlightSaving] = useState(false);
  // Separate "live" state updated immediately on every panel interaction
  // so FeedSpotlightPreview reacts without waiting for the server round-trip.
  const [liveSpotlightMode, setLiveSpotlightMode] = useState<'single' | 'carousel' | 'off' | null>(null);
  const [liveSpotlightIds, setLiveSpotlightIds] = useState<string[]>([]);
  // Every change bumps version; the auto-save marks the version it wrote.
  const [version, setVersion] = useState(0);
  const [savedVersion, setSavedVersion] = useState(0);
  // The version last saved to the owner's account (server draft); -1 = never.
  const [accountSavedVersion, setAccountSavedVersion] = useState(-1);
  // Desktop resizable panels — sections sidebar, editor pane widths (pixels)
  const sectionsDrag = useDragResize({ initial: 288, min: 160, max: 480, storageKey: 'nb_studio_sections_w' });
  const editorDrag   = useDragResize({ initial: 420, min: 200, max: 900, storageKey: 'nb_studio_editor_w' });
  // Tablet resizable left pane
  const tabletDrag   = useDragResize({ initial: 360, min: 200, max: 600, storageKey: 'nb_studio_tablet_w' });

  // ── Phone: draggable bottom-sheets (editor + sections) ────────────────────
  // topPx: distance from viewport top to the sheet's top edge (px).
  // Persisted to localStorage; falls back to 50%/35% of window on first visit.
  const phoneTabBarRef  = useRef<HTMLDivElement>(null);
  const [editorTopPx, setEditorTopPx]   = useState<number | null>(() => readSheetTop(PHONE_EDITOR_TOP_KEY));
  const [sectTopPx,   setSectTopPx]     = useState<number | null>(() => readSheetTop(PHONE_SECTION_TOP_KEY));
  const [phoneDraggingEditor, setPhoneDraggingEditor] = useState(false);
  const [phoneDraggingSectn,  setPhoneDraggingSectn]  = useState(false);
  const phoneStartY   = useRef(0);
  const phoneStartTop = useRef(0);

  // First render: if no persisted value, compute from window height.
  useEffect(() => {
    if (editorTopPx !== null && sectTopPx !== null) return;
    const viewH = window.innerHeight;
    if (editorTopPx === null) setEditorTopPx(Math.round(viewH * 0.5));
    if (sectTopPx   === null) setSectTopPx(Math.round(viewH * 0.35));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [sectionKeys, setActiveSections] = useState<string[]>(
    getDefaultSections(templateName, categoryParam, sampleParam, sampleOptionsRef.current)
  );
  // Section types an older website keeps at their earlier level (server: showrooms.kept_sections).
  const [keptSections, setKeptSections] = useState<string[]>([]);
  const [formData, setFormData] = useState<Record<string, any>>(
    getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current)
  );
  // Page by page (lib/sitePages.ts), so every list and the saved website have the visitors' order.
  // Worked out again only when a section or its page changes, not on every keystroke.
  const pageList = sectionKeys.map((k) => studioPage(k, formData)).join(',');
  const activeSections = useMemo(() => {
    const at = pageList.split(',');
    return inPageOrder(sectionKeys, Object.fromEntries(sectionKeys.map((k, i) => [pageKey(k), at[i]])));
  }, [sectionKeys, pageList]);
  /** The page open in the Live preview; new sections go there. */
  const [chosenPage, setPreviewPage] = useState<SitePage>('home');
  // A page can go (Undo, its last section removed, another version): then Home is open.
  const previewPage: SitePage = studioPages(activeSections, formData).includes(chosenPage) ? chosenPage : 'home';
  const sectionPlanRequirement = getSectionPlanRequirement(activeSections, keptSections, formData);

  // Bumped to load the owner's businesses again after a failure.
  const [businessesReload, setBusinessesReload] = useState(0);
  useEffect(() => {
    if (!user?.id || user.is_demo) return;
    let cancelled = false;
    setBusinessesState('loading');
    entities.Business.filter({ owner_id: user.id }, '-created_at', 100)
      .then((owned) => {
        if (cancelled) return;
        const choices = owned.map((business: any) => ({ id: String(business.id), business_name: String(business.business_name || tx('studio.businessFallback', 'Business')), visibility: asVisibility(business.visibility) }));
        setBusinesses(choices);
        setBusinessesState('loaded');
        if (choices.length === 1) setSelectedBusinessId(choices[0].id);
      })
      .catch(() => {
        if (cancelled) return;
        setBusinessesState('failed');
        toast.error(tx('studio.loadBusinessesFailed', 'Could not load your Business profiles. Check your connection.'), {
          action: { label: tx('orders.tryAgain', 'Try again'), onClick: () => setBusinessesReload((n) => n + 1) },
        });
      });
    return () => { cancelled = true; };
  }, [user?.id, user?.is_demo, businessesReload]);

  // Doctor fix deep-link: append recommended sections once the site has loaded
  useEffect(() => {
    if (!addSectionsParam || loadedDraftKey !== draftKey) return;
    const wanted = addSectionsParam.split(",").map((x) => x.trim()).filter(Boolean);
    if (!wanted.length) return;
    setActiveSections((prev: string[]) => [...prev, ...wanted.filter((w) => !prev.includes(w))]);
  }, [addSectionsParam, loadedDraftKey, draftKey]);
  // BUG[2]: edit mode - load an existing showroom into the builder
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/showrooms/${editId}`, { credentials: "include" });
        // Taken down by moderation: it cannot be edited. Its page says why and how to appeal.
        if (res.status === 410) { if (!cancelled) setTakenDownId(editId); return; }
        if (!res.ok) throw new Error(tx('studio.loadSiteFailed', 'We could not load this site for editing.'));
        const data = await res.json();
        if (cancelled) return;
        if (typeof data.business_id === 'string') setSelectedBusinessId(data.business_id);
        setKeptSections(keptSectionsOf(data));
        setEditingStatus(typeof data.status === 'string' ? data.status : null);
        setEditSnapshot({ updatedAt: typeof data.updated_at === 'string' ? data.updated_at : null, ...readStoredSite(data) });
        // Load spotlight config from existing showroom
        setSpotlightMode(data.spotlight_mode ?? null);
        setSpotlightSectionIds(spotlightSectionIdsFrom(data.spotlight_section_ids));
        setSpotlightCarouselCount(typeof data.spotlight_carousel_count === 'number' ? data.spotlight_carousel_count : 1);
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : tx('studio.loadSiteFailed', 'We could not load this site for editing.'));
      }
    })();
    return () => { cancelled = true; };
  }, [editId]);
  useEffect(() => { if (takenDownId) router.replace(`/showrooms/${takenDownId}`); }, [takenDownId, router]);
  // Undo/redo stacks
  const [undoStack, setUndoStack] = useState<any[]>([]);
  const [redoStack, setRedoStack] = useState<any[]>([]);

  useEffect(() => {
    const defaultData = getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current);
    const defaultSections = getDefaultSections(templateName, categoryParam, sampleParam, sampleOptionsRef.current);
    setLoadedDraftKey("");
    if (editId) {
      // Wait for the published site; never show or save defaults in its place.
      if (!editSnapshot) return;
      const liveData = { ...defaultData, ...editSnapshot.fields };
      const liveSections = editSnapshot.sections.length ? editSnapshot.sections : defaultSections;
      setFormData(liveData);
      setActiveSections(liveSections);
      setUnpublished(null);
      setSetAside(null);
      // Changes made on this device and not published yet come back, unless the
      // site was updated since (another device): then the live version opens and
      // the older changes are offered, never silently applied or lost.
      try {
        const parsed = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
        const fresh = parsed && Date.now() - (Number(parsed.savedAt) || 0) < 3 * 24 * 60 * 60 * 1000;
        const differs = parsed?.formData && JSON.stringify({ f: { ...defaultData, ...parsed.formData }, s: parsed.activeSections }) !== JSON.stringify({ f: liveData, s: liveSections });
        if (fresh && differs) {
          const copy = { formData: { ...defaultData, ...parsed.formData }, activeSections: Array.isArray(parsed.activeSections) ? parsed.activeSections : liveSections, savedAt: Number(parsed.savedAt) || Date.now() };
          if ((parsed.baseUpdatedAt ?? null) === editSnapshot.updatedAt) {
            setFormData(copy.formData);
            setActiveSections(copy.activeSections);
            setUnpublished(copy);
          } else {
            // Kept under its own key until the owner chooses (auto-save will
            // now write the live version to the device copy).
            localStorage.setItem(`${draftKey}:older`, JSON.stringify(copy));
            setSetAside(copy);
          }
        } else if (parsed && !fresh) {
          localStorage.removeItem(draftKey);
        }
        if (!(fresh && differs)) {
          const older = JSON.parse(localStorage.getItem(`${draftKey}:older`) ?? 'null');
          if (older?.formData && Date.now() - (Number(older.savedAt) || 0) < 3 * 24 * 60 * 60 * 1000) setSetAside(older);
          else localStorage.removeItem(`${draftKey}:older`);
        }
      } catch { /* no device copy */ }
      setLoadedDraftKey(draftKey);
      return;
    }
    setFormData(defaultData);
    setActiveSections(defaultSections);
    if (!templateParam && !categoryParam && !sampleParam) {
      try {
        const draft = localStorage.getItem(draftKey);
        if (draft) {
          const parsed = JSON.parse(draft);
          const createdAt = Number(parsed.createdAt) || Date.now();
          if (Date.now() - createdAt >= 3 * 24 * 60 * 60 * 1000) {
            localStorage.removeItem(draftKey);
            const expiredId = localStorage.getItem(`${draftKey}:server_id`);
            localStorage.removeItem(`${draftKey}:server_id`);
            if (expiredId && !user?.is_demo) void apiFetch(`/api/showrooms/${expiredId}`, { method: 'DELETE', credentials: 'include' });
            toast.info(tx('studio.draftExpired', 'This saved draft expired after three days. Start a new website when you are ready.'));
          } else {
            if (!parsed.createdAt) localStorage.setItem(draftKey, JSON.stringify({ ...parsed, createdAt }));
            if (parsed.formData) setFormData({ ...defaultData, ...parsed.formData });
            if (parsed.activeSections) setActiveSections(parsed.activeSections);
            if (typeof parsed.businessId === 'string') setSelectedBusinessId(parsed.businessId);
            setServerDraftId(localStorage.getItem(`${draftKey}:server_id`));
          }
        }
      } catch {}
    }
    setLoadedDraftKey(draftKey);
  }, [draftKey, templateName, templateParam, categoryParam, sampleParam, editId, editSnapshot, user?.is_demo]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const syncPreviewMode = () => {
      if (query.matches) setPreviewMode("mobile");
    };
    syncPreviewMode();
    query.addEventListener("change", syncPreviewMode);
    return () => query.removeEventListener("change", syncPreviewMode);
  }, []);

  // Auto-save draft
  useEffect(() => {
    if (loadedDraftKey !== draftKey) return;
    const timer = setTimeout(() => {
      let createdAt = Date.now();
      let businessId = selectedBusinessId;
      try {
        const previous = JSON.parse(localStorage.getItem(draftKey) ?? '{}');
        createdAt = Number(previous.createdAt) || createdAt;
        businessId ||= typeof previous.businessId === 'string' ? previous.businessId : '';
      } catch { /* start a new local draft */ }
      // Editing a live site: remember which live version these changes start from.
      const edit = editId ? { savedAt: Date.now(), baseUpdatedAt: editSnapshot?.updatedAt ?? null } : {};
      // A stand-in ("Add …" typing box still open) is never stored.
      localStorage.setItem(draftKey, JSON.stringify({ formData: withoutStandIns(formData), activeSections, createdAt, businessId, ...edit }));
      setSavedVersion(version);
    }, 1500);
    return () => clearTimeout(timer);
  }, [draftKey, loadedDraftKey, formData, activeSections, selectedBusinessId, version, editId, editSnapshot?.updatedAt]);

  const lastEdit = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const pushUndo = (fieldKey = "") => {
    const now = Date.now();
    const last = lastEdit.current;
    lastEdit.current = { key: fieldKey, at: now };
    setVersion(v => v + 1);
    if (fieldKey && last.key === fieldKey && now - last.at < 1000) return;
    setUndoStack(prev => [...prev.slice(-29), { formData, activeSections }]);
    setRedoStack([]);
  };

  const undo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack(r => [...r, { formData, activeSections }]);
    setFormData(prev.formData);
    setActiveSections(prev.activeSections);
    setUndoStack(u => u.slice(0, -1));
    lastEdit.current = { key: "", at: 0 };
    setVersion(v => v + 1);
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack(u => [...u, { formData, activeSections }]);
    setFormData(next.formData);
    setActiveSections(next.activeSections);
    setRedoStack(r => r.slice(0, -1));
    lastEdit.current = { key: "", at: 0 };
    setVersion(v => v + 1);
  };

  const updateField = (key: string, value: any) => {
    pushUndo(key);
    setFormData(prev => ({ ...prev, [key]: value }));
    // A section sent to another page: the preview goes with it.
    if (key.endsWith('.page')) scrollPreviewTo(key.slice(0, -5), isSitePage(value) ? value : 'home');
  };

  /**
   * "Add …" on the page (Step 5): the field's name goes in as a stand-in so the
   * page draws it, as one Undo step whose "before" is the empty field. The
   * first keystroke joins that step however long the owner waits, so Undo
   * never brings the stand-in back.
   */
  const standInField = (key: string, value: unknown) => {
    pushUndo(key);
    setFormData(prev => ({ ...prev, [key]: value }));
    lastEdit.current = { key, at: Number.POSITIVE_INFINITY };
  };

  // Typing on the page: Esc puts the words back and Undo back where it stood
  // when the typing box opened, so no empty or cancelled step is left behind.
  const typingMark = useRef<{ top: unknown; redo: any[] } | null>(null);
  const markTypingStart = () => {
    typingMark.current = { top: undoStack[undoStack.length - 1] ?? null, redo: redoStack };
  };
  const revertTypedField = (key: string, value: unknown) => {
    const mark = typingMark.current;
    typingMark.current = null;
    setFormData(prev => ({ ...prev, [key]: value }));
    lastEdit.current = { key: "", at: 0 };
    setVersion(v => v + 1);
    if (!mark) return;
    setUndoStack(u => {
      if (mark.top === null) return [];
      const i = u.lastIndexOf(mark.top);
      return i >= 0 ? u.slice(0, i + 1) : u;
    });
    setRedoStack(mark.redo);
  };

  // Style choices are saved with the top section, so the published site uses them too.
  const fontFamily = siteFontFamilyName(formData);
  const showWhatsapp = formData.whatsappButton !== false;
  const setFontFamily = (font: string) => updateField("siteFont", font);
  const setShowWhatsapp = (on: boolean) => updateField("whatsappButton", on);

  const updateColors = (c1: string, c2: string) => {
    pushUndo();
    setFormData(prev => ({ ...prev, heroBg: c1, heroBg2: c2 }));
  };

  /** The first of a section that is used twice gives its place to its copy (lib/sectionCopies.ts). */
  const takeOffPage = (key: string) => {
    // A connected data source fills the first one; the copy keeps its own list, so it does not take that place.
    if (lockedLists.includes(key)) { setActiveSections(activeSections.filter((k) => k !== key)); return; }
    const left = withoutSection(activeSections, formData, key, getSectionType(key)?.fields.map((f) => f.key) ?? []);
    setActiveSections(left.active);
    if (left.fields !== formData) { setFormData(left.fields); setVersion((v) => v + 1); }
  };

  /** A section added while a page is open belongs to that page. */
  const putOnPage = (key: string, page: SitePage) => setFormData(prev => ({ ...prev, [pageKey(key)]: page === 'home' || !hasPageChoice(baseKey(key)) ? '' : page }));

  /** "Split into pages" and "Back to one page". One Undo step. */
  const setPages = (fields: Record<string, string>) => {
    pushUndo();
    setFormData(prev => ({ ...prev, ...fields }));
    setPreviewPage('home');
  };

  const toggleSection = (key: string) => {
    pushUndo();
    if (activeSections.includes(key)) takeOffPage(key);
    else {
      setActiveSections(prev => (prev.includes(key) ? prev : [...prev, key]));
      putOnPage(key, previewPage);
    }
  };

  const moveSection = (key: string, dir: number) => {
    pushUndo();
    setActiveSections(prev => {
      // Move among the sections the panel shows: an unknown or retired key
      // (e.g. from an old draft) must not swallow the move.
      const i = prev.indexOf(key);
      const other = i === -1 ? null : neighbour(prev, formData, key, dir, (k) => Boolean(getSectionType(k)));
      if (other === null) return prev;
      const ni = prev.indexOf(other);
      const a = [...prev];
      [a[i], a[ni]] = [a[ni], a[i]];
      return a;
    });
  };

  /** A drag in the Sections list: `to` counts the sections the list shows. One Undo step. */
  const reorderSection = (key: string, to: number) => {
    const next = moveSectionTo(activeSections, key, to, (k) => Boolean(getSectionType(k)));
    if (next === activeSections) return;
    pushUndo();
    // Dropped among another page's sections: it goes to that page.
    const page = pageAfterDrop(next, formData, key);
    if (page !== studioPage(key, formData)) putOnPage(key, page);
    setActiveSections(next);
  };

  /** A drag on the Live preview: the section lands before `before` (null: at the end). One Undo step. */
  const reorderSectionBefore = (key: string, before: string | null) => {
    const next = moveSectionBefore(activeSections, key, before);
    if (next === activeSections) return;
    pushUndo();
    setActiveSections(next);
    setSelectedSection(key);
  };

  // ── Editing from the Live preview (flag studio_preview_editing) ──
  // The preview, the Sections list and the form all change the same
  // activeSections and formData, so each way shows the others' changes.
  const { getSection: localSection } = useLocalizedSections();
  /** The section chosen in the list or the preview: outlined in both. */
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  /**
   * "Hide form" (desktop and tablet): only the form hides; the list stays. The
   * owner's own choice, remembered on this device, always wins; without one the
   * flag decides (Step 13: hidden). Read at once, so the form does not flash up.
   */
  const [formChoice, setFormChoice] = useState<boolean | null>(readFormChoice);
  // With the preview view-only (studio_preview_editing off) the form is the only way to edit.
  const formHidden = previewEditingOn && (formChoice ?? formHiddenByDefault);
  /**
   * The one-time hint (Step 13, part 2), only for owners who never chose. "Got it"
   * and "Show form" close it. A first change on the page also counts as seen, but
   * the strip then stays until Studio is next opened, so the page does not jump
   * under someone who is typing on it.
   */
  const [pageHintClosed, setPageHintClosed] = useState(readPageHintSeen);
  const pageHintSaved = useRef(pageHintClosed);
  const formToggleRef = useRef<HTMLButtonElement | null>(null);
  const markPageHintSeen = () => {
    if (pageHintSaved.current) return;
    pageHintSaved.current = true;
    try { localStorage.setItem(PAGE_HINT_SEEN_KEY, "1"); } catch { /* ok */ }
  };
  const closePageHint = () => {
    markPageHintSeen();
    setPageHintClosed(true);
    formToggleRef.current?.focus(); // the pressed button is gone; its neighbour also shows the form
  };
  const toggleFormHidden = () => {
    markPageHintSeen();
    setPageHintClosed(true);
    const next = !formHidden;
    setFormChoice(next);
    try { localStorage.setItem(FORM_HIDDEN_KEY, next ? "1" : "0"); } catch { /* ok */ }
    if (!next) setEditKey(null);
  };
  /** With the form hidden: the one section being edited in the side panel. */
  const [editKey, setEditKey] = useState<string | null>(null);
  const editOpener = useRef<HTMLElement | null>(null);
  const editPanelRef = useRef<HTMLDivElement | null>(null);
  const publishRef = useRef<HTMLButtonElement | null>(null);
  const closeEditPanel = useCallback(() => {
    setEditKey(null);
    const opener = editOpener.current;
    editOpener.current = null;
    if (opener && opener.isConnected) requestAnimationFrame(() => opener.focus());
  }, []);
  useEffect(() => {
    if (!editKey) return;
    // Into the panel's first field, as "Fill it in" does for the form.
    const id = window.setTimeout(() => {
      if (itemFocusPending.current) { itemFocusPending.current = false; return; }
      const panel = editPanelRef.current;
      const field = panel?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select");
      (field ?? panel)?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(id);
  }, [editKey]);
  // A section that leaves the page cannot stay chosen or open.
  useEffect(() => {
    if (selectedSection && !activeSections.includes(selectedSection)) setSelectedSection(null);
    if (editKey && !activeSections.includes(editKey)) setEditKey(null);
  }, [activeSections, selectedSection, editKey]);

  /** Add `newKey` right after `afterKey` (the preview's "Add a section below"). */
  const insertSectionAfter = (afterKey: string, newKey: string) => {
    if (activeSections.includes(newKey) || !getSectionType(newKey)) return;
    pushUndo();
    setActiveSections((prev) => {
      if (prev.includes(newKey)) return prev;
      const i = prev.indexOf(afterKey);
      return i === -1 ? [...prev, newKey] : [...prev.slice(0, i + 1), newKey, ...prev.slice(i + 1)];
    });
    const page = studioPage(afterKey, formData);
    putOnPage(newKey, page);
    setSelectedSection(newKey);
    scrollPreviewTo(newKey, page);
  };
  /** Remove after the owner confirmed in the preview. Words and photos stay in formData, so adding it back restores them. */
  const removeSection = (key: string) => {
    if (!activeSections.includes(key)) return;
    pushUndo();
    takeOffPage(key);
    toast.success(t("studio.previewEdit.removed", { name: localSection(key)?.label ?? key }));
  };
  /** A list moved, copied, added to or deleted from (page or form): its own Undo step. */
  const setListField = (key: string, list: unknown[]) => { pushUndo(); setFormData(prev => ({ ...prev, [key]: list })); };
  /**
   * Open the section where something is filled in (its own panel when the form is
   * hidden), then put the focus in the field `find` gives, after the section's own reveal.
   */
  const itemFocusTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(itemFocusTimer.current), []);
  const openField = (key: string, find: (scope: HTMLElement) => HTMLElement | null | undefined, opener: HTMLElement | null) => {
    setSelectedSection(key);
    if (layout === "phone") openSectionForm(key);
    else if (formHidden) { if (editKey !== key) { editOpener.current = opener; setEditKey(key); } }
    else { if (layout === "tablet") setTabletPane("content"); openSectionForm(key); }
    itemFocusPending.current = true;
    let tries = 0;
    const go = () => {
      const scope = formHidden && layout !== "phone" ? editPanelRef.current : document.getElementById(`builder-section-${key}`);
      const field = scope ? find(scope) : null;
      if (!field) {
        if (tries++ < 20) { itemFocusTimer.current = window.setTimeout(go, 50); return; }
        // Not found: the section itself takes the focus, as Edit does.
        itemFocusPending.current = false;
        (scope?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select") ?? scope)?.focus({ preventScroll: true });
        return;
      }
      itemFocusTimer.current = undefined;
      // Left on for the form's or the panel's own first-field focus to see and skip, then cleared.
      window.setTimeout(() => { itemFocusPending.current = false; }, 1500);
      field.scrollIntoView({ block: "center", behavior: "smooth" });
      field.focus({ preventScroll: true });
    };
    window.clearTimeout(itemFocusTimer.current);
    itemFocusTimer.current = window.setTimeout(go, 60);
  };
  /** "Add item" on the page: the new item's first field. */
  const openItem = (key: string, _listKey: string, index: number, opener: HTMLElement | null) => openField(key, (scope) =>
    scope.querySelector<HTMLElement>(`[data-item-card="${index}"] input:not([type=hidden]), [data-item-card="${index}"] textarea`), opener);
  /** A field Publish stopped on, or one picked from the "% filled" list (Step 13, part 3). */
  const openPlace = (place: TodoPlace, opener: HTMLElement | null) => {
    if (layout !== "phone") scrollPreviewTo(place.section);
    openField(place.section, (scope) => {
      const control = scope.querySelector<HTMLElement>(`#${CSS.escape(todoFieldId(place))}`);
      const box = control ?? (place.index === undefined ? null : scope.querySelector<HTMLElement>(`[data-item-card="${place.index}"]`));
      if (!box) return null;
      // A field in a closed fold-out ("Export lot details") cannot take the focus.
      const fold = box.closest("details");
      if (fold) fold.open = true;
      // A photo's file input is hidden: its visible button takes the focus.
      if (box.matches("input[type=file]")) return box.parentElement?.querySelector<HTMLElement>("button") ?? box;
      return box.matches("input, textarea, select, button") ? box : box.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]), textarea, select, button");
    }, opener);
  };
  // One pending scroll at a time; it stops when Studio closes (it used to keep
  // retrying for up to a second after the page had gone).
  const scrollTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);
  const scrollPreviewTo = (key: string, page: SitePage = studioPage(key, formData)) => {
    setPreviewPage(page);
    let tries = 0;
    const go = () => {
      const el = document.querySelector<HTMLElement>(`[data-preview-section="${CSS.escape(key)}"]`);
      if (!el) { if (tries++ < 20) scrollTimer.current = window.setTimeout(go, 50); return; }
      scrollTimer.current = undefined;
      el.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(go, 30);
  };
  /** Scroll the form to a section without taking focus (a click in the preview). */
  const scrollFormTo = (key: string) => {
    const el = document.getElementById(`builder-section-${key}`);
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const previewEditHandlers = {
    onSelect: (key: string) => {
      setSelectedSection(key);
      if (layout !== "phone" && !formHidden && (layout === "desktop" || tabletPane === "content")) scrollFormTo(key);
    },
    onEdit: (key: string, opener: HTMLElement | null) => {
      setSelectedSection(key);
      if (layout === "phone") { openSectionForm(key); return; }
      if (formHidden) { editOpener.current = opener; setEditKey(key); return; }
      if (layout === "tablet") setTabletPane("content");
      openSectionForm(key);
    },
    onMove: (key: string, dir: -1 | 1) => { setSelectedSection(key); moveSection(key, dir); scrollPreviewTo(key); },
    onRemove: removeSection,
    onAddAfter: insertSectionAfter,
    onFieldChange: (key: string, value: unknown) => { markPageHintSeen(); updateField(key, value); },
    onTypingStart: markTypingStart,
    onFieldRevert: revertTypedField,
    onFieldStandIn: standInField,
    // A contact detail or link saved from its box on the page: its own Undo step.
    onDetailChange: (key: string, value: string) => { markPageHintSeen(); pushUndo(); setFormData(prev => ({ ...prev, [key]: value })); },
    onPhotoChange: (key: string, value: unknown) => { markPageHintSeen(); updateField(key, value); },
    // A switch, date or opening hours changed in a section's Settings on the page (Step 9).
    onSettingChange: (key: string, value: unknown) => { markPageHintSeen(); updateField(key, value); },
    // Each move, copy, add or delete is its own Undo step (typing merges quick keystrokes).
    onListChange: (key: string, list: unknown[]) => { markPageHintSeen(); setListField(key, list); },
    onOpenItem: openItem,
    onReorder: reorderSectionBefore,
  };
  // ?section=services (the quick actions menu): that section opens for editing, once, when the site has loaded.
  const sectionOpened = useRef(false);
  const openLinkedSection = useEffectEvent(() => { sectionOpened.current = true; previewEditHandlers.onEdit(openSectionParam, null); });
  const sectionReady = Boolean(openSectionParam) && Boolean(editId) && loadedDraftKey === draftKey && activeSections.includes(openSectionParam);
  useEffect(() => { if (sectionReady && !sectionOpened.current) openLinkedSection(); }, [sectionReady]);
  // The preview is memoised; keep its callbacks stable and read the latest handlers.
  // The form gets handlers that never change (Step 7, typing speed): with them, a
  // keystroke redraws only the section whose words changed (BuilderForm's SectionFields).
  const formEditRef = useRef({ updateField, setListField });
  useEffect(() => { formEditRef.current = { updateField, setListField }; });
  const onFormChange = useCallback((key: string, value: unknown) => formEditRef.current.updateField(key, value), []);
  const onFormListChange = useCallback((key: string, list: unknown[]) => formEditRef.current.setListField(key, list), []);
  // The chosen section reaches the preview's frames through a store (Step 7, typing
  // speed): choosing another section redraws those two frames, not the whole preview.
  const [selectionStore] = useState(() => createSelectionStore(selectedSection));
  useLayoutEffect(() => { selectionStore.set(selectedSection); }, [selectionStore, selectedSection]);
  const previewEditRef = useRef(previewEditHandlers);
  useEffect(() => { previewEditRef.current = previewEditHandlers; });
  const previewEditing = React.useMemo<PreviewEditing | undefined>(() => previewEditingOn ? {
    selectedKey: null,
    selection: selectionStore,
    activeSections,
    onSelect: (k) => previewEditRef.current.onSelect(k),
    onEdit: (k, o) => previewEditRef.current.onEdit(k, o),
    onMove: (k, d) => previewEditRef.current.onMove(k, d),
    onRemove: (k) => previewEditRef.current.onRemove(k),
    onAddAfter: (a, n) => previewEditRef.current.onAddAfter(a, n),
    onFieldChange: inlineTextOn ? (k, v) => previewEditRef.current.onFieldChange(k, v) : undefined,
    onTypingStart: inlineTextOn ? () => previewEditRef.current.onTypingStart() : undefined,
    onFieldRevert: inlineTextOn ? (k, v) => previewEditRef.current.onFieldRevert(k, v) : undefined,
    onPhotoChange: inlinePhotosOn ? (k, v) => previewEditRef.current.onPhotoChange(k, v) : undefined,
    listText: inlineTextOn && inlineItemsOn,
    addWords: inlineTextOn && addMissingWordsOn,
    wordsMenu: wordsMenuOn,
    onFieldStandIn: inlineTextOn && addMissingWordsOn ? (k, v) => previewEditRef.current.onFieldStandIn(k, v) : undefined,
    onDetailChange: inlineDetailsOn ? (k, v) => previewEditRef.current.onDetailChange(k, v) : undefined,
    onListChange: inlineListItemsOn ? (k, l) => previewEditRef.current.onListChange(k, l) : undefined,
    onOpenItem: inlineListItemsOn ? (k, l, i, o) => previewEditRef.current.onOpenItem(k, l, i, o) : undefined,
    lockedLists,
    // Phones drag in the Sections list only; the preview keeps its arrows (Step 4, choice 2).
    onReorder: sectionDragOn && layout !== "phone" ? (k, b) => previewEditRef.current.onReorder(k, b) : undefined,
    // Dragging list items by their grip (Step 8): mouse and pen at once, a finger after a short press.
    itemDrag: itemDragOn && inlineListItemsOn,
    onSettingChange: inlineSettingsOn ? (k, v) => previewEditRef.current.onSettingChange(k, v) : undefined,
    settingsSheet: layout === "phone",
    settingsBeside: settingsBesideOn && layout !== "phone",
    pageWords: pageWordsOn,
  } : undefined, [previewEditingOn, inlineSettingsOn, settingsBesideOn, pageWordsOn, inlineTextOn, inlinePhotosOn, inlineItemsOn, inlineListItemsOn, sectionDragOn, itemDragOn, addMissingWordsOn, inlineDetailsOn, wordsMenuOn, layout, lockedLists, selectionStore, activeSections]);
  /** Choosing a row in the Sections list shows that section in the preview. */
  const selectFromList = (key: string) => { setSelectedSection(key); scrollPreviewTo(key); };
  const formIsHidden = formHidden && layout !== "phone";
  // Its words are only true while the page's own words can be typed over.
  const showPageHint = formIsHidden && formChoice === null && !pageHintClosed && inlineTextOn;

  // One payload for drafts and publishing (audit 2026-11-14: publish used to
  // build sections a second way, sent a new slug on every edit, and never set
  // the colour or share image). The server makes the address from the title
  // once and keeps it, so shared links and QR codes keep working.
  const buildShowroomPayload = (status: 'draft' | 'published', businessId: string | null = selectedBusinessId) => {
    // A stand-in ("Add …" typing box still open) never reaches the live site.
    const data = withoutStandIns(formData);
    const title = String(data.title ?? '').trim();
    const sections = serializeShowroomSections(activeSections, data);
    const hex = typeof data.heroBg === 'string' && /^#[0-9a-fA-F]{6}$/.test(data.heroBg) ? data.heroBg : undefined;
    // Top photo first, then About, then Gallery (lib/showroomCover.ts).
    const cover = showroomCoverImage(data, activeSections);
    return {
      title,
      description: String(data.subtitle || '').slice(0, 1000),
      category: categoryParam || 'business',
      sections: JSON.stringify(sections),
      ...(businessId ? { business_id: businessId } : {}),
      ...(hex ? { theme_color: hex } : {}),
      // No photo left: clear the share picture, so an old (or sample) one does not stay (ninth review).
      cover_image: cover ?? null,
      // The Feed Spotlight choice travels with the site, so a choice made
      // before the first save is not lost (owner, 14 Nov 2026).
      spotlight_mode: spotlightMode,
      spotlight_section_ids: spotlightSectionIds,
      status,
    };
  };

  const handleSaveDraft = async (): Promise<string | null> => {
    const title = String(formData.title ?? '').trim();
    const createdAt = (() => {
      try { return Number(JSON.parse(localStorage.getItem(draftKey) ?? '{}').createdAt) || Date.now(); }
      catch { return Date.now(); }
    })();
    localStorage.setItem(draftKey, JSON.stringify({ formData, activeSections, createdAt, businessId: selectedBusinessId }));

    // Demo workspaces remain isolated and temporary. Real-account site drafts
    // are stored on the server so expiry applies across browsers and devices.
    if (user && !user.is_demo && title && (!editId || editingStatus === 'draft')) {
      setSaving(true);
      try {
        const targetId = editId || serverDraftId;
        const payload = buildShowroomPayload('draft');
        const saved = targetId
          ? await entities.Showroom.update(targetId, payload)
          : await entities.Showroom.create(payload);
        const id = String(saved.id);
        localStorage.setItem(serverDraftKey, id);
        setServerDraftId(id);
        setAccountSavedVersion(version);
        toast.success(tx('studio.draftSaved', 'Draft saved. It will be kept for three days.'));
        return id;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : tx('studio.draftSaveFailed', 'Could not save this draft to your account.'));
        return null;
      } finally { setSaving(false); }
    }
    toast.success(tx('studio.draftSavedDevice', 'Draft saved on this device. Add a website title to save it to your account.'));
    return null;
  };

  // Open the Feed Spotlight panel. If a server draft or existing showroom
  // already exists, open immediately. Otherwise auto-save the draft first
  // so spotlight config has a showroom to attach to — never block the user.
  const openFeedSpotlight = async () => {
    spotlightOpener.current = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    if (serverDraftId || editId) {
      // Mirror the persisted values so the preview starts correct on open.
      setLiveSpotlightMode(spotlightMode);
      setLiveSpotlightIds(spotlightSectionIds);
      setSpotlightOpen(true);
      return;
    }
    setSpotlightSaving(true);
    const id = await handleSaveDraft();
    setSpotlightSaving(false);
    if (id) {
      setLiveSpotlightMode(spotlightMode);
      setLiveSpotlightIds(spotlightSectionIds);
      setSpotlightOpen(true);
    } else {
      // Demo users or users without a title: open in preview-only mode.
      // The panel works without a showroomId — it just can't persist settings.
      setLiveSpotlightMode(spotlightMode);
      setLiveSpotlightIds(spotlightSectionIds);
      setSpotlightOpen(true);
    }
  };

  const completion = filledShare(activeSections, formData);

  // A live site with edits not published yet: the feed card still shows the
  // live version, so the Spotlight preview says so (owner, 16 Nov 2026).
  const hasUnpublishedEdits = Boolean(editId && editingStatus === 'published' && editSnapshot && spotlightOpen
    && JSON.stringify(serializeShowroomSections(activeSections, formData))
      !== JSON.stringify(serializeShowroomSections(editSnapshot.sections, { ...getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current), ...editSnapshot.fields })));

  // A change not yet written to this device (auto-save waits 1.5 s) would be
  // lost by closing the tab: ask the browser to confirm.
  const unsavedRef = useRef(false);
  unsavedRef.current = version !== savedVersion || saving;
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!unsavedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const onKeyboardShortcut = useEffectEvent((event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "s") { event.preventDefault(); handleSaveDraft(); }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key === "z") { event.preventDefault(); undo(); }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === "z") { event.preventDefault(); redo(); }
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyboardShortcut);
    return () => window.removeEventListener("keydown", onKeyboardShortcut);
  }, []);

  // Applies to the whole business (site, products and announcements) right away.
  const changeVisibility = async (visibility: BusinessVisibility) => {
    if (!selectedBusinessId) return;
    setSavingVisibility(true);
    try {
      await entities.Business.update(selectedBusinessId, { visibility });
      setBusinesses(list => list.map(b => (b.id === selectedBusinessId ? { ...b, visibility } : b)));
      toast.success(visibility === 'private' ? tx('studio.nowPrivate', 'Only signed-in users can now view this business.') : tx('studio.nowPublic', 'Anyone can now view this business.'));
    } catch {
      toast.error(tx('studio.visibilityFailed', 'Could not change who can view this business.'));
    } finally {
      setSavingVisibility(false);
    }
  };

  // Creates the owner's first Business profile from the publish step, then publishes into it.
  const createBusinessAndPublish = async (business: NewBusiness) => {
    if (!user) return;
    setSaving(true);
    try {
      const created = await entities.Business.create({ ...business, owner_id: user.id }) as { id: string; business_name?: string };
      const profiles = await entities.UserProfile.filter({ user_id: user.id }).catch(() => []);
      if (profiles.length > 0) await entities.UserProfile.update(profiles[0].id, { has_business_profile: true }).catch(() => undefined);
      setBusinesses(list => [...list, { id: String(created.id), business_name: created.business_name ?? business.business_name, visibility: business.visibility }]);
      setSelectedBusinessId(String(created.id));
      setBusinessDialog(null);
      void refreshHasBusiness(); // the menu now says My business
      toast.success(tx('studio.businessCreated', 'Business profile created.'));
      // handlePublish sets "saving" again once it starts; a check that stops it early must not leave Studio stuck.
      setSaving(false);
      await handlePublish(String(created.id));
    } catch (error) {
      const body = error as { error?: string; message?: string } | null;
      toast.error(body?.message || body?.error || tx('studio.businessCreateFailed', 'Could not create your Business profile. Try again.'));
      setSaving(false);
    }
  };

  // Items' fold-out fields the form hides while their flag is off: the owner cannot see or clear them.
  const hiddenItemFields = () => groupFieldKeys([...(itemChoicesOn ? [] : ['choices']), ...(farmUnitsOn ? [] : ['sell']), ...(exportLotsOn ? [] : ['lot'])]);
  const currentStops = () => publishStops(activeSections, formData, {
    isExample: (v) => [...collectSampleText(v)].some((text) => allSampleText().has(text)),
    sampleContact: samplePlaceholderKeys(formData),
    hiddenItemFields: hiddenItemFields(),
  });
  /** The message says what is wrong; this takes the owner to the first place it is. */
  const showStop = (kind: StoppingKind) => {
    if (!showProblemsOn) return;
    const place = currentStops().find((x) => x.kind === kind);
    if (place) openPlace(place, publishRef.current);
  };
  const handlePublish = async (businessIdOverride?: string) => {
    if (!user) { toast.error(tx('studio.pleaseLogIn', 'Please log in')); return; }
    if (editId && loadedDraftKey !== draftKey) { toast.error(tx('studio.stillLoading', 'Your site is still loading. Try again in a moment.')); return; }
    const title = String(formData.title ?? "").trim();
    if (!title) { toast.error(tx('studio.nameRequired', 'Add your business name in “Top of your page”')); showStop('name'); return; }
    // A sample's made-up contact details must never go live (audit 2026-11-14).
    const publishedKeys = new Set(activeSections.flatMap((key) => getSectionType(key)?.fields.map((f) => f.key) ?? []));
    const placeholders = findSamplePlaceholders(Object.fromEntries(Object.entries(formData).filter(([k]) => publishedKeys.has(k))));
    if (placeholders.length) {
      toast.error(tx(placeholders.length === 1 ? 'studio.replaceSample_one' : 'studio.replaceSample_other', placeholders.length === 1 ? 'Replace the sample {{fields}} with your own before publishing, or clear it.' : 'Replace the sample {{fields}} with your own before publishing, or clear them.', { fields: placeholders.join(', ') }));
      showStop('contact');
      return;
    }
    // Template photos are examples only (owner decision 10 Dec 2026); the server refuses them too.
    const samplePhotos = findSamplePhotos(serializeShowroomSections(activeSections, formData));
    if (samplePhotos.length) {
      toast.error(samplePhotoMessage(samplePhotos));
      showStop('photo');
      return;
    }
    // Template instructions ("Add who issued it") must be filled in or deleted (300-type build run, 11 Dec 2026).
    const sampleText = findSampleText(serializeShowroomSections(activeSections, formData), allSampleText(), hiddenItemFields());
    if (sampleText.length) {
      toast.error(sampleTextMessage(sampleText));
      showStop('example');
      return;
    }
    // An Opening hours section without days and times is hidden from visitors (300-type build run, 11 Dec 2026).
    if (unsetHoursSection(serializeShowroomSections(activeSections, formData))) {
      toast.error(tx('studio.hoursUnset', 'Set your days and times in Opening hours (“Use these hours” fills in usual hours), or remove the section. Your website hides it while it is empty.'));
      showStop('hours');
      return;
    }
    // Same rules the form shows under each field (lib/builderFieldRules.ts).
    const wrong = activeSections.flatMap((key) => getSectionType(key)?.fields ?? [])
      .filter((f) => f.type === 'text' || f.type === 'textarea')
      .map((f) => ({ label: f.label, problem: checkField(fieldRule(f.key, f.label), formData[f.key]) }))
      .find((x) => x.problem);
    if (wrong) {
      toast.error(`Check “${wrong.label}”: ${wrong.problem}`);
      showStop('wrong');
      return;
    }
    const businessId = businessIdOverride ?? selectedBusinessId;
    // Without the owner's business list we cannot tell which business the site
    // belongs to: load it again rather than guessing.
    if (!user.is_demo && !businessId && businessesState !== 'loaded') {
      if (businessesState === 'failed') setBusinessesReload((n) => n + 1);
      toast.info(tx('studio.businessesLoading', 'Loading your Business profiles… press Publish again in a moment.'));
      return;
    }
    // Every live site belongs to a Business profile: create or choose it here
    // rather than failing and sending the owner out of Studio.
    if (!user.is_demo && !businessId && businessesState === 'loaded') {
      if (businesses.length === 0) { setBusinessDialog('create'); return; }
      if (businesses.length > 1) { setBusinessDialog('choose'); return; }
    }
    setSaving(true);
    // Keep an up-to-date local copy before any billing redirect or API error.
    const createdAt = (() => {
      try { return Number(JSON.parse(localStorage.getItem(draftKey) ?? '{}').createdAt) || Date.now(); }
      catch { return Date.now(); }
    })();
    localStorage.setItem(draftKey, JSON.stringify({ formData, activeSections, createdAt, businessId }));
    try {
      const showroomData = buildShowroomPayload('published', businessId ?? null);
      // Publishing a saved draft updates that draft instead of creating a
      // second website next to it; an expired draft (410) starts a new one.
      const targetId = editId || serverDraftId;
      let showroom;
      if (targetId) {
        try { showroom = await entities.Showroom.update(targetId, showroomData); }
        catch (err) {
          if (!editId && (err as { status?: number } | null)?.status === 410) showroom = await entities.Showroom.create(showroomData);
          else throw err;
        }
      } else {
        showroom = await entities.Showroom.create(showroomData);
      }
      localStorage.removeItem(draftKey);
      localStorage.removeItem(serverDraftKey);
      localStorage.removeItem(`${draftKey}:older`);
      setServerDraftId(null);
      toast.success(tx('studio.published', 'Your showroom is live and visible in the Business feed.'));
      router.push(`/showrooms/${showroom.id}`);
    } catch (error) {
      // The API client rejects with the response body itself (see api/client.ts).
      type PublishError = { error?: string; message?: string; businessId?: string; draftId?: string; requiredTier?: 'premium' | 'pro' | 'enterprise'; reason?: string; cause?: string; topics?: ChecklistTopic[]; photos?: string[] };
      const apiError = error as PublishError & { response?: { data?: PublishError } };
      const details: PublishError | undefined = apiError.response?.data ?? apiError;
      if (details?.error === 'sample_photos') {
        if (!editId && details.draftId) { localStorage.setItem(serverDraftKey, details.draftId); setServerDraftId(details.draftId); }
        toast.error(samplePhotoMessage(details.photos ?? []));
        showStop('photo');
        setSaving(false);
        return;
      }
      if (details?.error === 'acknowledgement_required' && details.businessId) {
        // The server kept the site as a draft: publish into that draft next time.
        if (!editId && details.draftId) { localStorage.setItem(serverDraftKey, details.draftId); setServerDraftId(details.draftId); }
        const texts: string[] = [];
        const collect = (v: unknown) => { if (typeof v === 'string') texts.push(v); else if (Array.isArray(v)) v.forEach(collect); else if (v && typeof v === 'object') Object.values(v).forEach(collect); };
        collect(Object.fromEntries(Object.entries(formData).filter(([k]) => publishedKeys.has(k))));
        setAckPrompt({ businessId: details.businessId, topics: details.topics ?? [], phrases: texts.flatMap(riskyPhrases) });
        setSaving(false);
        return;
      }
      if (details?.error === 'subscription_required' && details.businessId) {
        const query = new URLSearchParams({ businessId: details.businessId });
        if (details.draftId) query.set('draftId', details.draftId);
        if (details.requiredTier) query.set('requiredTier', details.requiredTier);
        if (details.reason) query.set('reason', details.reason);
        if (details.cause) query.set('cause', details.cause);
        router.push(`/business/subscription?${query.toString()}`);
        setSaving(false);
        return;
      }
      if (details?.error === 'business_profile_required') {
        setBusinessDialog('create');
        setSaving(false);
        return;
      }
      if (details?.error === 'business_selection_required' && businesses.length > 1) {
        setBusinessDialog('choose');
        setSaving(false);
        return;
      }
      // The server kept the page as a draft (for example: another website of this business is live).
      if (details?.error === 'website_limit' && !editId && details.draftId) { localStorage.setItem(serverDraftKey, details.draftId); setServerDraftId(details.draftId); }
      const message = details?.message ?? apiError.message ?? tx('studio.pleaseTryAgain', 'Please try again.');
      toast.error(tx('studio.publishFailed', 'Could not publish your showroom. {{message}}', { message }));
    }
    setSaving(false);
  };

  const loadDraft = () => {
    const draft = localStorage.getItem(draftKey);
    if (!draft) { toast.error(tx('studio.noDraft', 'No saved draft on this device yet.')); return; }
    try {
      const p = JSON.parse(draft);
      pushUndo();
      if (p.formData) setFormData(prev => ({ ...prev, ...p.formData }));
      if (p.activeSections) setActiveSections(p.activeSections);
      toast.success(tx('studio.draftLoaded', 'Draft loaded'));
    } catch { toast.error(tx('studio.draftLoadFailed', 'Could not load the saved draft.')); }
  };

  const clearDraft = () => {
    pushUndo();
    localStorage.removeItem(draftKey);
    setFormData(getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current));
    setActiveSections(getDefaultSections(templateName, categoryParam, sampleParam, sampleOptionsRef.current));
    toast.success(tx('studio.draftCleared', 'Draft cleared. Tap Undo to bring it back.'));
  };

  useEffect(() => {
    if (!fullPreview) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullPreview(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullPreview]);

  // Choices for device changes on a live site (see the edit loader above).
  const loadLiveVersion = () => {
    if (!editSnapshot) return;
    pushUndo();
    const defaults = getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current);
    setFormData({ ...defaults, ...editSnapshot.fields });
    setActiveSections(editSnapshot.sections.length ? editSnapshot.sections : getDefaultSections(templateName, categoryParam, sampleParam, sampleOptionsRef.current));
  };
  const discardUnpublished = () => {
    loadLiveVersion();
    setUnpublished(null);
    toast.success(tx('studio.changesDiscarded', 'Your unpublished changes were discarded. Tap Undo to bring them back.'));
  };
  const restoreSetAside = () => {
    if (!setAside) return;
    pushUndo();
    setFormData(setAside.formData);
    setActiveSections(setAside.activeSections);
    setSetAside(null);
    setUnpublished(setAside);
    try { localStorage.removeItem(`${draftKey}:older`); } catch { /* storage off */ }
  };
  const keepLiveVersion = () => {
    setSetAside(null);
    try { localStorage.removeItem(`${draftKey}:older`); } catch { /* storage off */ }
  };
  // Website history (Step 14): a version opens as unsaved changes, one Undo step. Only Update puts it live.
  const [historyOpen, setHistoryOpen] = useState(false);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const restored = useRef(false);
  const readHistoryVersion = (version: Record<string, unknown>) => readVersion(version, getDefaultFormData(templateName, categoryParam, sampleParam, sampleOptionsRef.current));
  const restoreVersion = (copy: SiteCopy) => {
    pushUndo();
    setFormData(copy.formData);
    setActiveSections(copy.activeSections);
    // The same "Not live yet" line, with Discard, as for any change to a live site.
    if (editingStatus === 'published') setUnpublished({ ...copy, savedAt: Date.now() });
    // The section being edited may not be in this version; phones show the page, not the form.
    setEditKey(null);
    setSelectedSection(null);
    setSectionsOpen(false);
    setMobileTab("preview");
    restored.current = true;
    setHistoryOpen(false);
    toast.success(tx('studio.history.restored', 'The earlier version is open in Studio. Your live website has not changed. Undo brings back what you had.'));
  };
  const when = (ms: number) => new Date(ms).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

  // The preview renders every section; giving it a deferred copy keeps typing
  // instant on slower phones (React renders the field first, the preview after).
  const previewData = useDeferredValue(formData);
  // The type's own template instructions, marked "Example text" in the form (lib/sampleText.ts).
  // The form marks exactly what Publish refuses (all templates' example text), also when editing a saved
  // site that has no template in its address. Built once, just after the first paint.
  const [sampleTextMarks, setSampleTextMarks] = useState<ReadonlySet<string> | undefined>(undefined);
  useEffect(() => {
    const timer = window.setTimeout(() => setSampleTextMarks(allSampleText()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const siteName = String(formData.title ?? "").trim() || templateName || t('studio.yourWebsite');
  const saved = version === savedVersion;
  // One status for the owner: the account copy wins over the device copy.
  const saveStatus: { short: string; long: string; icon: 'busy' | 'cloud' | 'device' } = saving
    ? { short: t('studio.saving'), long: t('studio.saving'), icon: 'busy' }
    : version === accountSavedVersion
      ? { short: t('studio.saved'), long: t('studio.savedAccount'), icon: 'cloud' }
      : saved
        ? { short: t('studio.savedHere'), long: t('studio.savedDevice'), icon: 'device' }
        : { short: t('studio.saving'), long: t('studio.saving'), icon: 'busy' };
  const toolBtn = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full disabled:opacity-30 ${darkBuilder ? "text-inverse-foreground/70 hover:bg-muted-foreground" : "text-muted-foreground hover:bg-secondary"}`;

  const businessControls = !user?.is_demo && (businesses.length > 1 || selectedBusinessId) ? (
    <>
      {businesses.length > 1 && (
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t('studio.businessForSite')}</span>
          <select aria-label={t('studio.businessProfileForSite')} value={selectedBusinessId}
            onChange={event => setSelectedBusinessId(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm">
            <option value="">{t('studio.chooseBusiness')}</option>
            {businesses.map(business => <option key={business.id} value={business.id}>{business.business_name}</option>)}
          </select>
        </label>
      )}
      {selectedBusinessId && (
        <label className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium">{t('studio.whoCanSee')}</span>
          <VisibilitySelect
            value={businesses.find(b => b.id === selectedBusinessId)?.visibility ?? 'public'}
            disabled={savingVisibility}
            onChange={changeVisibility}
          />
        </label>
      )}
    </>
  ) : undefined;

  const sectionsPanel = (
    <SectionsPanel
      activeSections={activeSections}
      onToggle={toggleSection}
      onMove={moveSection}
      onReorder={sectionDragOn ? reorderSection : undefined}
      formData={formData}
      openPage={previewPage}
      onOpenPage={setPreviewPage}
      onSetPages={setPages}
      completion={completion}
      leftToDo={showProblemsOn ? {
        read: () => ({ stops: currentStops(), empty: emptyFields(activeSections, formData), formData }),
        onOpen: openPlace,
      } : undefined}
      plan={sectionPlanRequirement}
      dark={darkBuilder}
      selectedKey={previewEditingOn ? selectedSection : null}
      onSelect={previewEditingOn ? selectFromList : undefined}
    />
  );

  // On phone the bottom tab bar already names the active pane, so the panel
  // header rows inside editor/preview are redundant and waste vertical space.
  const isPhone = layout === "phone";

  const editor = (
    <div className={`flex h-full min-h-0 flex-col ${darkBuilder ? "bg-inverse" : "bg-card"}`}>
      {!isPhone && (
        <div data-page-guide="showroom-section-editor" className={`flex shrink-0 items-center gap-1.5 border-b px-3 py-2 ${darkBuilder ? "border-foreground/20" : "border-border/60"}`}>
          <PenLine className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <p className="text-sm font-bold">{t('studio.wordsAndPhotos')}</p>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        <BuilderForm activeSections={activeSections} formData={formData} onChange={onFormChange} sampleText={sampleTextMarks} onListChange={onFormListChange} />
      </div>
    </div>
  );

  const preview = (
    <div className={`flex h-full min-h-0 flex-col ${darkBuilder ? "bg-inverse" : "bg-secondary"}`}>
      {!isPhone && (
        <div data-page-guide="showroom-preview" className={`flex shrink-0 items-center gap-1.5 border-b px-3 py-2 ${darkBuilder ? "border-foreground/20 bg-inverse" : "border-border/60 bg-card"}`}>
          <Eye className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <p className="flex-1 text-sm font-bold">{t('showroomWizard.livePreview')}</p>
          <span className="text-xs text-muted-foreground">{previewMode === "mobile" ? t('studio.device.phone') : previewMode === "tablet" ? t('studio.device.tablet') : t('studio.device.computer')}</span>
          {previewEditingOn && (
            <button ref={formToggleRef} type="button" onClick={toggleFormHidden} aria-pressed={formHidden}
              className="ml-1 inline-flex min-h-8 items-center gap-1 rounded-full border border-border px-2.5 text-xs font-semibold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {formHidden ? <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" /> : <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />}
              {formHidden ? t('studio.previewEdit.showForm') : t('studio.previewEdit.hideForm')}
            </button>
          )}
        </div>
      )}
      {showPageHint && <PageHint onShowForm={() => { toggleFormHidden(); formToggleRef.current?.focus(); }} onClose={closePageHint} />}
      {/* On phone: no padding wrapper — let BuilderPreview fill edge-to-edge */}
      <div className={`min-h-0 flex-1 overflow-auto ${isPhone ? "" : "p-2"}`}>
        <BuilderPreview
          formData={previewData}
          activeSections={activeSections}
          mode={previewMode}
          showWhatsapp={showWhatsapp}
          fontFamily={fontFamily}
          businessId={selectedBusinessId || null}
          compact={isPhone}
          editing={previewEditing}
          page={previewPage}
          onPage={setPreviewPage}
        />
      </div>
    </div>
  );

  // With the form hidden: the one section chosen with Edit in the preview.
  const editPanel = editKey ? (
    <div
      ref={editPanelRef}
      role="region"
      aria-label={t('studio.previewEdit.panelTitle', { name: localSection(editKey)?.label ?? editKey })}
      tabIndex={-1}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); closeEditPanel(); } }}
      data-testid="preview-edit-panel"
      className={`flex h-full min-h-0 flex-col outline-none ${darkBuilder ? "bg-inverse" : "bg-card"}`}
    >
      <div className={`flex shrink-0 items-center gap-1.5 border-b px-3 py-2 ${darkBuilder ? "border-foreground/20" : "border-border/60"}`}>
        <PenLine className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{t('studio.previewEdit.panelTitle', { name: localSection(editKey)?.label ?? editKey })}</p>
        <button type="button" onClick={closeEditPanel} aria-label={t('studio.previewEdit.closePanel')}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        <BuilderForm activeSections={[editKey]} formData={formData} onChange={onFormChange} sampleText={sampleTextMarks} onListChange={onFormListChange} />
      </div>
    </div>
  ) : null;

  const paneTab = (active: boolean) => `flex min-h-11 flex-1 items-center justify-center gap-1.5 text-sm font-semibold
    ${active ? (darkBuilder ? "text-white/80 bg-muted-foreground/60" : "text-primary bg-primary-subtle") : (darkBuilder ? "text-muted-foreground" : "text-muted-foreground hover:text-foreground")}`;

  // ── Phone sheet drag — stable callbacks (useCallback so refs never change) ─
  // Each drag creates a closure over refs only (not over state), so there is
  // no risk of stale listeners or duplicate registrations across re-renders.
  const makeSheetMove = useCallback((
    setTop: React.Dispatch<React.SetStateAction<number | null>>,
    storageKey: string,
  ) => (e: PointerEvent) => {
    const tabH   = phoneTabBarRef.current?.offsetHeight ?? 44;
    const viewH  = window.innerHeight;
    const maxTop = viewH - tabH - 60;
    const next   = Math.max(PHONE_SHEET_MIN_TOP, Math.min(maxTop, phoneStartTop.current + (e.clientY - phoneStartY.current)));
    setTop(next);
    saveSheetTop(storageKey, next);
  }, []);

  const onEditorDragDown = useCallback((e: React.PointerEvent<HTMLDivElement>, currentTop: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    phoneStartY.current   = e.clientY;
    phoneStartTop.current = currentTop;
    setPhoneDraggingEditor(true);
    document.body.style.cursor     = 'row-resize';
    document.body.style.userSelect = 'none';
    (e.target as Element).setPointerCapture(e.pointerId);
    const onMove = makeSheetMove(setEditorTopPx, PHONE_EDITOR_TOP_KEY);
    const onUp   = (ev: PointerEvent) => {
      setPhoneDraggingEditor(false);
      document.body.style.cursor     = '';
      document.body.style.userSelect = '';
      (ev.target as Element)?.releasePointerCapture?.(ev.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup',   onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup',   onUp);
  }, [makeSheetMove]);

  const onSectDragDown = useCallback((e: React.PointerEvent<HTMLDivElement>, currentTop: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    phoneStartY.current   = e.clientY;
    phoneStartTop.current = currentTop;
    setPhoneDraggingSectn(true);
    document.body.style.cursor     = 'row-resize';
    document.body.style.userSelect = 'none';
    (e.target as Element).setPointerCapture(e.pointerId);
    const onMove = makeSheetMove(setSectTopPx, PHONE_SECTION_TOP_KEY);
    const onUp   = (ev: PointerEvent) => {
      setPhoneDraggingSectn(false);
      document.body.style.cursor     = '';
      document.body.style.userSelect = '';
      (ev.target as Element)?.releasePointerCapture?.(ev.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup',   onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup',   onUp);
  }, [makeSheetMove]);
  return (
    <div ref={studioRef} data-studio-editor="" className={`flex flex-col h-full min-h-0 overflow-hidden ${darkBuilder ? "bg-inverse text-inverse-foreground/70" : "bg-primary-subtle/30"}`}>

      {/* ── Top bar: always fits, Publish always visible ── */}
      <div className={`flex h-14 shrink-0 items-center gap-1 border-b px-2 sm:gap-1.5 sm:px-3 ${darkBuilder ? "bg-inverse border-foreground/20" : "bg-card border-border/60"}`}>
        <button type="button" onClick={() => (onBack ? onBack() : router.push("/showroom/templates"))}
          aria-label={onBack ? t("showroomWizard.back") : t('studio.backToTemplates')} className={toolBtn}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div data-page-guide="showroom-create-name" className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{siteName}</p>
          <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground" aria-live="polite" data-testid="studio-save-status">
            {saveStatus.icon === 'busy'
              ? <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              : saveStatus.icon === 'cloud'
                ? <Cloud className="h-3 w-3 text-success" aria-hidden="true" />
                : <Check className="h-3 w-3 text-success" aria-hidden="true" />}
            <span className="sm:hidden">{saveStatus.short}</span>
            <span className="hidden sm:inline">{saveStatus.long}</span>
          </p>
        </div>
        <button type="button" onClick={undo} disabled={!undoStack.length} aria-label={t('studio.undo')} className={toolBtn}>
          <RotateCcw className="h-4 w-4" />
        </button>
        <button type="button" onClick={redo} disabled={!redoStack.length} aria-label={t('studio.redo')} className={`${toolBtn} max-sm:hidden`}>
          <RotateCw className="h-4 w-4" />
        </button>
        <button data-page-guide="showroom-save" type="button" onClick={() => { void handleSaveDraft(); }} disabled={saving} title={t('studio.saveDraftShortcut')}
          className={`flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-medium disabled:opacity-30 max-sm:hidden lg:px-3 ${darkBuilder ? "text-inverse-foreground/70 hover:bg-muted-foreground" : "text-muted-foreground hover:bg-secondary"}`}>
          <Save className="h-4 w-4" aria-hidden="true" /><span className="sr-only lg:not-sr-only">{t('studio.saveDraft')}</span>
        </button>
        <StyleMenu
          colors={[String(formData.heroBg ?? ""), String(formData.heroBg2 ?? "")]}
          onColors={updateColors}
          font={fontFamily} onFont={setFontFamily}
          darkEditor={darkBuilder} onDarkEditor={setDarkBuilder}
          whatsapp={showWhatsapp} onWhatsapp={setShowWhatsapp}
          previewMode={previewMode} onPreviewMode={setPreviewMode}
        />
        <MoreMenu
          businessControls={businessControls}
          triggerRef={moreRef}
          onHistory={historyOn && editId && editSnapshot && loadedDraftKey === draftKey ? () => { restored.current = false; setHistoryOpen(true); } : undefined}
          onLoad={loadDraft}
          onClear={clearDraft}
          onFullPreview={() => setFullPreview(true)}
          onSaveDraft={() => { void handleSaveDraft(); }}
          onFeedSpotlight={() => { void openFeedSpotlight(); }}
        />
        <button data-page-guide="showroom-publish"
          type="button"
          ref={publishRef}
          onClick={() => { if (!saving) void handlePublish(); }}
          disabled={saving}
          aria-busy={saving}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary hover:bg-primary-hover px-3 text-sm font-bold text-white shadow-sm disabled:cursor-wait disabled:opacity-70 sm:px-4"
        >
          {saving
            ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <CheckCircle className="h-4 w-4 max-[379px]:hidden" aria-hidden="true" />}
          {saving ? t('studio.working') : editId && editingStatus === 'published' ? t('studio.update') : t('studio.publish')}
        </button>
      </div>

      {(unpublished || setAside) && (
        <div role="status" data-testid="studio-device-changes"
          className={`flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 text-sm ${darkBuilder ? "border-foreground/20 bg-inverse" : "border-warning/30 bg-warning-subtle text-warning-subtle-foreground"}`}>
          {unpublished ? (
            <>
              <p className="min-w-0 flex-1">
                <Trans i18nKey="studio.notLiveYet" values={{ when: when(unpublished.savedAt) }} components={{ b: <strong /> }} />
              </p>
              <Button size="sm" variant="outline" className="rounded-full" onClick={discardUnpublished}>{t('studio.discardChanges')}</Button>
            </>
          ) : setAside ? (
            <>
              <p className="min-w-0 flex-1">
                <Trans i18nKey="studio.updatedElsewhere" values={{ when: when(setAside.savedAt) }} components={{ b: <strong /> }} />
              </p>
              <Button size="sm" variant="outline" className="rounded-full" onClick={restoreSetAside}>{t('studio.useOlder')}</Button>
              <Button size="sm" variant="ghost" className="rounded-full" onClick={keepLiveVersion}>{t('studio.keepLive')}</Button>
            </>
          ) : null}
        </div>
      )}

      {ackPrompt && (
        <PublishChecklistDialog
          open
          businessId={ackPrompt.businessId}
          topics={ackPrompt.topics}
          phrases={ackPrompt.phrases}
          onOpenChange={(open) => { if (!open) setAckPrompt(null); }}
          onConfirmed={() => { const id = ackPrompt.businessId; setAckPrompt(null); toast.success(t('studio.publishingNow')); void handlePublish(id); }}
        />
      )}
      <PublishBusinessDialog
        open={businessDialog !== null}
        mode={businessDialog ?? 'create'}
        businesses={businesses}
        defaultName={String(formData.title ?? '').trim()}
        defaultCategory={getBusinessCategoryForBuilder(categoryParam)}
        busy={saving}
        onOpenChange={(open) => { if (!open) setBusinessDialog(null); }}
        onCreate={(business) => { void createBusinessAndPublish(business); }}
        onChoose={(id) => { setSelectedBusinessId(id); setBusinessDialog(null); void handlePublish(id); }}
      />

      {historyOpen && editId && (
        <WebsiteHistoryDialog
          showroomId={editId}
          phone={isPhone}
          previewMode={previewMode}
          businessId={selectedBusinessId || null}
          keptSections={keptSections}
          demo={Boolean(user?.is_demo)}
          publishWord={editingStatus === 'published' ? t('studio.update') : t('studio.publish')}
          toCopy={readHistoryVersion}
          onRestore={restoreVersion}
          onClose={() => setHistoryOpen(false)}
          // After Restore the next step is Update; otherwise back to the menu it opened from.
          returnFocus={() => (restored.current ? publishRef : moreRef).current?.focus()}
        />
      )}

      {fullPreview && (
        <div role="dialog" aria-modal="true" aria-label={t('studio.fullPreview')} className="fixed inset-0 z-preview flex flex-col bg-secondary">
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-3">
            <p className="flex-1 truncate text-sm font-bold">{t('studio.previewOf', { name: siteName })}</p>
            <button type="button" autoFocus onClick={() => setFullPreview(false)} aria-label={t('studio.closePreview')}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-2">
            <BuilderPreview formData={formData} activeSections={activeSections} mode={previewMode} showWhatsapp={showWhatsapp} fontFamily={fontFamily} businessId={selectedBusinessId || null} />
          </div>
        </div>
      )}

      {/* ── Body: one layout per screen size ── */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {layout === "desktop" && (
          <>
            {/* ── Sections sidebar (resizable) ── */}
            <aside
              aria-label={t('studio.sections')}
              style={{ width: sectionsDrag.size }}
              className={`flex shrink-0 flex-col border-r ${darkBuilder ? "border-foreground/20" : "border-border/60"}`}
            >
              {sectionsPanel}
            </aside>

            {/* ── Drag handle: sections ↔ editor ── */}
            <div
              role="separator"
              aria-label={t('studio.resizeSections')}
              aria-orientation="vertical"
              onPointerDown={sectionsDrag.onPointerDown}
              onDoubleClick={sectionsDrag.onDoubleClick}
              className={`group relative z-10 flex w-1.5 shrink-0 cursor-col-resize select-none items-center justify-center
                ${sectionsDrag.isDragging ? "bg-primary" : "bg-transparent hover:bg-primary/60"}
                transition-colors duration-150`}
            >
              {/* Visual grip dots */}
              <span aria-hidden="true" className="flex flex-col gap-[3px] opacity-0 group-hover:opacity-60 transition-opacity">
                {[0,1,2,3,4].map((i) => (
                  <span key={i} className="h-1 w-1 rounded-full bg-current" />
                ))}
              </span>
            </div>

            {/* ── Editor pane (resizable); with "Hide form", only the section opened with Edit ── */}
            {(!formIsHidden || editPanel) && (
            <div
              style={{ width: editorDrag.size }}
              className="flex shrink-0 min-h-0 flex-col overflow-hidden"
            >
              {formIsHidden ? editPanel : editor}
            </div>
            )}

            {/* ── Drag handle: editor ↔ preview ── */}
            {(!formIsHidden || editPanel) && (
            <div
              role="separator"
              aria-label={t('studio.resizeEditor')}
              aria-orientation="vertical"
              onPointerDown={editorDrag.onPointerDown}
              onDoubleClick={editorDrag.onDoubleClick}
              className={`group relative z-10 flex w-1.5 shrink-0 cursor-col-resize select-none items-center justify-center
                ${editorDrag.isDragging ? "bg-primary" : "bg-transparent hover:bg-primary/60"}
                transition-colors duration-150`}
            >
              <span aria-hidden="true" className="flex flex-col gap-[3px] opacity-0 group-hover:opacity-60 transition-opacity">
                {[0,1,2,3,4].map((i) => (
                  <span key={i} className="h-1 w-1 rounded-full bg-current" />
                ))}
              </span>
            </div>
            )}

            {/* ── Live preview (fills remaining space) ── */}
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
              {preview}
            </div>
          </>
        )}

        {layout === "tablet" && (
          <>
            {/* ── Left pane: Sections or Edit (resizable) ── */}
            <div
              style={{ width: tabletDrag.size }}
              className={`flex shrink-0 flex-col border-r ${darkBuilder ? "border-foreground/20" : "border-border/60"}`}
            >
              {formIsHidden ? (
                <div className="min-h-0 flex-1 overflow-hidden">{editPanel ?? sectionsPanel}</div>
              ) : (<>
              <div role="tablist" aria-label={t('studio.panels')} className={`flex shrink-0 border-b ${darkBuilder ? "border-foreground/20 bg-inverse" : "border-border/60 bg-card"}`}>
                <button data-page-guide="showroom-builder" type="button" role="tab" aria-selected={tabletPane === "sections"} onClick={() => setTabletPane("sections")} className={paneTab(tabletPane === "sections")}>
                  <Layers className="h-4 w-4" aria-hidden="true" />Sections · {activeSections.length}
                </button>
                <button data-page-guide="showroom-section-editor" type="button" role="tab" aria-selected={tabletPane === "content"} onClick={() => setTabletPane("content")} className={paneTab(tabletPane === "content")}>
                  <PenLine className="h-4 w-4" aria-hidden="true" />Edit
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">{tabletPane === "sections" ? sectionsPanel : editor}</div>
              </>)}
            </div>

            {/* ── Drag handle: left pane ↔ preview ── */}
            <div
              role="separator"
              aria-label={t('studio.resizePanel')}
              aria-orientation="vertical"
              onPointerDown={tabletDrag.onPointerDown}
              onDoubleClick={tabletDrag.onDoubleClick}
              className={`group relative z-10 flex w-1.5 shrink-0 cursor-col-resize select-none items-center justify-center
                ${tabletDrag.isDragging ? "bg-primary" : "bg-transparent hover:bg-primary/60"}
                transition-colors duration-150`}
            >
              <span aria-hidden="true" className="flex flex-col gap-[3px] opacity-0 group-hover:opacity-60 transition-opacity">
                {[0,1,2,3,4].map((i) => (
                  <span key={i} className="h-1 w-1 rounded-full bg-current" />
                ))}
              </span>
            </div>

            {/* ── Preview (fills remaining space) ── */}
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{preview}</div>
          </>
        )}

        {layout === "phone" && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Preview fills the body area */}
            <div className="relative min-h-0 flex-1 overflow-hidden">
              {preview}
            </div>

            {/* ── Bottom tab bar ── */}
            <div
              ref={phoneTabBarRef}
              role="tablist"
              aria-label={t('studio.panels')}
              className={`relative z-40 flex shrink-0 border-t safe-bottom
                ${darkBuilder ? "bg-inverse border-foreground/20" : "bg-card border-border/60"}`}
            >
              <button data-page-guide="showroom-builder" type="button" role="tab" aria-selected={sectionsOpen} onClick={() => setSectionsOpen(v => !v)} className={paneTab(sectionsOpen)}>
                <Layers className="h-4 w-4" aria-hidden="true" />Sections
                <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold leading-4 text-white">{activeSections.length}</span>
              </button>
              <button data-page-guide="showroom-section-editor" type="button" role="tab" aria-selected={!sectionsOpen && mobileTab === "content"} onClick={() => { setSectionsOpen(false); setMobileTab("content"); }} className={paneTab(!sectionsOpen && mobileTab === "content")}>
                <PenLine className="h-4 w-4" aria-hidden="true" />Edit
              </button>
              <button data-page-guide="showroom-preview" type="button" role="tab" aria-selected={!sectionsOpen && mobileTab === "preview"} onClick={() => { setSectionsOpen(false); setMobileTab("preview"); }} className={paneTab(!sectionsOpen && mobileTab === "preview")}>
                <Eye className="h-4 w-4" aria-hidden="true" />Preview
              </button>
            </div>

            {/* ── Editor sheet — fixed, draggable up to app header ── */}
            {mobileTab === "content" && !sectionsOpen && editorTopPx !== null && (() => {
              const tabH  = phoneTabBarRef.current?.offsetHeight ?? 44;
              const topPx = editorTopPx;
              const isMax = topPx <= PHONE_SHEET_MIN_TOP + 4;
              return (
                <div
                  className={`fixed inset-x-0 z-30 flex flex-col shadow-2xl border-t
                    ${isMax ? '' : 'rounded-t-2xl'}
                    ${darkBuilder ? "bg-inverse border-foreground/20" : "bg-card border-border/60"}`}
                  style={{ top: topPx, bottom: tabH }}
                >
                  {/* Drag handle */}
                  <div
                    role="separator"
                    aria-label={t('studio.dragResize')}
                    aria-orientation="horizontal"
                    onPointerDown={(e) => onEditorDragDown(e, topPx)}
                    onDoubleClick={() => {
                      const v = Math.round(window.innerHeight * 0.5);
                      setEditorTopPx(v);
                      saveSheetTop(PHONE_EDITOR_TOP_KEY, v);
                    }}
                    className={`flex h-10 w-full shrink-0 cursor-row-resize select-none flex-col items-center justify-center gap-1
                      ${isMax ? '' : 'rounded-t-2xl'}
                      ${phoneDraggingEditor ? "bg-primary/20" : "hover:bg-secondary/60 active:bg-primary/20"}
                      transition-colors touch-none`}
                  >
                    <span aria-hidden="true" className={`block h-1.5 w-12 rounded-full transition-colors ${phoneDraggingEditor ? "bg-primary" : "bg-muted-foreground/40"}`} />
                    <span aria-hidden="true" className="flex gap-1">
                      {[0,1,2].map(i => <span key={i} className={`h-1 w-1 rounded-full ${phoneDraggingEditor ? "bg-primary" : "bg-muted-foreground/25"}`} />)}
                    </span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{editor}</div>
                </div>
              );
            })()}

            {/* ── Sections sheet — fixed, draggable up to app header ── */}
            {sectionsOpen && sectTopPx !== null && (() => {
              const tabH  = phoneTabBarRef.current?.offsetHeight ?? 44;
              const topPx = sectTopPx;
              const isMax = topPx <= PHONE_SHEET_MIN_TOP + 4;
              return (
                <SeeThroughPanel
                  open={sectionsOpen}
                  title={t('studio.sections')}
                  onClose={() => setSectionsOpen(false)}
                  topPx={topPx}
                  tabBarH={tabH}
                  isMax={isMax}
                  isDragging={phoneDraggingSectn}
                  onDragHandleDown={(e) => onSectDragDown(e, topPx)}
                  onDragHandleDoubleTap={() => {
                    const v = Math.round(window.innerHeight * 0.35);
                    setSectTopPx(v);
                    saveSheetTop(PHONE_SECTION_TOP_KEY, v);
                  }}
                >
                  {sectionsPanel}
                </SeeThroughPanel>
              );
            })()}
          </div>
        )}
      </div>

      {/* ── Feed Spotlight overlay ──────────────────────────────────────────
           A dialog over Studio (audit 2026-11-14: the preview used to sit
           under the settings and was hard to see). From 768 px: settings on
           the left, live preview on the right, always in view. On phones:
           the preview is pinned at the top and the settings scroll below.
           Works in demo mode (showroomId='') — settings are preview-only. ── */}
      {spotlightOpen && (
        <div
          ref={spotlightDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="feed-spotlight-title"
          tabIndex={-1}
          className="absolute inset-0 z-60 flex flex-col overflow-hidden bg-card outline-none md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:grid-rows-[minmax(0,1fr)]"
        >
          {/* Live preview: first on phones (pinned), right column from 768 px */}
          <div className="order-first max-h-[46%] shrink-0 overflow-y-auto border-b border-border bg-muted/30 md:order-last md:max-h-none md:border-b-0 md:border-l" data-testid="spotlight-preview-pane">
            <FeedSpotlightPreview
              sections={serializeShowroomSections(activeSections, formData) as Array<Record<string, any>>}
              spotlightMode={liveSpotlightMode}
              spotlightSectionIds={liveSpotlightIds}
              themeColor={String(formData.heroBg ?? '#2563EB')}
              themeColor2={String(formData.heroBg2 ?? formData.heroBg ?? '#2563EB')}
              businessName={String(formData.title ?? 'Your Business')}
              description={String(formData.subtitle ?? '')}
              ownerId={String(user?.id ?? '')}
              businessId={selectedBusinessId ?? null}
              unpublishedChanges={hasUnpublishedEdits}
              onFillSection={(type) => spotlightFill.current?.(type)}
            />
          </div>
          {/* Settings: the panel keeps its title and Save bar in view; only its body scrolls */}
          <div className="flex min-h-0 flex-1 flex-col md:h-full">
            <FeedSpotlightPanel
              businessId={selectedBusinessId || null}
              showroomId={serverDraftId || editId}
              activeSections={activeSections}
              sections={serializeShowroomSections(activeSections, formData) as Array<Record<string, unknown>>}
              initialMode={spotlightMode}
              initialSectionIds={spotlightSectionIds}
              initialCarouselCount={spotlightCarouselCount}
              themeColor={String(formData.heroBg ?? '#2563EB')}
              onClose={closeSpotlight}
              // As Edit on the page does: the section's own panel when the form is hidden (Step 13),
              // and the Edit pane on a tablet that shows Sections. The form may not be on screen.
              onFillSection={(key) => { setSpotlightOpen(false); previewEditHandlers.onEdit(key, null); }}
              fillRef={spotlightFill}
              onSaved={(mode, ids, count) => {
                setSpotlightMode(mode);
                setSpotlightSectionIds(ids);
                setSpotlightCarouselCount(count);
                // Keep live state in sync with the persisted state.
                setLiveSpotlightMode(mode);
                setLiveSpotlightIds(ids);
              }}
              onPreviewChange={(mode, ids) => {
                setLiveSpotlightMode(mode);
                setLiveSpotlightIds(ids);
              }}
            />
          </div>
        </div>
      )}
      {/* Draft auto-save spinner (shown while saving before opening panel) */}
      {spotlightSaving && (
        <div className="absolute inset-0 z-60 flex items-center justify-center bg-card/90 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
            <p className="text-sm font-medium text-muted-foreground">{t('studio.savingDraft')}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShowroomCreatePage(props: ShowroomCreateProps) {
  return <ErrorBoundary><ShowroomCreate {...props} /></ErrorBoundary>;
}
