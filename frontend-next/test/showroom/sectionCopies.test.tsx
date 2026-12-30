/** Using a section more than once (design options, step 3; DECISIONS 2026-12-30). */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@/lib/i18n';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (route: string, fallback = true) => (route === 'section-copies' ? flag.on : fallback) }));

import SectionsPanel from '@/components/showroom/studio/SectionsPanel';
import BuilderForm from '@/components/showroom/BuilderForm';
import { getSectionType } from '@/lib/builderSections';
import { fieldRule } from '@/lib/builderFieldRules';
import { inlineTextFields } from '@/lib/inlineTextFields';
import { REPEATABLE_SECTIONS, keysFor, sectionToOffer, studioData, withoutSection } from '@/lib/sectionCopies';
import { findSamplePhotos } from '@/lib/samplePhotos';
import { findSampleText } from '@/lib/sampleText';
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';
import { parseShowroomSections, serializeShowroomSections } from '@/lib/showroomSectionsCodec';

const stored = [
  { type: 'hero', title: 'Selam' },
  { type: 'gallery', galleryTitle: 'Our shop', galleryImages: [{ url: 'https://cdn.test/a.jpg' }] },
  { type: 'about', aboutTitle: 'About' },
  { type: 'gallery', copy: 2, galleryTitle: 'Our work', galleryImages: [{ url: 'https://cdn.test/b.jpg' }], bg: 'sand', look: 'list' },
];
beforeEach(() => { flag.on = true; });

describe('saving', () => {
  it('keeps the words, background and layout of each use apart', () => {
    const { keys, fields } = parseShowroomSections(JSON.stringify(stored));
    expect(keys).toEqual(['hero', 'gallery', 'about', 'gallery~2']);
    expect(fields).toMatchObject({ galleryTitle: 'Our shop', 'galleryTitle~2': 'Our work', 'gallery~2.bg': 'sand', 'gallery~2.look': 'list' });
    expect(serializeShowroomSections(keys, fields)).toEqual(stored);
  });

  it('a copy moved above the first keeps its number; missing, repeated and wrong numbers get a free one', () => {
    const { keys, fields } = parseShowroomSections([stored[3], stored[1]]);
    expect(keys).toEqual(['gallery~2', 'gallery']);
    expect(serializeShowroomSections(keys, fields)).toEqual([stored[3], stored[1]]);
    expect(keysFor([{ type: 'faq' }, { type: 'faq' }, { type: 'faq', copy: 2 }, { type: 'faq', copy: 99 }])).toEqual(['faq', 'faq~3', 'faq~2', 'faq~4']);
    expect(keysFor([{ type: 'hero' }, { type: 'faq', copy: 2 }, { type: 'faq', copy: 2 }])).toEqual(['hero', 'faq~2', 'faq']);
  });
});

