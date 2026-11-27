'use client';
/**
 * Language picker in the top bar (language_picker flag, DECISIONS 2026-11-26).
 *
 * The button shows 🌐 until the visitor chooses, then the chosen language's
 * short form (አማ, OM, EN). It opens a popover (desktop) or a bottom sheet
 * (phones) with, in order: the English ⇄ አማርኛ quick switch; an optional
 * "Suggest languages near you?" prompt; Your area (main language + 2 more);
 * Spoken in many countries; then everything By country or By language, with
 * search. Every row: flag · country code · CODE (short) native name.
 *
 * Only English and Amharic translate the app today; other choices are saved
 * and the app stays in English with a short note.
 */
import React, { forwardRef, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, Globe, Loader2, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useIsMobile } from '@/hooks/use-mobile';
import { setChosenLanguage, TRANSLATED_LANGUAGES } from '@/lib/i18n';
import {
  allLanguages, countryByCode, countryFromText, countryLanguages, countrySearchText,
  flagSrc, languageSearchText, languagesFromBrowser, loadLanguageData, matches, suggestions,
  type LanguageData, type LanguageRow,
} from '@/lib/languages';
import {
  declineLocation, detectCountryFromLocation, locationAsked, locationPermission, networkCountry,
  readLocationCountry, useChosenLanguage, type ChosenLanguage, type LocationFailure,
} from '@/lib/languages/preference';

type Mode = 'country' | 'language';

