'use client';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Store, Heart, UtensilsCrossed, HardHat, Truck, GraduationCap, Briefcase, Sprout, Hotel, Sparkles,
  Search, Check, ChevronRight, X, type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import SubcategoryChips from '@/components/business/SubcategoryChips';
import { TEXT_LIMITS } from '@/lib/textLimits';
import { foldForSearch, mainCategoryName, typeName } from '@/lib/businessTypeName';
import { BUSINESS_TAXONOMY, getMainCategory, searchBusinessTypes, type TypeSearchResult } from '@/lib/businessTaxonomy';

const ICONS: Record<string, LucideIcon> = { Store, Heart, UtensilsCrossed, HardHat, Truck, GraduationCap, Briefcase, Sprout, Hotel, Sparkles };

/** Subcategory key used when the owner types a business type that is not listed. */
export const OTHER_SUBCATEGORY = 'other';

export interface BusinessTypeValue {
  category: string;
  subcategory: string;
  type: string;
}

interface Props {
  value: BusinessTypeValue;
  onChange: (next: BusinessTypeValue) => void;
}

/**
 * Category › Subcategory › Business type picker (lib/businessTaxonomy.ts).
 * A search box finds any of the 300 types directly; browsing narrows one
 * level at a time. Each level is a native radio group, so arrow keys and
 * screen readers work without extra code. The search box follows the WAI-ARIA
 * combobox pattern (list autocomplete, focus stays in the input).
 *
 * Focus is moved on purpose when the picker folds and unfolds: after a pick
 * the chosen radio disappears, so focus goes to "Change"; after "Change" it
 * goes to the search box (WCAG 2.4.3 Focus Order).
 */
