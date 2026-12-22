/**
 * What is left, field by field (Step 13, part 3; flag studio_show_problems):
 * the finder agrees with what Publish refuses, on every template, and the
 * "% filled" list opens the field that was picked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getSectionType } from '@/lib/builderSections';
import { findSamplePhotos } from '@/lib/samplePhotos';
import { allSampleText, collectSampleText, findSampleText } from '@/lib/sampleText';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import { findSamplePlaceholders, getShowroomTemplateSamples, samplePlaceholderKeys } from '@/lib/showroomTemplateSamples';
import { emptyFields, filledShare, publishStops, todoFieldId } from '@/lib/studioTodo';
import LeftToDo from '@/components/showroom/studio/LeftToDo';

const stops = (sections: string[], data: Record<string, unknown>, hiddenItemFields?: Set<string>) => publishStops(sections, data, {
  isExample: (v) => [...collectSampleText(v)].some((x) => allSampleText().has(x)), sampleContact: samplePlaceholderKeys(data), hiddenItemFields,
});

describe('publishStops', () => {
  it('finds a place for everything Publish refuses, on every template', () => {
    const missed: string[] = [];
    let checked = 0;
    for (const cat of BUSINESS_TAXONOMY) for (const sub of cat.subcategories) for (const type of sub.types) {
      for (const sample of getShowroomTemplateSamples(type, cat.name, {})) {
        checked++;
        const sections = sample.activeSections as string[];
        const data = sample.formData as Record<string, unknown>;
        const saved = serializeShowroomSections(sections, data);
        const onPage = new Set(sections.flatMap((k) => getSectionType(k)?.fields.map((f) => f.key) ?? []));
        const kinds = new Set(stops(sections, data).map((s) => s.kind));
        const want: Array<[string, boolean]> = [
          ['photo', findSamplePhotos(saved).length > 0],
          ['example', findSampleText(saved, allSampleText()).length > 0],
          ['contact', findSamplePlaceholders(Object.fromEntries(Object.entries(data).filter(([k]) => onPage.has(k)))).length > 0],
        ];
        for (const [kind, refused] of want) if (refused !== kinds.has(kind as never)) missed.push(`${type}: ${kind}`);
      }
    }
    expect(checked).toBeGreaterThanOrEqual(300);
    expect(missed).toEqual([]);
  });

  it('gives the entry and the field inside a list, and the id the form uses', () => {
    const text = [...allSampleText()].find((x) => /price/i.test(x))!;
    const found = stops(['items'], { items: [{ name: 'Tea', price: '20' }, { name: 'Coffee', price: text }] });
    expect(found).toEqual([{ kind: 'example', section: 'items', field: 'items', index: 1, sub: 'price' }]);
    expect(todoFieldId(found[0])).toBe('items-1-price');
    expect(todoFieldId({ section: 'hero', field: 'title' })).toBe('builder-hero-title');
    expect(stops(['items'], { items: [{ price: text }] }, new Set(['items.items.price']))).toEqual([]);
  });

  it('covers a missing name, unset hours and a wrong link', () => {
    expect(stops(['hero', 'hours', 'contact'], { title: ' ', email: 'not-an-email' }).map((s) => `${s.kind}:${s.field}`))
      .toEqual(['name:title', 'hours:openingHours', 'wrong:email']);
  });
});

describe('the "% filled" score', () => {
  it('counts only what an owner can fill in, so 100% can be reached and matches the list', () => {
    const data: Record<string, unknown> = {};
    for (const f of getSectionType('hero')!.fields) if (!['hidden', 'toggle'].includes(f.type)) data[f.key] = 'x';
    expect(filledShare(['hero'], data)).toBe(100);
    expect(emptyFields(['hero'], data)).toEqual([]);
    delete data.subtitle;
    expect(filledShare(['hero'], data)).toBeLessThan(100);
    expect(emptyFields(['hero'], data)).toEqual([{ kind: 'empty', section: 'hero', field: 'subtitle' }]);
    expect(filledShare([], {})).toBe(0);
  });
});

describe('LeftToDo', () => {
  const read = vi.fn();
  const onOpen = vi.fn();
  beforeEach(() => { read.mockReset(); onOpen.mockReset(); });

  it('lists what stops publishing first, then empty fields; a row opens its field and closes the list', () => {
    const stop = { kind: 'photo' as const, section: 'items', field: 'items', index: 0, sub: 'image' };
    read.mockReturnValue({ stops: [stop], empty: [{ kind: 'empty', section: 'hero', field: 'subtitle' }], formData: { items: [{ name: 'Tea' }] } });
    render(<LeftToDo label="5 sections · 74% filled" read={read} onOpen={onOpen} />);
    expect(read).not.toHaveBeenCalled(); // worked out only when asked
    const trigger = screen.getByRole('button', { name: /74% filled.*See what is left/ });
    fireEvent.click(trigger);
    const list = screen.getByRole('dialog', { name: 'See what is left' });
    expect(within(list).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Before you can publish (1)', 'Still empty, fill in if it helps (1)']);
    const rows = within(list).getAllByRole('button');
    expect(rows[0]).toHaveTextContent(/^Tea: .*replace or remove the sample photo$/);
    fireEvent.click(rows[0]);
    expect(onOpen).toHaveBeenCalledWith(stop, trigger);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when nothing is left', () => {
    read.mockReturnValue({ stops: [], empty: [], formData: {} });
    render(<LeftToDo label="100%" read={read} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Everything is filled in.')).toBeInTheDocument();
  });
});
