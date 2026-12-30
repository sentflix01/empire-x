'use client'
import PageField from '@/components/showroom/PageField';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocalizedSections } from "@/lib/useLocalizedSections";
import { addItemLabel, ruleLabel, singular as singularLabel } from "@/lib/sectionText";
import { Plus, X, Database, ArrowUp, ArrowDown, Copy } from "lucide-react";
import { copyItem, moveItem } from "@/lib/inlineListItems";
import ExternalDataSourcePanel from "./ExternalDataSourcePanel";
import FieldMapperPanel, { FieldDef } from "./FieldMapperPanel";
import DataSourceStatusPanel from "./DataSourceStatusPanel";
import type { ExternalDataSource } from "../../types/externalApi";
import { apiFetch } from '@/lib/api/client';
import ProductPicker from "./ProductPicker";
import PhotoField from "./PhotoField";
import BackgroundField from '@/components/showroom/BackgroundField';
import LayoutField from '@/components/showroom/LayoutField';
import { styleKey } from '@/lib/sectionBackground';
import { copyNumber } from '@/lib/sectionCopies';
import FileField from "@/components/showroom/FileField";
import { GOOD_TO_KNOW_KINDS } from "@/lib/goodToKnow";
import HoursField from "./HoursField";
import { Switch } from "@/components/ui/switch";
import type { BuilderField, SectionType } from "@/lib/builderSections";
import { checkField, fieldRule, normaliseUrl } from "@/lib/builderFieldRules";
import { riskyPhrases } from "@/lib/contentRules";
import { licenceLapse } from "@/lib/construction";
import { guideHref } from "@/lib/sellerGuide";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import { itemChoiceLists } from "@/lib/itemChoices";

/** Template example text in this form ("Add who issued it"), passed in by Studio. */
const SampleTextContext = createContext<ReadonlySet<string> | null>(null);
/**
 * Moving or copying a list item in the form (Step 3, flag studio_inline_list_items):
 * Studio saves it as its own Undo step, as on the page. Left out, it goes through onChange.
 */
const ListChangeContext = createContext<((key: string, list: unknown[]) => void) | null>(null);

// 16 px text on phones: iOS Safari zooms the page into any smaller field on focus.
const inputClass = "w-full text-base sm:text-sm px-3 py-2 min-h-11 rounded-xl border border-border/60 bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive";

/**
 * A text or long-text field with the server's rules applied as you type
 * (lib/builderFieldRules.ts): the right phone keyboard, a length limit with a
 * counter where it is tight, and a plain message under a wrong phone, email
 * or link, shown once the owner leaves the field.
 */