describe('the rules', () => {
  it('a copy has its own fields, the same checks, and needs Premium', () => {
    expect(getSectionType('gallery~2')).toMatchObject({ key: 'gallery~2', label: 'Photos 2', tier: 'premium' });
    expect(getSectionType('gallery~2')).toBe(getSectionType('gallery~2'));
    expect(getSectionType('gallery~2')!.fields.map((f) => f.key)).toEqual(getSectionType('gallery')!.fields.map((f) => `${f.key}~2`));
    expect([getSectionType('hero~2'), getSectionType('gallery~9')]).toEqual([undefined, undefined]);
    expect(fieldRule('vidUrl~2', 'YouTube link')).toEqual(fieldRule('vidUrl', 'YouTube link'));
    expect(getSectionPlanRequirement(['hero', 'gallery', 'gallery~2']).tier).toBe('premium');
    expect(getSectionPlanRequirement(['hero', 'gallery']).tier).toBe('freemium');
  });

  it('offers the next copy up to five, only for types that can repeat', () => {
    expect(sectionToOffer(['hero'], 'gallery', true)).toBe('gallery');
    expect(sectionToOffer(['gallery', 'gallery~3'], 'gallery', true)).toBe('gallery~2');
    expect(sectionToOffer(['gallery'], 'gallery', false)).toBeNull();
    expect(sectionToOffer(['gallery', 'gallery~2', 'gallery~3', 'gallery~4', 'gallery~5'], 'gallery', true)).toBeNull();
    expect(sectionToOffer(['hero', 'loyalty_card'], 'loyalty_card', true)).toBeNull();
    for (const type of REPEATABLE_SECTIONS) expect([type, Boolean(getSectionType(type))]).toEqual([type, true]);
  });

  it('removing the first use gives its place to the copy, and nothing is lost', () => {
    const { keys, fields } = parseShowroomSections(stored);
    const names = getSectionType('gallery')!.fields.map((f) => f.key);
    const left = withoutSection(keys, fields, 'gallery', names);
    expect(left.active).toEqual(['hero', 'about', 'gallery']);
    expect(left.fields).toMatchObject({ galleryTitle: 'Our work', 'gallery.bg': 'sand', 'galleryTitle~2': 'Our shop' });
    expect(getSectionPlanRequirement(left.active, null, left.fields).tier).toBe('freemium');
    expect(withoutSection(keys, fields, 'gallery~2', names)).toEqual({ active: ['hero', 'gallery', 'about'], fields });
  });

  it('the page finds the words of a copy under its own names', () => {
    const data = studioData('gallery~2', stored[3]);
    expect(studioData('gallery~2', stored[3])).toBe(data);
    expect(inlineTextFields('gallery~2', data).map((f) => [f.key, f.value])).toEqual([['galleryTitle~2', 'Our work']]);
    expect(studioData('gallery', stored[1])).toBe(stored[1]);
  });
});

it('the publish messages name the copy that still has an example', () => {
  const photo = 'https://images.unsplash.com/photo-1?nb-sample=1';
  const page = [{ type: 'gallery', galleryTitle: 'Mine' }, { type: 'gallery', copy: 2, galleryTitle: 'Add your photos', galleryImages: [{ url: photo }] }];
  expect(findSampleText(page, new Set(['Add your photos'])).map((h) => h.section)).toEqual(['Photos 2']);
  expect(findSamplePhotos(page)).toEqual(['Photos 2']);
});

describe('Studio', () => {
  const panel = (active: string[], onToggle = vi.fn()) => {
    render(<SectionsPanel activeSections={active} onToggle={onToggle} onMove={vi.fn()} completion={0} plan={{ label: 'Free', price: 0, tier: 'freemium' }} />);
    return onToggle;
  };

  it('offers a second use in the Sections list, marked Premium', () => {
    const onToggle = panel(['hero', 'gallery']);
    fireEvent.click(screen.getByRole('button', { name: 'Add Photos 2 Premium' }));
    expect(onToggle).toHaveBeenCalledWith('gallery~2');
  });

  it('shows both uses by name, and offers no more while the switch is off', () => {
    flag.on = false;
    panel(['hero', 'gallery', 'gallery~2']);
    const onPage = screen.getByRole('region', { name: 'On your page' });
    expect(within(onPage).getByText('Photos')).toBeTruthy();
    expect(within(onPage).getByText('Photos 2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Add Photos/ })).toBeNull();
  });

  it('the form writes to the fields of the copy only', () => {
    const { keys, fields } = parseShowroomSections(stored);
    const onChange = vi.fn();
    render(<BuilderForm activeSections={keys} formData={fields} onChange={onChange} />);
    fireEvent.change(screen.getByDisplayValue('Our work'), { target: { value: 'Weddings' } });
    expect(onChange).toHaveBeenCalledWith('galleryTitle~2', 'Weddings');
    fireEvent.click(within(document.getElementById('builder-section-gallery~2')!).getByRole('radio', { name: 'Blue' }));
    expect(onChange).toHaveBeenLastCalledWith('gallery~2.bg', 'blue');
  });
});
