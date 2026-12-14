'use client';
/**
 * Farm details in the booking sheet and the quote form (Agriculture & Farming
 * audit F-006, F-007, F-010, F-011; owner decisions 10 Dec 2026). Builder A.
 *   - VetVisitFields: which animals, how many, what is wrong, the area and a
 *     landmark, and "urgent" (Veterinary Services).
 *   - FieldFields: the crop, hectares and area (soil tests, advisers, ploughing,
 *     harvesting, irrigation).
 *   - ExportFields: the lot, quantity and unit, the country and port it goes
 *     to and the terms (coffee, flowers, spices, oilseeds, cooperatives).
 * Kept only for the job: no exact address, no ID numbers.
 */
import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ANIMALS, EXPORT_UNITS, INCOTERMS, type ExportQuote, type FieldFacts, type VetVisit } from '@/lib/agriculture';

const select = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm';

export function VetVisitFields({ value, onChange, idPrefix = 'vet' }: { value: VetVisit; onChange: (v: VetVisit) => void; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <fieldset className="space-y-3" data-testid="vet-fields">
      <legend className="text-sm font-medium">The animals and where they are</legend>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={id('animal')}>Animals</Label>
          <select id={id('animal')} value={value.animal} onChange={(e) => onChange({ ...value, animal: e.target.value })} className={select}>
            <option value="">Choose…</option>
            {ANIMALS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div><Label htmlFor={id('count')}>How many</Label><Input id={id('count')} type="number" inputMode="numeric" min={1} max={100000} value={value.count} onChange={(e) => onChange({ ...value, count: e.target.value })} className="mt-1 h-11" /></div>
      </div>
      <div><Label htmlFor={id('problem')}>What is wrong?</Label><textarea id={id('problem')} value={value.problem} maxLength={500} rows={2} placeholder="For example: two cows not eating, swollen neck, since yesterday" onChange={(e) => onChange({ ...value, problem: e.target.value })} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
      <div><Label htmlFor={id('area')}>Area, kebele or woreda</Label><Input id={id('area')} value={value.area} maxLength={120} placeholder="For example: Ada'a, Kebele 05" onChange={(e) => onChange({ ...value, area: e.target.value })} className="mt-1 h-11" /></div>
      <div><Label htmlFor={id('landmark')}>Landmark (optional)</Label><Input id={id('landmark')} value={value.landmark} maxLength={200} placeholder="For example: past the school, the green gate" onChange={(e) => onChange({ ...value, landmark: e.target.value })} className="mt-1 h-11" /></div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={value.urgent} onChange={(e) => onChange({ ...value, urgent: e.target.checked })} /> It is urgent</label>
      <p className="text-xs text-muted-foreground">For an emergency, call the vet as well.</p>
    </fieldset>
  );
}

export function FieldFields({ value, onChange, need, idPrefix = 'field' }: { value: FieldFacts; onChange: (f: FieldFacts) => void; need: 'visit' | 'work'; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <fieldset className="space-y-3" data-testid="field-fields">
      <legend className="text-sm font-medium">Your field</legend>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor={id('crop')}>{need === 'visit' ? 'Crop' : 'Crop (optional)'}</Label><Input id={id('crop')} value={value.crop} maxLength={80} placeholder="Teff, wheat, coffee…" onChange={(e) => onChange({ ...value, crop: e.target.value })} className="mt-1 h-11" /></div>
        <div><Label htmlFor={id('ha')}>{need === 'work' ? 'Hectares' : 'Hectares (optional)'}</Label><Input id={id('ha')} type="number" inputMode="decimal" min={0.01} step={0.01} value={value.hectares} onChange={(e) => onChange({ ...value, hectares: e.target.value })} className="mt-1 h-11" /></div>
      </div>
      <div><Label htmlFor={id('area')}>{need === 'work' ? 'Where: area, kebele or woreda' : 'Where (optional)'}</Label><Input id={id('area')} value={value.area} maxLength={120} placeholder="For example: Debre Zeit, Kebele 12" onChange={(e) => onChange({ ...value, area: e.target.value })} className="mt-1 h-11" /></div>
    </fieldset>
  );
}

export function ExportFields({ value, onChange, lots = [], idPrefix = 'export' }: { value: ExportQuote; onChange: (e: ExportQuote) => void; lots?: string[]; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const set = (k: keyof ExportQuote) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <fieldset className="space-y-3" data-testid="export-fields">
      <legend className="text-sm font-medium">What you want to buy and where it goes</legend>
      {lots.length > 0 && (
        <div>
          <Label htmlFor={id('lot')}>Lot (optional)</Label>
          <select id={id('lot')} value={value.lot} onChange={set('lot')} className={select}>
            <option value="">Any or not sure</option>
            {lots.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor={id('amount')}>Quantity</Label><Input id={id('amount')} type="number" inputMode="decimal" min={0.01} step={0.01} value={value.amount} onChange={set('amount')} className="mt-1 h-11" /></div>
        <div>
          <Label htmlFor={id('unit')}>Unit</Label>
          <select id={id('unit')} value={value.unit} onChange={set('unit')} className={select}>
            {EXPORT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div><Label htmlFor={id('country')}>Country it goes to</Label><Input id={id('country')} autoComplete="country-name" value={value.country} maxLength={80} onChange={set('country')} className="mt-1 h-11" /></div>
        <div><Label htmlFor={id('port')}>Port (optional)</Label><Input id={id('port')} value={value.port} maxLength={80} placeholder="Djibouti, Hamburg…" onChange={set('port')} className="mt-1 h-11" /></div>
      </div>
      <div>
        <Label htmlFor={id('incoterm')}>Terms (optional)</Label>
        <select id={id('incoterm')} value={value.incoterm} onChange={set('incoterm')} className={select}>
          <option value="">Not sure yet</option>
          {INCOTERMS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
