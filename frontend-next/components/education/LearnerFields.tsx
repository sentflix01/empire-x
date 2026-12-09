'use client';
/**
 * LearnerFields — "Who is this for?": me, or my child with a first name, an
 * optional age and the parent's consent (Education audit F-005; owner
 * decision 9 Dec 2026). Builder A. Only a first name and an age are asked;
 * medical or allergy notes are not collected.
 */
import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GUARDIAN_CONSENT } from '@/lib/education';

export interface Learner { forChild: boolean; name: string; age: string; consent: boolean }
export const NO_LEARNER: Learner = { forChild: false, name: '', age: '', consent: false };

interface Props { value: Learner; onChange: (v: Learner) => void; idPrefix: string; childOnly?: boolean }

export default function LearnerFields({ value, onChange, idPrefix, childOnly = false }: Props) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const forChild = childOnly || value.forChild;
  return (
    <fieldset className="space-y-2" data-testid="learner-fields">
      <legend className="text-sm font-medium">Who is this for?</legend>
      {childOnly ? (
        <p className="text-sm text-muted-foreground">This class is for children: a parent or guardian enrols them.</p>
      ) : (
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name={id('who')} checked={!value.forChild} onChange={() => onChange({ ...value, forChild: false })} /> For me</label>
          <label className="flex items-center gap-2"><input type="radio" name={id('who')} checked={value.forChild} onChange={() => onChange({ ...value, forChild: true })} /> For my child</label>
        </div>
      )}
      {forChild && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2 space-y-1">
              <Label htmlFor={id('child-name')}>Child&apos;s first name</Label>
              <Input id={id('child-name')} value={value.name} maxLength={60} autoComplete="off" onChange={(e) => onChange({ ...value, forChild: true, name: e.target.value })} className="h-11" />
            </div>
            <div className="space-y-1">
              <Label htmlFor={id('child-age')}>Age (optional)</Label>
              <Input id={id('child-age')} value={value.age} maxLength={20} inputMode="numeric" onChange={(e) => onChange({ ...value, forChild: true, age: e.target.value })} className="h-11" />
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={value.consent} onChange={(e) => onChange({ ...value, forChild: true, consent: e.target.checked })} />
            <span>{GUARDIAN_CONSENT}</span>
          </label>
          <p className="text-xs text-muted-foreground">Please do not add medical or allergy details here; tell the school directly.</p>
        </>
      )}
    </fieldset>
  );
}
