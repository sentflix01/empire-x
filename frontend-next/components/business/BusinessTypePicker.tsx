'use client';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Store, Heart, UtensilsCrossed, HardHat, Truck, GraduationCap, Briefcase, Sprout, Hotel, Sparkles,
  Search, Check, ChevronRight, X, type LucideIcon,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { TEXT_LIMITS } from '@/lib/textLimits';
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
  const [query, setQuery] = useState('');
  const complete = !!(value.category && value.type);
  // null until the owner acts, so a value loaded later (editing a business) is shown as saved.
  const [browsingChoice, setBrowsing] = useState<boolean | null>(null);
  const browsing = browsingChoice ?? !complete;
  const category = getMainCategory(value.category);
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const subKey = activeSub ?? value.subcategory;
  const sub = category?.subcategories.find((s) => s.key === subKey) ?? category?.subcategories[0];
  const results = useMemo(() => searchBusinessTypes(query), [query]);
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
  const subLabel = value.subcategory === OTHER_SUBCATEGORY
    ? 'Other'
    : category?.subcategories.find((s) => s.key === value.subcategory)?.label;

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
          <span className="text-muted-foreground">{value.category}{subLabel ? ` › ${subLabel}` : ''} › </span>
          <span className="font-semibold">{value.type}</span>
        </p>
        <button ref={changeRef} type="button" aria-label={`Change business type (now ${value.type})`} onClick={openBrowsing} className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          Change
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
          aria-label="Search business types"
          aria-autocomplete="list"
          aria-expanded={showResults && results.length > 0}
          aria-controls={listId}
          aria-activedescendant={showResults && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder="Search: e.g. dental clinic, coffee shop, salon"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActiveIndex(-1); }}
          onKeyDown={onSearchKeyDown}
          className="h-11 pl-9 pr-9"
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); setActiveIndex(-1); searchRef.current?.focus(); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {showResults ? (results.length ? `${results.length} business type${results.length === 1 ? '' : 's'} found. Use the arrow keys to choose.` : 'No business type found.') : ''}
      </p>
      {showResults && (
        results.length ? (
          <ul id={listId} role="listbox" aria-label="Matching business types" className="space-y-1">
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
                    <span className="block truncate text-sm font-medium"><Highlight text={r.type} query={query} /></span>
                    <span className="block truncate text-xs text-muted-foreground">{r.category} › {r.subcategory.label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
            No match for &ldquo;{query.trim()}&rdquo;. Pick the closest category below, then type your own under &ldquo;Not listed?&rdquo;.
          </p>
        )
      )}

      {/* 2. Category */}
      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-medium text-muted-foreground">Or browse: 1. Category</legend>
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
                  <span className="block text-xs font-semibold leading-tight">{cat.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{count} types</span>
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
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">2. Kind of {category.name.toLowerCase()}</legend>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {category.subcategories.map((s) => {
                const checked = sub.key === s.key;
                return (
                  <label key={s.key} className={`relative shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40'}`}>
                    <input type="radio" name={`${uid}-sub`} value={s.key} checked={checked} onChange={() => setActiveSub(s.key)} className="sr-only" />
                    {s.label} <span className={checked ? undefined : 'text-muted-foreground'}>({s.types.length})</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 4. Business type */}
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">3. Your business type</legend>
            <div className="grid grid-cols-2 gap-2">
              {sub.types.map((t) => {
                const checked = value.type === t && value.category === category.name;
                return (
                  <label key={t} className={`relative flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${checked ? 'border-primary bg-primary-subtle font-semibold' : 'border-border hover:border-primary/30'}`}>
                    <input type="radio" name={`${uid}-type`} value={t} checked={checked} onChange={() => pickType({ category: category.name, subcategory: sub.key, type: t })} className="sr-only" />
                    {checked && <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />}
                    <span className="min-w-0">{t}</span>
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
          Keep {value.type}
        </button>
      )}
    </div>
  );
}

function OtherType({ initial, onDone }: { initial: string; onDone: (type: string) => void }) {
  const [text, setText] = useState(initial);
  const id = useId();
  const trimmed = text.trim();
  return (
    <div className="mt-3">
      <label htmlFor={id} className="text-xs text-muted-foreground">Not listed? Type your business type</label>
      <div className="mt-1 flex gap-2">
        <Input
          id={id}
          value={text}
          maxLength={TEXT_LIMITS.business_type}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && trimmed) { e.preventDefault(); onDone(trimmed); } }}
          placeholder="e.g. Mobile Phone Repair"
          className="h-10"
        />
        <button type="button" disabled={!trimmed} onClick={() => onDone(trimmed)} className="shrink-0 rounded-lg border border-primary px-3 text-xs font-medium text-primary disabled:opacity-40">
          Use this
        </button>
      </div>
    </div>
  );
}

/** The type name with the first match of the search text marked. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-primary/15 px-0.5 text-foreground">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}