function TextInput({ id, fieldKey, label, englishLabel, value, onChange, placeholder, multiline = false, rows = 3 }: {
  id: string; fieldKey: string; label: string; englishLabel?: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; rows?: number;
}) {
  const { t } = useTranslation();
  // Rules spot phone and link fields by their English label.
  const rule = fieldRule(fieldKey, englishLabel ?? label);
  const [touched, setTouched] = useState(false);
  const problem = touched ? checkField(rule, value) : null;
  const msgId = `${id}-problem`;
  const countId = `${id}-count`;
  // Risky wording warns while typing and never blocks (owner decision 29 Nov 2026).
  const risky = rule.kind === "text" ? riskyPhrases(value) : [];
  const riskyId = `${id}-wording`;
  // A template instruction left in place (300-type build run): publishing stops on it.
  const sampleText = useContext(SampleTextContext)?.has(value.trim()) ?? false;
  const sampleId = `${id}-sample`;
  const describedBy = [problem ? msgId : null, risky.length ? riskyId : null, sampleText ? sampleId : null, rule.counter ? countId : null].filter(Boolean).join(" ") || undefined;
  const onBlur = () => {
    setTouched(true);
    if (rule.kind === "url") { const tidy = normaliseUrl(value); if (tidy !== value) onChange(tidy); }
  };
  const common = {
    id, value, placeholder, maxLength: rule.maxLength,
    "aria-invalid": problem ? true : undefined,
    "aria-describedby": describedBy,
    onBlur,
  };
  return (
    <>
      {multiline
        ? <textarea {...common} onChange={e => onChange(e.target.value)} rows={rows} className={`${inputClass} resize-y`} />
        : <input {...common} type={rule.inputType} inputMode={rule.inputMode} autoComplete={rule.autoComplete ?? "off"}
            spellCheck={rule.kind === "text" ? undefined : false}
            onChange={e => onChange(e.target.value)} className={inputClass} />}
      {sampleText && (
        <p id={sampleId} data-testid="sample-text" className="mt-1 text-[11px] text-muted-foreground">
          <span className="mr-1.5 inline-block rounded-full bg-warning-subtle px-2 py-0.5 font-semibold text-warning-subtle-foreground">{t("builder.form.exampleBadge")}</span>
          {t("builder.form.exampleText")}
        </p>
      )}
      {risky.length > 0 && (
        <div id={riskyId} data-testid="wording-warning" className="mt-1 space-y-0.5 text-[11px] text-warning-subtle-foreground">
          {risky.map((h) => (
            <p key={h.phrase + h.topic}>
              {t("builder.form.checkPhrase", { phrase: h.phrase })} {h.reason}{" "}
              <a href={guideHref(h.topic)} target="_blank" rel="noopener" className="underline">{t("builder.form.readWhy")}<span className="sr-only"> {t("builder.form.newTab")}</span></a>
            </p>
          ))}
        </div>
      )}
      {(problem || rule.counter) && (
        <div className="mt-1 flex items-start gap-2 text-[11px]">
          {problem && <p id={msgId} className="flex-1 text-destructive">{problem}</p>}
          {rule.counter && (
            <p id={countId} className={`ml-auto shrink-0 tabular-nums ${value.length >= rule.maxLength ? "text-destructive" : "text-muted-foreground"}`}>
              {value.length} / {rule.maxLength}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/** One section field: write, add a photo, switch on/off. Hidden fields are set elsewhere (e.g. Style). */
export function FieldControl({ id, field, value, onChange }: { id: string; field: BuilderField; value: any; onChange: (v: any) => void }) {
  if (field.type === "hidden") return null;
  if (field.type === "toggle") {
    const on = value === true || value === "true";
    return (
      <label htmlFor={id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
        <span className="font-medium">{field.label}</span>
        <Switch id={id} checked={on} onCheckedChange={(v: boolean) => onChange(v)} />
      </label>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted-foreground">{field.label}</label>
      {field.type === "image" ? (
        <PhotoField id={id} label={field.label} value={value || ""} onChange={onChange} />
      ) : field.type === "hours" ? (
        <HoursField id={id} value={value} onChange={onChange} />
      ) : field.type === "date" ? (
        <input type="date" id={id} value={value || ""} onChange={e => onChange(e.target.value)} className={`${inputClass} min-h-11`} />
      ) : field.type === "color" ? (
        <input type="color" id={id} value={value || "#2563EB"} onChange={e => onChange(e.target.value)} className="h-11 w-16 rounded-lg border border-border/60" />
      ) : field.type === "textarea" ? (
        <TextInput id={id} fieldKey={field.key} label={field.label} englishLabel={ruleLabel(field)} value={String(value ?? "")} onChange={onChange} placeholder={field.placeholder} multiline />
      ) : (
        <TextInput id={id} fieldKey={field.key} label={field.label} englishLabel={ruleLabel(field)} value={String(value ?? "")} onChange={onChange} placeholder={field.placeholder} />
      )}
      {field.hint && <p className="mt-1 text-[11px] text-muted-foreground">{field.hint}</p>}
    </div>
  );
}

/** Section card header: plain name, plan badge, and what the section does. */
function SectionHeader({ sec }: { sec: SectionType }) {
  const { t } = useTranslation();
  return (
    <div data-page-guide="website-texts" className="border-b border-border/30 bg-primary-subtle/50 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-sm font-bold text-primary-subtle-foreground">{sec.label}</span>
        {sec.tier !== "freemium" && (
          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${sec.tier === "pro" ? "bg-brand-secondary" : "bg-primary"}`}>
            {sec.tier === "pro" ? t("billing.tier.pro") : t("billing.tier.premium")}
          </span>
        )}
      </div>
      {sec.purpose && <p className="mt-0.5 text-xs text-muted-foreground">{sec.purpose}</p>}
    </div>
  );
}

/** A section's fields: repeaters as lists, everything else through FieldControl. */
function SectionFieldsInner({ sec, secKey, formData, onChange, hideRepeater = false }: {
  sec: SectionType; secKey: string; formData: Record<string, any>; onChange: (key: string, value: any) => void; hideRepeater?: boolean;
}) {
  return (
    <>
      {sec.fields.map(field => field.type === "repeater" ? (
        hideRepeater ? null : (
          <div key={field.key}>
            <p className="mb-1 text-xs font-semibold text-muted-foreground">{field.label}</p>
            {field.hint && <p className="mb-2 text-[11px] text-muted-foreground" data-testid={`hint-${field.key}`}>{field.hint}</p>}
            <RepeaterField secKey={secKey} field={field} value={formData[field.key]} onChange={(val: any) => onChange(field.key, val)} />
          </div>
        )
      ) : (
        <FieldControl key={field.key} id={`builder-${secKey}-${field.key}`} field={field} value={formData[field.key]} onChange={(v) => onChange(field.key, v)} />
      ))}
    </>
  );
}

/**
 * Redrawn only when one of this section's own values changes (Step 7, typing
 * speed): a keystroke in one field no longer redraws all the other sections'
 * fields. The section reads nothing from formData but its fields' keys.
 */
const SectionFields = React.memo(SectionFieldsInner, (a, b) =>
  a.sec === b.sec && a.secKey === b.secKey && a.onChange === b.onChange && a.hideRepeater === b.hideRepeater &&
  (a.formData === b.formData || a.sec.fields.every(f => a.formData[f.key] === b.formData[f.key])));

/** "Dishes" → "dish", "Classes" → "class", "Services" → "service" for the "Add …" button. */
export const singular = singularLabel;

interface Props {
  activeSections: string[];
  formData: Record<string, any>;
  onChange: (key: string, value: any) => void;
  /** Optional — only available for saved/existing showrooms */
  showroomId?: string;
  /** Template example text to mark as "Example text". */
  sampleText?: ReadonlySet<string>;
  /** A list item moved or copied (its own Undo step in Studio). */
  onListChange?: (key: string, list: unknown[]) => void;
  /** Another label for the first section's name field ("Business name" in Studio). */
  heroTitleLabel?: string;
}

/** Tab identifiers for the builder top-level tabs */
type BuilderTab = "content" | "data-sources";

/** Licence "valid until": a lapse reminder in Studio (Construction & Trade audit F-004). */
function LicenceLapseNote({ value }: { value: string }) {
  const { t } = useTranslation();
  const v = value.trim();
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return <p className="mt-1 text-[11px] text-muted-foreground">{t("builder.form.dateFormat")}</p>;
  const lapse = licenceLapse(v);
  if (!lapse) return null;
  return (
    <p role="status" data-testid="licence-lapse" className="mt-1 text-[11px] text-warning-subtle-foreground">
      {lapse === 'expired' ? t("builder.form.licenceExpired") : t("builder.form.licenceSoon")}
    </p>
  );
}

// Readable names for select options stored as short codes.
const OPTION_LABELS: Record<string, string> = { "": "builder.form.option.choose", now: "builder.form.option.now", preorder: "builder.form.option.preorder", soldout: "builder.form.option.soldout",
  ...Object.fromEntries(GOOD_TO_KNOW_KINDS.map((k) => [k, `builder.form.option.${k}`])) };
// Item field fold-outs (lib/builderSections.ts `group`) and the flag that shows each.
const GROUPS = [
  { key: "choices", title: "builder.form.group.choices", hint: "builder.form.group.choicesHint" },
  { key: "sell", title: "builder.form.group.sell", hint: "builder.form.group.sellHint" },
  { key: "lot", title: "builder.form.group.lot", hint: "builder.form.group.lotHint" },
] as const;

function ItemFieldInput({ id, sub, value, set }: { id: string; sub: any; value: any; set: (v: any) => void }) {
  const { t } = useTranslation();
  if (sub.type === "product") return <ProductPicker id={id} value={value || ""} onChange={(productId) => set(productId)} />;
  if (sub.type === "image") return <PhotoField id={id} label={sub.label} value={value || ""} onChange={(url) => set(url)} />;
  if (sub.type === "file") return <FileField id={id} label={sub.label} value={value || ""} onChange={(url) => set(url)} />;
  if (sub.type === "select") {
    return (
      <select id={id} className={inputClass} value={String(value ?? "")} onChange={(e) => set(e.target.value)}>
        {(sub.options ?? []).map((opt: string) => <option key={opt} value={opt}>{OPTION_LABELS[opt] ? t(OPTION_LABELS[opt]) : opt}</option>)}
      </select>
    );
  }
  if (sub.type === "date") return <input id={id} type="date" className={inputClass} value={String(value ?? "")} onChange={(e) => set(e.target.value)} />;
  if (sub.type === "tags") {
    const chosen: string[] = Array.isArray(value) ? value : [];
    return (
      <div id={id} role="group" aria-label={sub.label} className="flex flex-wrap gap-1.5">
        {(sub.options ?? []).map((opt: string) => {
          const on = chosen.includes(opt);
          return (
            <label key={opt} className={`flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs ${on ? "border-primary bg-primary-subtle text-primary" : "border-border"}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => set(on ? chosen.filter((x) => x !== opt) : [...chosen, opt])} />
              {opt}
            </label>
          );
        })}
      </div>
    );
  }
  if (sub.type === "textarea") {
    return <TextInput id={id} fieldKey={sub.key} label={sub.label} englishLabel={ruleLabel(sub)} value={String(value ?? "")} onChange={set} placeholder={sub.placeholder} multiline rows={2} />;
  }
  return <TextInput id={id} fieldKey={sub.key} label={sub.label} englishLabel={ruleLabel(sub)} value={String(value ?? "")} onChange={set} placeholder={sub.placeholder} />;
}

/**
 * Price per size (owner decision 11 Dec 2026): one price box for each value of
 * the item's first choice list. Empty boxes use the item's own price.
 */
function ChoicePricesField({ id, item, set }: { id: string; item: Record<string, any>; set: (v: Record<string, string>) => void }) {
  const { t } = useTranslation();
  // Prices go on the first list only (`options`), as the site and the server read them.
  const first = itemChoiceLists({ ...item, options2: "" })[0];
  const raw: Record<string, unknown> = item.optionPrices && typeof item.optionPrices === "object" && !Array.isArray(item.optionPrices) ? item.optionPrices : {};
  // Match sizes without case, as the site does: "4 l" saved earlier still shows under "4 L".
  const byLower = new Map(Object.entries(raw).map(([k, p]) => [k.replace(/\s+/g, " ").trim().toLowerCase(), typeof p === "string" ? p : ""]));
  if (!first) return null;
  const prices: Record<string, string> = Object.fromEntries(first.values.map((v) => [v, byLower.get(v.toLowerCase()) ?? ""]));
  return (
    <fieldset id={id} data-testid="choice-prices-field" className="space-y-1.5">
      <legend className="text-xs font-semibold text-muted-foreground">{t("builder.form.pricePerChoice", { choice: first.label.toLowerCase() })}</legend>
      <p className="text-xs text-muted-foreground">{t("builder.form.pricePerChoiceHint")}</p>
      {first.values.map((v, i) => (
        <div key={v} className="flex items-center gap-2">
          <label htmlFor={`${id}-${i}`} className="w-24 shrink-0 truncate text-xs">{v}</label>
          <input id={`${id}-${i}`} maxLength={60} className={inputClass} value={prices[v]} placeholder={String(item.price || "250 ETB")}
            onChange={(e) => {
              // Keep only prices for values still listed, so a removed size leaves no stray price.
              const next: Record<string, string> = {};
              for (const val of first.values) { const p = val === v ? e.target.value : prices[val]; if (p) next[val] = p; }
              set(next);
            }} />
        </div>
      ))}
    </fieldset>
  );
}

export function ItemField({ fieldKey, idx, sub, item, update }: { fieldKey: string; idx: number; sub: any; item: Record<string, any>; update: (idx: number, key: string, val: unknown) => void }) {
  const id = `${fieldKey}-${idx}-${sub.key}`;
  if (sub.type === "choicePrices") return <ChoicePricesField id={id} item={item} set={(v) => update(idx, sub.key, v)} />;
  if (sub.type === "toggle") {
    return (
      <div className="flex min-h-11 items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">{sub.label}</label>
        <Switch id={id} checked={item[sub.key] === true} onCheckedChange={(on: boolean) => update(idx, sub.key, on)} />
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground block mb-0.5">{sub.label}</label>
      <ItemFieldInput id={id} sub={sub} value={item[sub.key]} set={(v) => update(idx, sub.key, v)} />
      {sub.key === "validUntil" && <LicenceLapseNote value={String(item[sub.key] ?? "")} />}
    </div>
  );
}

function RepeaterField({ secKey, field, value, onChange }: any) {
  const { t } = useTranslation();
  const items: any[] = value || [];
  const farmUnits = useFeatureFlag("farm-units", true);
  const exportLots = useFeatureFlag("export-lots", true);
  const itemChoices = useFeatureFlag("item-choices", true);
  const groupOn: Record<string, boolean> = { choices: itemChoices, sell: farmUnits, lot: exportLots };
  const plain = field.itemFields.filter((f: any) => !f.group);
  // Move and Copy, as on the page (Step 3, DECISIONS 2026-12-18).
  const arrangeOn = useFeatureFlag("studio-inline-list-items", true);
  const onListChange = useContext(ListChangeContext);
  const listRef = useRef<HTMLDivElement>(null);
  const arrange = (idx: number, action: "up" | "down" | "copy") => {
    const next = action === "copy" ? copyItem(items, idx) : moveItem(items, idx, action === "up" ? -1 : 1);
    if (next === items) return;
    (onListChange ?? ((_k: string, l: unknown[]) => onChange(l)))(field.key, next);
    // The focus goes with the item to its new place (or stays on Copy).
    const to = action === "copy" ? idx : idx + (action === "up" ? -1 : 1);
    requestAnimationFrame(() => {
      const card = listRef.current?.querySelector<HTMLElement>(`[data-item-card="${to}"]`);
      const buttons = card ? Array.from(card.querySelectorAll<HTMLButtonElement>("[data-arrange]")) : [];
      (buttons.find((b) => b.dataset.arrange === action && !b.disabled) ?? buttons.find((b) => !b.disabled))?.focus();
    });
  };
  const arrangeBtn = "w-8 h-8 rounded-full bg-card text-muted-foreground flex items-center justify-center hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30 disabled:hover:bg-card transition-colors";

  const add = () => {
    const item: Record<string, unknown> = {};
    field.itemFields.forEach((f: any) => { if (f.type !== "toggle") item[f.key] = ""; });
    onChange([...items, item]);
  };

  const remove = (idx: number) => {
    const next = [...items]; next.splice(idx, 1); onChange(next);
  };

  const update = (idx: number, key: string, val: unknown) => {
    const next = [...items];
    next[idx] = { ...next[idx], [key]: val };
    onChange(next);
  };

  return (
    <div className="space-y-2" ref={listRef}>
      {items.map((item, idx) => (
        <div key={idx} data-item-card={idx} className="relative p-2.5 bg-secondary/40 rounded-xl border border-border/50 space-y-2">
          <div className="absolute top-1.5 right-1.5 flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => remove(idx)}
              className="w-8 h-8 rounded-full bg-destructive-subtle text-destructive flex items-center justify-center hover:bg-destructive-subtle transition-colors"
              aria-label={t("builder.form.removeItem", { label: field.label, n: idx + 1 })}
            >
              <X className="w-3 h-3" />
            </button>
            {arrangeOn && (
              <>
                <button type="button" data-arrange="up" className={arrangeBtn} disabled={idx === 0} onClick={() => arrange(idx, "up")}
                  aria-label={t("builder.form.moveItemUp", { label: field.label, n: idx + 1 })} title={t("builder.form.moveItemUp", { label: field.label, n: idx + 1 })}>
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button type="button" data-arrange="down" className={arrangeBtn} disabled={idx === items.length - 1} onClick={() => arrange(idx, "down")}
                  aria-label={t("builder.form.moveItemDown", { label: field.label, n: idx + 1 })} title={t("builder.form.moveItemDown", { label: field.label, n: idx + 1 })}>
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button type="button" data-arrange="copy" className={arrangeBtn} onClick={() => arrange(idx, "copy")}
                  aria-label={t("builder.form.copyItem", { label: field.label, n: idx + 1 })} title={t("builder.form.copyItem", { label: field.label, n: idx + 1 })}>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          <div className="pr-9 space-y-2">
            {plain.map((sub: any) => <ItemField key={sub.key} fieldKey={field.key} idx={idx} sub={sub} item={item} update={update} />)}
            {GROUPS.map((g) => {
              const subs = field.itemFields.filter((f: any) => f.group === g.key);
              if (!subs.length || !groupOn[g.key]) return null;
              const filled = subs.some((f: any) => item[f.key] !== undefined && item[f.key] !== "" && item[f.key] !== false
                && !(typeof item[f.key] === "object" && item[f.key] !== null && !Object.keys(item[f.key]).length));
              // Open on first show when something is filled; after that the owner opens and closes it
              // (a controlled `open` snapped shut when the last field was cleared).
              const initOpen = (el: HTMLDetailsElement | null) => { if (el && !el.dataset.ready) { el.dataset.ready = '1'; el.open = filled; } };
              return (
                <details key={g.key} ref={initOpen} data-testid={`item-group-${g.key}`} className="rounded-lg border border-border/50 bg-card/60 px-2.5 py-1.5">
                  <summary className="min-h-9 cursor-pointer py-1.5 text-xs font-semibold text-foreground">
                    {t(g.title)} <span className="font-normal text-muted-foreground">· {t(g.hint)}</span>
                  </summary>
                  <div className="space-y-2 pb-1.5 pt-1">
                    {/* A linked catalogue product is bought with its own sizes and colours; choices typed here would be ignored. */}
                    {g.key === "choices" && typeof item.product_id === "string" && item.product_id
                      ? <p data-testid="choices-on-product" className="text-xs text-muted-foreground">{t("builder.form.choicesOnProduct")}</p>
                      : subs.map((sub: any) => <ItemField key={sub.key} fieldKey={field.key} idx={idx} sub={sub} item={item} update={update} />)}
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="w-full min-h-11 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border-2 border-dashed border-primary/30 text-primary text-sm font-medium hover:bg-primary-subtle transition-colors"
      >
        <Plus className="w-4 h-4" /> {addItemLabel(secKey, field, t as never)}
      </button>
    </div>
  );
}

/**
 * SectionWithExternalSource
 *
 * Wraps a single section's manual fields with the ExternalDataSourcePanel
 * and FieldMapperPanel for repeater sections (Requirement 1.1, 10.4).
 *
 * - When a source is disabled: renders manual formData for the section
 *   (falls back to empty if formData has no items — Requirement 10.4).
 * - ExternalDataSourcePanel renders below the manual fields (Requirement 1.1).
 * - FieldMapperPanel renders only after a source has been saved (Requirement 3.1).
 */
function SectionWithExternalSource({
  secKey,
  showroomId,
  formData,
  onChange,
}: {
  secKey: string;
  showroomId: string;
  formData: Record<string, any>;
  onChange: (key: string, value: any) => void;
}) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const sec = getSection(secKey);

  // Hooks must be called unconditionally — before any early returns
  // Track the saved ExternalDataSource for this section
  const [source, setSource] = useState<ExternalDataSource | undefined>(undefined);
  const [loadingSource, setLoadingSource] = useState<boolean>(true);

  // Load existing source on mount
  const loadSource = useCallback(async () => {
    if (!sec) return;
    setLoadingSource(true);
    try {
      const res = await apiFetch(
        `/api/showrooms/${showroomId}/external-sources`,
        { credentials: "include" }
      );
      if (!res.ok) return;
      const sources: ExternalDataSource[] = await res.json();
      const found = sources.find(s => s.section_key === secKey);
      setSource(found);
    } catch {
      // silently ignore — panel still renders without existing source
    } finally {
      setLoadingSource(false);
    }
  }, [showroomId, secKey, sec]);

  useEffect(() => {
    loadSource();
  }, [loadSource]);

  // Early return after all hooks — safe to return null here
  if (!sec) return null;

  // Find the repeater field for this section (there is at most one per section)
  const repeaterField = sec.fields.find(f => f.type === "repeater");

  const handleSourceSaved = (saved: ExternalDataSource) => {
    setSource(saved);
  };

  const handleSourceDeleted = () => {
    setSource(undefined);
  };

  // Determine the repeater field value to display.
  // When source is disabled: use manual formData (Requirement 10.4).
  // When source is enabled (or no source): render the field normally.
  const isSourceEnabled = source?.is_enabled ?? false;
  const hasActiveSource = !!source;

  // Build itemFields for FieldMapperPanel
  const sectionItemFields: FieldDef[] = repeaterField?.itemFields?.map(f => ({
    key: f.key,
    label: f.label,
  })) ?? [];

  return (
    <div id={`builder-section-${secKey}`} tabIndex={-1} className="bg-card dark:bg-card rounded-2xl border border-border/50 overflow-hidden scroll-mt-2 outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <SectionHeader sec={sec} />

      {/* Manual fields; an enabled external source replaces the list (Requirement 10.4). */}
      <div className="p-3 space-y-3">
        <SectionFields sec={sec} secKey={secKey} formData={formData} onChange={onChange} hideRepeater={hasActiveSource && isSourceEnabled} />
        <PageField secKey={secKey} page={formData[styleKey(secKey, 'page')]} onChange={onChange} />
        <LayoutField secKey={secKey} look={formData[styleKey(secKey, 'look')]} onChange={onChange} />
        <BackgroundField secKey={secKey} bg={formData[styleKey(secKey, 'bg')]} photo={formData[styleKey(secKey, 'bgPhoto')]} onChange={onChange} />

        {/* Disabled source indicator: show which section's data is being used */}
        {hasActiveSource && !isSourceEnabled && repeaterField && (
          <p className="text-[10px] text-muted-foreground italic px-1">
            {t("builder.form.sourceOff")}
            {(!formData[repeaterField.key] || (formData[repeaterField.key] as any[]).length === 0) &&
              ` ${t("builder.form.sourceOffEmpty")}`}
          </p>
        )}
      </div>

      {/* ExternalDataSourcePanel — rendered below manual fields for repeater sections */}
      {!loadingSource && (
        <div className="px-3 pb-3">
          <ExternalDataSourcePanel
            showroomId={showroomId}
            sectionKey={secKey}
            sectionLabel={sec.label}
            existingSource={source}
            onSaved={handleSourceSaved}
            onDeleted={handleSourceDeleted}
          />

          {/* FieldMapperPanel — only rendered after a source has been saved */}
          {source && sectionItemFields.length > 0 && (
            <div className="mt-3">
              <FieldMapperPanel
                showroomId={showroomId}
                sectionKey={secKey}
                sourceId={source.id}
                sectionItemFields={sectionItemFields}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function BuilderForm({ sampleText, onListChange, ...props }: Props) {
  return (
    <SampleTextContext.Provider value={sampleText ?? null}>
      <ListChangeContext.Provider value={onListChange ?? null}>
        <BuilderFormInner {...props} />
      </ListChangeContext.Provider>
    </SampleTextContext.Provider>
  );
}

function BuilderFormInner({ activeSections, formData, onChange, showroomId, heroTitleLabel }: Omit<Props, "sampleText">) {
  const [activeTab, setActiveTab] = useState<BuilderTab>("content");
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const heroSection = getSection("hero");
  const hero = useMemo(() => (heroSection && heroTitleLabel
    ? { ...heroSection, fields: heroSection.fields.map(f => (f.key === "title" ? { ...f, label: heroTitleLabel } : f)) }
    : heroSection), [heroSection, heroTitleLabel]);

  if (activeSections.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground py-16">
        <p className="text-sm">{t("builder.form.empty")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {/* Tab bar — only show when showroomId is available (i.e. saved showroom) */}
      {showroomId && (
        <div className="flex border-b border-border/40 mb-3 sticky top-0 bg-background z-10">
          <button
            type="button"
            onClick={() => setActiveTab("content")}
            className={`flex-1 px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === "content"
                ? "text-primary border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("builder.form.tabContent")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("data-sources")}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === "data-sources"
                ? "text-primary border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Database className="w-3 h-3" />
            {t("builder.form.tabSources")}
          </button>
        </div>
      )}

      {/* ── Data Sources tab ── */}
      {activeTab === "data-sources" && showroomId && (
        <DataSourceStatusPanel showroomId={showroomId} />
      )}

      {/* ── Content tab (always shown when no showroomId; default active tab with showroomId) ── */}
      {(activeTab === "content" || !showroomId) && (
        <div className="space-y-3 pb-6">
          {activeSections.map(secKey => {
            const sec = secKey === "hero" ? hero : getSection(secKey);
            if (!sec) return null;

            // A copy has no connected data source of its own (one per type).
            // Check if this section has a repeater field — if so and showroomId is
            // available, use the enhanced SectionWithExternalSource wrapper
            const hasRepeater = sec.fields.some(f => f.type === "repeater");

            if (hasRepeater && showroomId && copyNumber(secKey) === 1) {
              return (
                <SectionWithExternalSource
                  key={secKey}
                  secKey={secKey}
                  showroomId={showroomId}
                  formData={formData}
                  onChange={onChange}
                />
              );
            }

            // Non-repeater sections (or no showroomId) — render original layout
            return (
              <div key={secKey} id={`builder-section-${secKey}`} tabIndex={-1} className="bg-card dark:bg-card rounded-2xl border border-border/50 overflow-hidden scroll-mt-2 outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <SectionHeader sec={sec} />
                <div className="p-3 space-y-3">
                  <SectionFields sec={sec} secKey={secKey} formData={formData} onChange={onChange} />
                  <PageField secKey={secKey} page={formData[styleKey(secKey, 'page')]} onChange={onChange} />
        <LayoutField secKey={secKey} look={formData[styleKey(secKey, 'look')]} onChange={onChange} />
                  <BackgroundField secKey={secKey} bg={formData[styleKey(secKey, 'bg')]} photo={formData[styleKey(secKey, 'bgPhoto')]} onChange={onChange} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
