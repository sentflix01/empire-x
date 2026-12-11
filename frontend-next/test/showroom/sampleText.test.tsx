/**
 * Template fill-in text ("Add who issued it") is example text (300-type build
 * run, 11 Dec 2026): Studio marks it in the form and does not publish while
 * any is left, so a customer never sees a team member called "Add a name" or
 * orders a class at "Add the price".
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));

import { allSampleText, collectSampleText, findSampleText, groupFieldKeys, sampleTextMessage } from '@/lib/sampleText';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import BuilderForm, { singular } from '@/components/showroom/BuilderForm';

const ALL = BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types.map((t) => [c.name, t] as const)));

describe('template fill-in text', () => {
  it('collects every instruction in all 600 samples', () => {
    const all = allSampleText();
    expect(all.size).toBeGreaterThan(500);
    expect(all.has('Add who issued it')).toBe(true);
    expect(all.has('Add a name')).toBe(true);
  });

  it('stops publishing a sample as it comes, and lets it through once filled in or deleted', () => {
    const all = allSampleText();
    let withText = 0;
    for (const [cat, type] of ALL) {
      for (const sample of getShowroomTemplateSamples(type, cat)) {
        const sections = serializeShowroomSections(sample.activeSections, sample.formData);
        const hits = findSampleText(sections, all);
        if (collectSampleText(sections).size) { expect(hits.length).toBeGreaterThan(0); withText++; }
        // What the owner does: write their own words in every example field.
        const own = JSON.parse(JSON.stringify(sections), (_k, v) => (typeof v === 'string' && all.has(v.trim()) ? 'Our own words' : v));
        expect(findSampleText(own, all)).toEqual([]);
      }
    }
    expect(withText).toBeGreaterThan(500);
  });

  it('does not mistake an owner\'s own "Add …" wording for example text', () => {
    const sections = [{ type: 'menu', dishes: [{ name: 'Add an extra shot', price: '30 ETB' }] }, { type: 'about', aboutDesc: 'Add colour to your home.' }];
    expect(findSampleText(sections, allSampleText())).toEqual([]);
  });

  it('does not check list-item fields the owner cannot see while their fold-out is switched off', () => {
    const lot = groupFieldKeys(['lot']);
    expect(lot.has('items.items.grade')).toBe(true);
    expect([...lot].filter((k) => k.endsWith('.grade'))).toEqual(['items.items.grade']);
    const sections = [{ type: 'items', items: [{ name: 'Yirgacheffe grade 1', price: '900 ETB', grade: 'Add the grade' }] }];
    expect(findSampleText(sections, allSampleText())).toHaveLength(1);
    expect(findSampleText(sections, allSampleText(), lot)).toEqual([]);
  });

  it('also knows the generic samples used when a category\'s starter content is switched off', () => {
    const generic = collectSampleText(getShowroomTemplateSamples('Law Firm', 'Professional Services', { professionalStarter: false }).map((x) => x.formData));
    for (const t of generic) expect(allSampleText().has(t)).toBe(true);
  });

  it('names the sections and gives one example', () => {
    const msg = sampleTextMessage([{ section: 'Licences & certificates', text: 'Add who issued it' }, { section: 'Our team', text: 'Add a name' }]);
    expect(msg).toContain('“Add who issued it”');
    expect(msg).toContain('Licences & certificates, Our team');
    expect(sampleTextMessage(Array.from({ length: 6 }, (_, i) => ({ section: `S${i}`, text: 'Add a name' })))).toContain('and 2 more');
  });

  it('marks example text in the Studio form, and not the owner\'s own words', () => {
    // Studio marks with the same list Publish checks, so a blocked field is always marked (review: edit links carry no template).
    const marks = allSampleText();
    expect(marks.has('Add a name')).toBe(true);
    const { rerender } = render(<BuilderForm activeSections={['team']} formData={{ members: [{ name: 'Add a name', role: 'Partner' }] }} onChange={() => {}} sampleText={marks} />);
    expect(screen.getAllByTestId('sample-text')).toHaveLength(1);
    rerender(<BuilderForm activeSections={['team']} formData={{ members: [{ name: 'Selam Bekele', role: 'Partner' }] }} onChange={() => {}} sampleText={marks} />);
    expect(screen.queryByTestId('sample-text')).toBeNull();
  });

  it('keeps the template data out of public pages', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const users: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name) && fs.readFileSync(p, 'utf8').includes('lib/sampleText')) users.push(p);
      }
    };
    ['app', 'components', 'views', 'lib'].forEach(walk);
    expect(users).toEqual(['views/ShowroomCreate.tsx']);
  });
});

describe('"Add …" button names', () => {
  it.each([['Dishes', 'Dish'], ['Classes', 'Class'], ['Branches', 'Branch'], ['Services', 'Service'], ['Boxes', 'Box'], ['Categories', 'Category'], ['Packages', 'Package'], ['Items', 'Item'], ['People', 'Person']])('%s → %s', (plural, one) => {
    expect(singular(plural)).toBe(one);
  });
});
