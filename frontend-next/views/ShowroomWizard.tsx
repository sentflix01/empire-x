'use client';
/**
 * ShowroomWizard — unified "Showroom Studio" flow.
 *
 * Merges the old Category & Template picker (/showroom/templates) and the
 * Sample Preview page (/showroom/samples) into ONE three-step wizard:
 *   1. Category  — pick a business category (BUILDER_CATEGORY_META)
 *   2. Template  — pick one of 300 templates (or start from scratch),
 *                  with inline live Starter/Premium sample previews
 *   3. Customize — the existing showroom builder (ShowroomCreate)
 *
 * Business domain → the business identity colour (violet, F-046).
 * Deep-link contract preserved: ?category=, ?template=&category=&sample=
 */
import { token } from '@/lib/colorTokens';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Search, X, Check, Plus, Store, Heart, UtensilsCrossed, HardHat, Truck, GraduationCap, Briefcase, Sprout, Hotel, Sparkles, Monitor, Smartphone, PenLine } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { BUILDER_CATEGORY_META, BUILDER_TEMPLATES } from "@/lib/builderSections";
import { canonicalTypeName, getShowroomTemplateSamples, type SampleOptions } from "@/lib/showroomTemplateSamples";
import BuilderPreview from "@/components/showroom/BuilderPreview";
import ShowroomCreate from "@/views/ShowroomCreate";
import ErrorBoundary from '@/components/ErrorBoundary';
import SubcategoryChips, { ALL_SUBCATEGORIES } from '@/components/business/SubcategoryChips';
import { getMainCategory } from '@/lib/businessTaxonomy';
import { useFeatureFlag } from '@/lib/useFeatureFlag';


// Lucide icon mapping for categories (same names as BUILDER_CATEGORY_META.icon)
const ICON_MAP: Record<string, React.ComponentType<any>> = {
  Store, Heart, UtensilsCrossed, HardHat, Truck,
  GraduationCap, Briefcase, Sprout, Hotel, Sparkles,
};

const CATEGORIES = BUILDER_CATEGORY_META.map(meta => ({
  ...meta,
  Icon: ICON_MAP[meta.icon] ?? Store,
  templates: BUILDER_TEMPLATES[meta.cat] || [],
}));

const TOTAL_TEMPLATES = CATEGORIES.reduce((s, c) => s + c.templates.length, 0);

const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

interface WizardTemplate {
  id: string;
  name: string;
  category: string;
}

/* ── Mini preview inside template cards ───────────────────────────────────── */
// Shows the template's own sample headline and first items, so each card
// looks different (QA audit D-24: every card was the same wireframe).
function TemplateMiniPane({ premium, title, items }: { premium: boolean; title: string; items: string[] }) {
  return (
    <div
      className={`relative h-16 overflow-hidden rounded-lg border p-1.5 ${
        premium
          ? "border-brand-secondary/30 bg-primary"
          : "border-primary/30 bg-primary"
      }`}
    >
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 18% 34%, white 1px, transparent 1px)", backgroundSize: "12px 12px" }} />
      <div className="relative flex items-center justify-between gap-1">
        <span className="shrink-0 rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide" style={{ color: token.brandSecondary }}>
          {premium ? "Premium" : "Starter"}
        </span>
        {premium && <BrandLogo variant="onBlue" className="h-3 w-3 shrink-0" />}
      </div>
      <div className="relative mt-1 space-y-1" aria-hidden="true">
        <p className="truncate text-[9px] font-semibold leading-tight text-white">{title}</p>
        <div className="grid grid-cols-3 gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`flex h-5 items-center rounded px-1 ${i === 0 ? "bg-white/80" : i === 1 ? "bg-white/60" : "bg-white/45"}`}>
              <span className="truncate text-[7px] font-medium leading-none text-primary">{items[i] ?? ""}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Headline and first item names of a template's Starter and Premium samples. */
function useTemplatePreview(template: WizardTemplate, sampleOptions: SampleOptions) {
  return useMemo(() => {
    const samples = getShowroomTemplateSamples(canonicalTypeName(template.id, template.category), template.category, sampleOptions);
    const pick = (id: string) => {
      const data = samples.find((sample) => sample.id === id)?.formData ?? {};
      const items = (Array.isArray(data.items) ? data.items : Array.isArray(data.services) ? data.services : [])
        .map((item: { name?: unknown }) => String(item?.name ?? "")).filter(Boolean);
      return { title: String(data.title || template.name), items };
    };
    return { starter: pick("starter"), premium: pick("premium") };
  }, [template.id, template.category, template.name, sampleOptions]);
}

function WizardTemplateCard({ template, selected, onSelect, sampleOptions }: {
  template: WizardTemplate; selected: boolean; onSelect: () => void; sampleOptions: SampleOptions;
}) {
  const { t } = useTranslation();
  const preview = useTemplatePreview(template, sampleOptions);
  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`relative cursor-pointer overflow-hidden rounded-xl border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-card ${
        selected
          ? "border-primary shadow-md ring-2 ring-primary/70"
          : "border-border/50 hover:border-primary/40"
      }`}
    >
      <div className="grid gap-1.5 p-1.5">
        <TemplateMiniPane premium={false} title={preview.starter.title} items={preview.starter.items} />
        <TemplateMiniPane premium title={preview.premium.title} items={preview.premium.items} />
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary shadow"
          >
            <Check className="h-3 w-3 text-white" />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-2">
        <p className="truncate text-xs font-semibold leading-tight">{template.name}</p>
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
          {t("showroomWizard.samplesReady", { count: 2 })}
        </p>
      </div>
    </div>
  );
}