export default function BusinessTypePicker({ value, onChange }: Props) {
  const uid = useId();
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const complete = !!(value.category && value.type);
  // null until the owner acts, so a value loaded later (editing a business) is shown as saved.
  const [browsingChoice, setBrowsing] = useState<boolean | null>(null);
  const browsing = browsingChoice ?? !complete;
  const category = getMainCategory(value.category);
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const subKey = activeSub ?? value.subcategory;
  const sub = category?.subcategories.find((s) => s.key === subKey) ?? category?.subcategories[0];
  const showResults = query.trim().length >= 2;
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = `${uid}-results`;
  const optionId = (i: number) => `${uid}-option-${i}`;

  const changeRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // Set only by the owner's own actions, so loading a saved business never steals focus.
  const pendingFocus = useRef<'change' | 'search' | null>(null);
  useEffect(() => {
    const target = pendingFocus.current === 'change' ? changeRef.current : pendingFocus.current === 'search' ? searchRef.current : null;
    pendingFocus.current = null;
    target?.focus();
  }, [browsing]);
  const subName = (s: { key: string; label: string }) => t(`businessType.sub.${s.key}`, { defaultValue: s.label });
  // Names are searched in the visitor's language and in English.
  const results = useMemo(() => searchBusinessTypes(query, 8, {
    type: (n) => typeName(t, n), group: (s) => t(`businessType.sub.${s.key}`, { defaultValue: s.label }), category: (n) => mainCategoryName(t, n),
  }), [query, t]);
  const shownType = typeName(t, value.type);
  const savedSub = category?.subcategories.find((s) => s.key === value.subcategory);
  const subLabel = value.subcategory === OTHER_SUBCATEGORY ? t('businessType.other') : savedSub ? subName(savedSub) : '';

  const pickCategory = (name: string) => {
    if (name === value.category) return;
    setActiveSub(null);
    onChange({ category: name, subcategory: '', type: '' });
  };
  const pickType = (next: BusinessTypeValue) => {
    pendingFocus.current = 'change';
    onChange(next);
    setQuery('');
    setActiveIndex(-1);
    setBrowsing(false);
  };
  const pickResult = (r: TypeSearchResult) => {
    setActiveSub(r.subcategory.key);
    pickType({ category: r.category, subcategory: r.subcategory.key, type: r.type });
  };
  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const last = results.length - 1;
    const move = (i: number) => { e.preventDefault(); if (results.length) setActiveIndex(i); };
    switch (e.key) {
      case 'ArrowDown': move(activeIndex >= last ? 0 : activeIndex + 1); break;
      case 'ArrowUp': move(activeIndex <= 0 ? last : activeIndex - 1); break;
      case 'Home': if (activeIndex >= 0) move(0); break;
      case 'End': if (activeIndex >= 0) move(last); break;
      case 'Enter': {
        // Never submit the surrounding form from the search box.
        e.preventDefault();
        const r = results[activeIndex >= 0 ? activeIndex : 0];
        if (showResults && r) pickResult(r);
        break;
      }
      case 'Escape':
        if (query) { e.preventDefault(); setQuery(''); setActiveIndex(-1); }
        break;
    }
  };
  const openBrowsing = () => { pendingFocus.current = 'search'; setBrowsing(true); };

  if (!browsing && complete) {
    return (
      <div className="mt-2 flex items-center gap-3 rounded-xl border border-primary bg-primary-subtle p-3" data-testid="business-type-summary">
        <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <span className="text-muted-foreground">{mainCategoryName(t, value.category)}{subLabel ? ` › ${subLabel}` : ''} › </span>
          <span className="font-semibold">{shownType}</span>
        </p>
        <button ref={changeRef} type="button" aria-label={t('businessType.changeLabel', { type: shownType })} onClick={openBrowsing} className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {t('businessType.change')}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-4">
      {/* 1. Search shortcut (combobox) */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          ref={searchRef}
          type="text"
          role="combobox"
          aria-label={t('businessType.searchLabel')}
          aria-autocomplete="list"
          aria-expanded={showResults && results.length > 0}
          aria-controls={listId}
          aria-activedescendant={showResults && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder={t('businessType.searchPlaceholder')}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActiveIndex(-1); }}
          onKeyDown={onSearchKeyDown}
          className="h-11 pl-9 pr-9"
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button type="button" aria-label={t('businessType.clearSearch')} onClick={() => { setQuery(''); setActiveIndex(-1); searchRef.current?.focus(); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {showResults ? (results.length ? t('businessType.found', { count: results.length }) : t('businessType.noneFound')) : ''}
      </p>
      {showResults && (
        results.length ? (
          <ul id={listId} role="listbox" aria-label={t('businessType.resultsLabel')} className="space-y-1">
            {results.map((r, i) => {
              const active = i === activeIndex;
              return (
                <li
                  key={`${r.category}/${r.type}`}
                  id={optionId(i)}
                  role="option"
                  aria-selected={active}
                  // Keep focus in the search box while clicking an option.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => { if (!active) setActiveIndex(i); }}
                  onClick={() => pickResult(r)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 ${active ? 'border-primary bg-primary-subtle' : 'border-border'}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium"><Highlight text={typeName(t, r.type)} query={query} /></span>
                    <span className="block truncate text-xs text-muted-foreground">{mainCategoryName(t, r.category)} › {subName(r.subcategory)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
            {t('businessType.noMatch', { query: query.trim() })}
          </p>
        )
      )}

      {/* 2. Category */}
      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-medium text-muted-foreground">{t('businessType.browseCategory')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {BUSINESS_TAXONOMY.map((cat) => {
            const Icon = ICONS[cat.icon] ?? Store;
            const checked = value.category === cat.name;
            const count = cat.subcategories.reduce((n, s) => n + s.types.length, 0);
            return (
              <label key={cat.name} className={`relative flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${checked ? 'border-primary bg-primary-subtle' : 'border-border hover:border-primary/30'}`}>
                <input type="radio" name={`${uid}-category`} value={cat.name} checked={checked} onChange={() => pickCategory(cat.name)} className="sr-only" />
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${cat.color}20` }}>
                  <Icon className="h-4 w-4" style={{ color: cat.color }} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold leading-tight">{mainCategoryName(t, cat.name)}</span>
                  <span className="block text-[11px] text-muted-foreground">{t('businessType.typeCount', { count })}</span>
                </span>
                {checked && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" aria-hidden />}
              </label>
            );
          })}
        </div>
      </fieldset>

      {category && sub && (
        <>
          {/* 3. Subcategory */}
          <SubcategoryChips
            legend={t('businessType.chooseGroup')}
            subcategories={category.subcategories}
            value={sub.key}
            onChange={setActiveSub}
          />

          {/* 4. Business type */}
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">{t('businessType.yourType')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {sub.types.map((name) => {
                const checked = value.type === name && value.category === category.name;
                return (
                  <label key={name} className={`relative flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${checked ? 'border-primary bg-primary-subtle font-semibold' : 'border-border hover:border-primary/30'}`}>
                    <input type="radio" name={`${uid}-type`} value={name} checked={checked} onChange={() => pickType({ category: category.name, subcategory: sub.key, type: name })} className="sr-only" />
                    {checked && <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />}
                    <span className="min-w-0">{typeName(t, name)}</span>
                  </label>
                );
              })}
            </div>
            <OtherType
              key={category.name}
              initial={value.subcategory === OTHER_SUBCATEGORY ? value.type : ''}
              onDone={(type) => pickType({ category: category.name, subcategory: OTHER_SUBCATEGORY, type })}
            />
          </fieldset>
        </>
      )}
      {complete && (
        <button
          type="button"
          onClick={() => { pendingFocus.current = 'change'; setQuery(''); setBrowsing(false); }}
          className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:border-primary/40 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {t('businessType.keep', { type: shownType })}
        </button>
      )}
    </div>
  );
}

function OtherType({ initial, onDone }: { initial: string; onDone: (type: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const id = useId();
  const trimmed = text.trim();
  return (
    <div className="mt-3">
      <label htmlFor={id} className="text-xs text-muted-foreground">{t('businessType.notListed')}</label>
      <div className="mt-1 flex gap-2">
        <Input
          id={id}
          value={text}
          maxLength={TEXT_LIMITS.business_type}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && trimmed) { e.preventDefault(); onDone(trimmed); } }}
          placeholder={t('businessType.notListedPlaceholder')}
          className="h-10"
        />
        <button type="button" disabled={!trimmed} onClick={() => onDone(trimmed)} className="shrink-0 rounded-lg border border-primary px-3 text-xs font-medium text-primary disabled:opacity-40">
          {t('businessType.useThis')}
        </button>
      </div>
    </div>
  );
}

/** The type name with the first match of the search text marked. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = foldForSearch(query.trim());
  const at = q ? foldForSearch(text).indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-primary/15 px-0.5 text-foreground">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}