export default function LanguagePicker({ profileLocation }: { profileLocation?: string | null }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const chosen = useChosenLanguage();
  const [open, setOpen] = useState(false);

  const label = chosen ? String(t('languagePicker.current', { name: chosen.native })) : String(t('languagePicker.choose'));
  const panel = <LanguagePanel chosen={chosen} profileLocation={profileLocation} onDone={() => setOpen(false)} />;

  if (isMobile) {
    return (
      <>
        <PickerButton chosen={chosen} label={label} onClick={() => setOpen(true)} aria-expanded={open} aria-haspopup="dialog" />
        <Drawer open={open} onOpenChange={setOpen}>
          {/* Modal sheet: aria-modal also hides the floating guide/assistant buttons over it (globals.css). */}
          <DrawerContent className="max-h-[85dvh]" aria-modal="true">
            <DrawerTitle className="px-4 pt-2 text-base font-semibold">{t('languagePicker.title')}</DrawerTitle>
            {open && panel}
          </DrawerContent>
        </Drawer>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><PickerButton chosen={chosen} label={label} /></PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[23rem] max-w-[calc(100vw-2rem)] p-0" aria-label={String(t('languagePicker.title'))}>
        {open && panel}
      </PopoverContent>
    </Popover>
  );
}

/** 🌐 until a language is chosen, then its short form (አማ, OM, EN). */
const PickerButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { chosen: ChosenLanguage | null; label: string }>(
  function PickerButton({ chosen, label, className, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        data-testid="language-picker-button"
        className={`relative flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className ?? ''}`}
        {...props}
      >
        {chosen
          ? <span aria-hidden className="text-xs font-bold leading-none text-foreground">{chosen.short}</span>
          : <Globe className="h-5 w-5" aria-hidden />}
      </button>
    );
  },
);

function LanguagePanel({ chosen, profileLocation, onDone }: { chosen: ChosenLanguage | null; profileLocation?: string | null; onDone: () => void }) {
  const { t } = useTranslation();
  const [data, setData] = useState<LanguageData | null>(null);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('language');
  const [openCountry, setOpenCountry] = useState<string | null>(null);
  const [locationCountry, setLocationCountry] = useState<string | null>(() => readLocationCountry());
  const [netCountry, setNetCountry] = useState<string | null>(null);
  // Shown only when the browser would have to ask; never when location is already allowed or blocked.
  const [askLocation, setAskLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [failure, setFailure] = useState<LocationFailure | null>(null);

  const locate = async () => {
    setLocating(true);
    setFailure(null);
    const result = await detectCountryFromLocation();
    setLocating(false);
    setAskLocation(false);
    if ('failure' in result) setFailure(result.failure); else setLocationCountry(result.country);
  };

  useEffect(() => {
    let live = true;
    void loadLanguageData().then((d) => { if (live) setData(d); });
    void networkCountry().then((c) => { if (live) setNetCountry(c); });
    // Location already allowed for this site (e.g. for Nearby): find the country by itself, no second question.
    void locationPermission().then((state) => {
      if (!live) return;
      if (state === 'granted') void locate();
      else if (state !== 'denied') setAskLocation(!readLocationCountry() && !locationAsked());
    });
    return () => { live = false; };
  }, []);

  const browserTags = typeof navigator !== 'undefined' ? navigator.languages : undefined;
  // Never the browser's language region: "en-US" says US almost everywhere.
  const viewerCountry = data
    ? locationCountry ?? netCountry ?? countryFromText(data, profileLocation)
    : null;
  const suggested = useMemo(() => (data
    ? suggestions(data, {
      country: viewerCountry,
      preferred: [...(chosen ? [chosen.lang] : []), ...languagesFromBrowser(data, browserTags)],
    })
    : { yourArea: [], global: [] }), [data, viewerCountry, chosen, browserTags]);

  const pick = (row: LanguageRow) => {
    if (!data) return;
    const info = data.languages[row.lang];
    void setChosenLanguage(row.lang, row.country, { short: info.short, native: info.native });
    if (!(TRANSLATED_LANGUAGES as readonly string[]).includes(row.lang)) {
      toast(String(t('languagePicker.notTranslated', { name: info.native })));
    }
    onDone();
  };

  if (!data) {
    return (
      <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {t('languagePicker.loading')}
      </p>
    );
  }

  const searching = query.trim().length > 0;
  const countryRows = openCountry ? countryLanguages(data, openCountry) : [];
  const languageRows = mode === 'language' && !openCountry
    ? allLanguages(data, viewerCountry).filter((r) => !searching || matches(languageSearchText(data, r), query))
    : [];
  const countries = mode === 'country' && !openCountry
    ? data.countries.filter((c) => !searching || matches(countrySearchText(c), query))
    : [];
  const viewer = countryByCode(data, viewerCountry);
  const isChosen = (row: LanguageRow) => chosen?.lang === row.lang;
  const row = (r: LanguageRow, group: string) => (
    <LanguageItem key={`${group}-${r.lang}-${r.country}`} data={data} row={r} selected={isChosen(r)} onSelect={() => pick(r)} />
  );

  return (
    <Command shouldFilter={false} loop className="max-h-[70dvh] rounded-none bg-transparent md:max-h-[32rem]">
      {/* Quick English ⇄ አማርኛ switch */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="text-xs text-muted-foreground">{t('languagePicker.quick')}</span>
        {(['en', 'am'] as const).map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={chosen?.lang === code}
            onClick={() => pick({ lang: code, country: code === 'am' ? 'ET' : (viewer?.langs.some((l) => l.replace('~', '') === 'en') ? viewer.code : data.languages.en.mainCountry ?? 'US') })}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${chosen?.lang === code ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-secondary'}`}
          >
            {data.languages[code].native}
          </button>
        ))}
      </div>

      {askLocation && (
        <div className="border-b border-border px-3 py-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold"><MapPin className="h-4 w-4 text-primary" aria-hidden />{t('languagePicker.locationTitle')}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('languagePicker.locationBody')}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={locate} disabled={locating} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              {locating && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              {locating ? t('languagePicker.locating') : t('languagePicker.useLocation')}
            </button>
            <button type="button" onClick={() => { declineLocation(); setAskLocation(false); }} className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {t('languagePicker.notNow')}
            </button>
          </div>
        </div>
      )}
      {!askLocation && locating && (
        <p role="status" className="flex items-center gap-1.5 border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {t('languagePicker.locating')}
        </p>
      )}
      {failure && (
        <div role="status" className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <p>{t(`languagePicker.locationFailed.${failure === 'lookup' || failure === 'unsupported' ? 'other' : failure}`)}</p>
          {failure !== 'denied' && failure !== 'unsupported' && (
            <button type="button" onClick={locate} className="mt-1 font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {t('languagePicker.tryAgain')}
            </button>
          )}
        </div>
      )}

      <CommandInput value={query} onValueChange={setQuery} placeholder={String(t('languagePicker.search'))} aria-label={String(t('languagePicker.search'))} />

      {/* By language | By country */}
      <div role="radiogroup" aria-label={String(t('languagePicker.browse'))} className="flex gap-1 px-2 pt-2">
        {(['language', 'country'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => { setMode(m); setOpenCountry(null); }}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${mode === m ? 'bg-primary-subtle text-primary' : 'text-muted-foreground hover:bg-secondary'}`}
          >
            {t(m === 'language' ? 'languagePicker.byLanguage' : 'languagePicker.byCountry')}
          </button>
        ))}
      </div>

      <CommandList className="max-h-none flex-1 overflow-y-auto">
        <CommandEmpty>{t('languagePicker.noResults')}</CommandEmpty>

        {openCountry ? (
          <>
            <CommandItem value="__back" onSelect={() => setOpenCountry(null)} className="gap-2 font-semibold text-primary">
              <ChevronLeft className="h-4 w-4" aria-hidden /> {t('languagePicker.allCountries')}
            </CommandItem>
            <CommandGroup heading={countryByCode(data, openCountry)?.name}>
              {countryRows.map((r) => row(r, 'country-langs'))}
            </CommandGroup>
          </>
        ) : (
          <>
            {!searching && suggested.yourArea.length > 0 && (
              <CommandGroup heading={String(t('languagePicker.yourArea', { country: viewer?.name ?? '' }))}>
                {suggested.yourArea.map((r) => row(r, 'area'))}
              </CommandGroup>
            )}
            {!searching && (
              <CommandGroup heading={String(t('languagePicker.global'))}>
                {suggested.global.map((r) => row(r, 'global'))}
              </CommandGroup>
            )}
            {mode === 'language' && (
              <CommandGroup heading={String(t('languagePicker.allLanguages'))}>
                {languageRows.map((r) => row(r, 'all'))}
              </CommandGroup>
            )}
            {mode === 'country' && (
              <CommandGroup heading={String(t('languagePicker.allCountriesHeading'))}>
                {countries.map((c) => (
                  <CommandItem key={c.code} value={`country-${c.code}`} onSelect={() => { setOpenCountry(c.code); setQuery(''); }} className="gap-2.5">
                    <Flag country={c.code} />
                    <span className="w-7 shrink-0 text-xs font-semibold text-muted-foreground">{c.code}</span>
                    <span className="min-w-0 flex-1 truncate">{c.name}{c.native ? <span className="text-muted-foreground"> · {c.native}</span> : null}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </>
        )}
      </CommandList>
    </Command>
  );
}

function Flag({ country }: { country: string }) {
  // Decorative: the country code and name are always shown next to it.
  return <Image src={flagSrc(country)} alt="" width={21} height={14} unoptimized loading="lazy" className="h-3.5 w-[21px] shrink-0 rounded-[2px] object-cover ring-1 ring-border" />;
}

function LanguageItem({ data, row, selected, onSelect }: { data: LanguageData; row: LanguageRow; selected: boolean; onSelect: () => void }) {
  const info = data.languages[row.lang];
  if (!info) return null;
  return (
    <CommandItem value={`lang-${row.lang}-${row.country}`} onSelect={onSelect} aria-selected={selected || undefined} className="gap-2.5">
      <Flag country={row.country} />
      <span className="w-7 shrink-0 text-xs font-semibold text-muted-foreground">{row.country}</span>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-semibold">{row.lang.toUpperCase()} ({info.short})</span>{' '}
        <span lang={row.lang}>{info.native}</span>
        {info.native !== info.name && <span className="sr-only">, {info.name}</span>}
      </span>
      {selected && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
    </CommandItem>
  );
}