/* ── Stepper header ──────────────────────────────────────────────────────── */
function WizardStepper({ step, canGoTo, onGoTo, labels }: {
  step: number;
  canGoTo: (n: number) => boolean;
  onGoTo: (n: number) => void;
  labels: string[];
}) {
  return (
    <nav aria-label="Steps" className="flex items-center">
      {[1, 2, 3].map((n, i) => {
        const state = n < step ? "done" : n === step ? "active" : "todo";
        const clickable = canGoTo(n) && n !== step;
        return (
          <React.Fragment key={n}>
            {i > 0 && (
              <div className={`mx-1.5 h-0.5 flex-1 rounded-full transition-colors sm:mx-2 ${n <= step ? "bg-primary" : "bg-border"}`} />
            )}
            <button
              type="button"
              onClick={() => clickable && onGoTo(n)}
              disabled={!clickable}
              aria-current={state === "active" ? "step" : undefined}
              className={`tap-target flex shrink-0 items-center gap-1.5 ${clickable ? "cursor-pointer" : "cursor-default"}`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${
                  state === "done"
                    ? "bg-primary text-white"
                    : state === "active"
                      ? "bg-primary text-white shadow-md shadow-primary/20 ring-4 ring-primary/20"
                      : "border border-border bg-card text-muted-foreground"
                }`}
              >
                {state === "done" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : n}
              </span>
              <span
                className={`sr-only text-xs font-semibold sm:not-sr-only ${
                  state === "active" ? "text-primary" : state === "done" ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {labels[i]}
                {state === "done" && <span className="sr-only"> (done)</span>}
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/* ── Main wizard ─────────────────────────────────────────────────────────── */
function ShowroomWizard() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramCategory = searchParams.get("category") || "";
  const paramTemplate = searchParams.get("template") || "";
  const paramSample = searchParams.get("sample") || "";
  const editId = searchParams.get("edit") || "";
  const paramStep = Number(searchParams.get("step") || "0");

  const matchCategory = (raw: string) => {
    if (!raw) return "";
    const decoded = raw.replace(/-/g, " ").toLowerCase();
    return CATEGORIES.find(c => c.cat.toLowerCase() === decoded)?.cat || "";
  };

  const initCategory = matchCategory(paramCategory);
  const initStep =
    editId ? 3
      : paramSample && paramTemplate ? 3
      : paramStep === 3 ? 3
        : paramStep === 2 ? (initCategory ? 2 : 1)
          : paramTemplate && initCategory ? 2
            : 1;

  const [step, setStep] = useState(initStep);
  const [category, setCategory] = useState(initCategory);
  const [templateId, setTemplateId] = useState(paramTemplate);
  const [sampleSel, setSampleSel] = useState(paramSample);
  const [search, setSearch] = useState("");
  // Subcategory chip on step 2 (lib/businessTaxonomy.ts); "" shows all 30.
  const [group, setGroup] = useState(ALL_SUBCATEGORIES);
  // The groups belong to the business type picker; its flag switches both off.
  const typeGroupsOn = useFeatureFlag('business-type-picker', true);
  // Per-type starter content flags (lib/starterContent.ts).
  const commerceStarterOn = useFeatureFlag('commerce-starter-content', true);
  const healthStarterOn = useFeatureFlag('health-starter-content', true);
  const beautyStarterOn = useFeatureFlag('beauty-starter-content', true);
  const foodStarterOn = useFeatureFlag('food-starter-content', true);
  const hospitalityStarterOn = useFeatureFlag('hospitality-starter-content', true);
  const professionalStarterOn = useFeatureFlag('professional-starter-content', true);
  const educationStarterOn = useFeatureFlag('education-starter-content', true);
  const transportStarterOn = useFeatureFlag('transport-starter-content', true);
  const constructionStarterOn = useFeatureFlag('construction-starter-content', true);
  const agricultureStarterOn = useFeatureFlag('agriculture-starter-content', true);
  const sampleOptions = useMemo<SampleOptions>(() => ({ commerceStarter: commerceStarterOn, healthStarter: healthStarterOn, beautyStarter: beautyStarterOn, foodStarter: foodStarterOn, hospitalityStarter: hospitalityStarterOn, professionalStarter: professionalStarterOn, educationStarter: educationStarterOn, transportStarter: transportStarterOn, constructionStarter: constructionStarterOn, agricultureStarter: agricultureStarterOn }), [commerceStarterOn, healthStarterOn, beautyStarterOn, foodStarterOn, hospitalityStarterOn, professionalStarterOn, educationStarterOn, transportStarterOn, constructionStarterOn, agricultureStarterOn]);
  const [previewMode, setPreviewMode] = useState<"mobile" | "tablet">("tablet");

  const scrollRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const sync = () => setPreviewMode(query.matches ? "tablet" : "mobile");
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  /* Reconcile state when the URL changes externally (browser back/forward) */
  useEffect(() => {
    const urlCat = paramCategory
      ? CATEGORIES.find(c => c.cat.toLowerCase() === paramCategory.replace(/-/g, " ").toLowerCase())?.cat || ""
      : "";
    const urlStep =
      editId ? 3
        : paramSample && paramTemplate ? 3
        : paramStep === 3 ? 3
          : paramStep === 2 ? (urlCat ? 2 : 1)
            : paramTemplate && urlCat ? 2
              : 1;
    if (urlStep !== step || urlCat !== category || paramTemplate !== templateId || paramSample !== sampleSel) {
      setStep(urlStep);
      setCategory(urlCat);
      setTemplateId(paramTemplate);
      setSampleSel(paramSample);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    if (templateId) previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [templateId]);

  /* Keep the URL deep-linkable as the user progresses */
  const syncUrl = (opts: { step: number; category?: string; template?: string; sample?: string }) => {
    const p = new URLSearchParams();
    if (opts.step > 1) p.set("step", String(opts.step));
    if (opts.category) p.set("category", opts.category);
    if (opts.template) p.set("template", opts.template);
    if (opts.sample) p.set("sample", opts.sample);
    const qs = p.toString();
    router.replace(qs ? `/showroom/create?${qs}` : "/showroom/create", { scroll: false });
  };

  const pickCategory = (cat: string) => {
    setCategory(cat);
    setGroup(ALL_SUBCATEGORIES);
    setTemplateId("");
    setSampleSel("");
    setStep(2);
    syncUrl({ step: 2, category: cat });
  };

  const changeCategory = () => {
    setStep(1);
    syncUrl({ step: 1, category });
  };

  const pickTemplate = (id: string) => {
    const next = templateId === id ? "" : id;
    setTemplateId(next);
    setSampleSel("");
    syncUrl({ step: 2, category, template: next || undefined });
  };

  const startFromScratch = () => {
    setTemplateId("");
    setSampleSel("");
    setStep(3);
    syncUrl({ step: 3, category });
  };

  const customizeSample = (sampleId: string) => {
    setSampleSel(sampleId);
    setStep(3);
    syncUrl({ step: 3, category, template: templateId, sample: sampleId });
  };

  const goToStep = (n: number) => {
    if (n === 1) { changeCategory(); return; }
    if (n === 2 && category) {
      setStep(2);
      syncUrl({ step: 2, category, template: templateId || undefined });
    }
  };

  const canGoTo = (n: number) => n < step || (n === 2 && !!category && step === 3);

  const activeCat = CATEGORIES.find(c => c.cat === category);
  const groups = typeGroupsOn ? getMainCategory(category)?.subcategories ?? [] : [];
  // A group from another category (the URL changed the category) falls back to "All".
  const activeGroup = groups.find(g => g.key === group);
  const groupTypes = activeGroup?.types;

  const templates: WizardTemplate[] = useMemo(() => {
    if (!activeCat) return [];
    const q = search.trim().toLowerCase();
    return activeCat.templates
      .map(name => ({ id: slugify(name), name, category: activeCat.cat }))
      .filter(tpl => !groupTypes || groupTypes.includes(tpl.name))
      .filter(tpl => !q || tpl.name.toLowerCase().includes(q));
  }, [activeCat, search, groupTypes]);

  const samples = useMemo(
    () => (templateId && activeCat ? getShowroomTemplateSamples(canonicalTypeName(templateId, activeCat.cat), activeCat.cat, sampleOptions) : []),
    [templateId, activeCat, sampleOptions]
  );

  const stepLabels = [
    t("showroomWizard.stepCategory"),
    t("showroomWizard.stepTemplate"),
    t("showroomWizard.stepCustomize"),
  ];

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-background">
      {/* ── Stepper header ── */}
      <div className="shrink-0 border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:gap-5">
          <div className="hidden items-center gap-2 md:flex">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary shadow-sm shadow-primary/20">
              <BrandLogo variant="onBlue" className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold leading-tight">{t("showroomWizard.title")}</p>
              <p className="text-[10px] text-muted-foreground">
                {t("showroomWizard.counts", { templates: TOTAL_TEMPLATES, categories: CATEGORIES.length })}
              </p>
            </div>
          </div>
          <div className="hidden h-8 w-px bg-border md:block" />
          <div className="min-w-0 flex-1">
            <WizardStepper step={step} canGoTo={canGoTo} onGoTo={goToStep} labels={stepLabels} />
          </div>
          {/* Mobile step indicator */}
          <span className="text-xs font-bold text-primary md:hidden">{step}/3</span>
        </div>
      </div>

      {/* ── Steps 1 & 2: scrollable content ── */}
      {step < 3 && (
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            {/* ══ STEP 1 — CATEGORY ══ */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="mx-auto max-w-5xl px-4 py-8"
              >
                <div className="mb-6">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                    {t("showroomWizard.stepCategory")} — 1/3
                  </p>
                  <h1 className="font-display text-2xl font-bold tracking-normal">{t("showroomWizard.step1Title")}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">{t("showroomWizard.step1Desc")}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {CATEGORIES.map((cat, i) => {
                    const selected = category === cat.cat;
                    return (
                      <motion.button
                        key={cat.cat}
                        type="button"
                        onClick={() => pickCategory(cat.cat)}
                        aria-pressed={selected}
                        initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04, duration: 0.25 }}
                        className={`group relative flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/10 ${
                          selected
                            ? "border-primary bg-primary-subtle shadow-md shadow-primary/15 ring-2 ring-primary/60"
                            : "border-border/60 bg-white hover:border-border dark:bg-card"
                        }`}
                      >
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${cat.color}1a` }}
                        >
                          <cat.Icon className="h-5 w-5" style={{ color: cat.color }} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold leading-snug">{cat.cat}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {t("showroomWizard.templatesIn", { count: cat.templates.length })}
                          </p>
                        </div>
                        {selected && (
                          <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary shadow">
                            <Check className="h-3 w-3 text-white" />
                          </span>
                        )}
                        <span className={`absolute bottom-3 right-3 transition-opacity ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-60"}`}>
                          <ArrowRight className="h-4 w-4 text-primary" />
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ══ STEP 2 — TEMPLATE ══ */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="mx-auto max-w-5xl px-4 py-8 pb-16"
              >
                {/* Category summary row */}
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={changeCategory}
                    className="flex items-center gap-1.5 rounded-full border border-border/60 bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground dark:bg-card"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {t("showroomWizard.back")}
                  </button>
                  {activeCat && (
                    <div className="flex items-center gap-2 rounded-full border border-primary/30 bg-primary-subtle py-1.5 pl-2 pr-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: `${activeCat.color}1f` }}>
                        <activeCat.Icon className="h-3.5 w-3.5" style={{ color: activeCat.color }} />
                      </span>
                      <span className="text-xs font-bold text-primary-subtle-foreground">{activeCat.cat}</span>
                      <button type="button" onClick={changeCategory} className="text-[11px] font-semibold text-primary underline-offset-2 hover:underline">
                        {t("showroomWizard.changeCategory")}
                      </button>
                    </div>
                  )}
                </div>

                <div className="mb-5">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                    {t("showroomWizard.stepTemplate")} — 2/3
                  </p>
                  <h1 className="font-display text-2xl font-bold tracking-normal">{t("showroomWizard.step2Title")}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">{t("showroomWizard.step2Desc")}</p>
                </div>

                {/* Search */}
                <div className="relative mb-4">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    aria-label={t("showroomWizard.searchPlaceholder")}
                    placeholder={t("showroomWizard.searchPlaceholder")}
                    className="w-full rounded-full border border-transparent bg-secondary py-2.5 pl-10 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {search && (
                    <button type="button" onClick={() => setSearch("")} aria-label={t("showroomWizard.clearSearch")} className="absolute right-3.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-muted-foreground/20">
                      <X className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Same groups as the Business Type picker */}
                {groups.length > 0 && (
                  <div className="mb-4">
                    <SubcategoryChips
                      legend={t("businessType.groupsLabel", { category })}
                      legendHidden
                      subcategories={groups}
                      value={activeGroup ? group : ALL_SUBCATEGORIES}
                      onChange={setGroup}
                      allCount={activeCat?.templates.length ?? 0}
                    />
                  </div>
                )}

                {/* Start from scratch — blank canvas */}
                <button
                  type="button"
                  onClick={startFromScratch}
                  className="mb-4 flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-primary/50 bg-primary-subtle/60 p-4 text-left transition-all hover:border-primary hover:bg-primary-subtle hover:shadow-md hover:shadow-primary/10 dark:border-primary/30"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary shadow-sm shadow-primary/20">
                    <Plus className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-foreground">{t("showroomWizard.startFromScratch")}</p>
                    <p className="text-xs text-muted-foreground">{t("showroomWizard.startFromScratchDesc")}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                </button>

                {/* Template grid */}
                {templates.length === 0 ? (
                  <div className="py-14 text-center text-muted-foreground">
                    <BrandLogo size={40} className="mx-auto mb-3 h-10 w-10 opacity-20" />
                    <p className="text-sm">{t("showroomWizard.noResults", { search })}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                    {templates.map(tpl => (
                      <WizardTemplateCard
                        key={tpl.id}
                        template={tpl}
                        selected={templateId === tpl.id}
                        sampleOptions={sampleOptions}
                        onSelect={() => pickTemplate(tpl.id)}
                      />
                    ))}
                  </div>
                )}

                {/* Inline live sample preview (replaces old /showroom/samples page) */}
                <div ref={previewRef} className="scroll-mt-4">
                  <AnimatePresence>
                    {templateId && samples.length > 0 && (
                      <motion.div
                        key={templateId}
                        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="mt-8"
                      >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                              <PenLine className="h-4 w-4 text-primary" />
                              {t("showroomWizard.livePreview")} — {canonicalTypeName(templateId, activeCat?.cat)}
                            </h2>
                            <p className="mt-0.5 text-xs text-muted-foreground">{t("showroomWizard.previewHint")}</p>
                          </div>
                          <div className="flex gap-1 rounded-full border border-border/60 bg-white p-1 dark:bg-card">
                            {([["tablet", Monitor], ["mobile", Smartphone]] as const).map(([m, Icon]) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPreviewMode(m)}
                                className={`rounded-full p-1.5 transition-colors ${previewMode === m ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary"}`}
                                aria-label={`Preview as ${m}`}
                                aria-pressed={previewMode === m}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-4 xl:grid-cols-2">
                          {samples.map(sample => (
                            <section key={sample.id} className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
                              <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <div className="flex items-center gap-2">
                                    {sample.id === "premium"
                                      ? <BrandLogo className="h-4 w-4 text-primary" />
                                      : <Monitor className="h-4 w-4 text-primary" />}
                                    <h3 className="text-base font-bold">{sample.name}</h3>
                                  </div>
                                  <p className="mt-1 text-xs text-muted-foreground">{sample.desc}</p>
                                  <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                                    {t("showroomWizard.sectionsIncluded", { count: sample.activeSections.length })}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => customizeSample(sample.id)}
                                  className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover px-4 text-xs font-bold text-white shadow-md shadow-primary/20 transition-all sm:h-9 sm:w-auto"
                                >
                                  <PenLine className="h-3.5 w-3.5" />
                                  {sample.id === "premium" ? t("showroomWizard.customizePremium") : t("showroomWizard.customizeStarter")}
                                </button>
                              </div>
                              <div className="h-[420px] bg-secondary p-2 md:h-[520px] md:p-3">
                                <BuilderPreview
                                  formData={sample.formData}
                                  activeSections={sample.activeSections}
                                  mode={previewMode}
                                  showWhatsapp
                                  fontFamily="Inter"
                                />
                              </div>
                            </section>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── STEP 3 — CUSTOMIZE: existing builder, prefilled ── */}
      {step === 3 && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ShowroomCreate
            key={`${templateId}|${category}|${sampleSel}`}
            templateParamOverride={templateId}
            categoryParamOverride={category}
            sampleParamOverride={sampleSel}
          onBack={() => {
            if (editId) {
              router.push(`/showrooms/${editId}`);
              return;
            }
            setStep(2);
            syncUrl({ step: 2, category, template: templateId || undefined });
          }}
          />
        </div>
      )}
    </div>
  );
}

export default function ShowroomWizardPage() {
  return <ErrorBoundary><ShowroomWizard /></ErrorBoundary>;
}
