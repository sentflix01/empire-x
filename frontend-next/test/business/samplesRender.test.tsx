/**
 * All 600 sample templates (300 types, Starter and Premium): every section
 * they turn on renders on the published site without a crash, a React error,
 * or a leftover "undefined", "null", "NaN" or "[object Object]".
 */
import { it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
const productsApi = vi.hoisted(() => ({ filterPage: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: productsApi } }));
vi.mock('@/components/ui/BookmarkButton', () => ({ default: ({ targetId }: { targetId: string }) => <button type="button">Save {targetId}</button> }));
const upload = vi.hoisted(() => ({ uploadFile: vi.fn() }));
vi.mock('@/lib/uploadFile', () => upload);

import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import SectionRenderer from '@/components/showroom/SectionRenderer';
const product = { id: 'p1', title: 'Injera pack', price: 80, currency: 'ETB', stock: 4, category: 'Bread', images: '[]' };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset(); productsApi.filterPage.mockReset(); upload.uploadFile.mockReset();
  http.get.mockImplementation(async (url: string) => url.includes('checkout-info')
    ? { data: { payment_accounts: [{ id: 'a1', method: 'bank', provider_name: 'CBE', account_name: 'Selam Bakery', account_number: '1000123456789' }] } }
    : url.endsWith('/gift-offers')
      ? { data: { enabled: true, offers: [{ id: 'g1', kind: 'gift_card', name: 'Bread card', price: 500, currency: 'ETB', value: 500, visits: null, valid_days: 365, active: true }] } }
      : { data: { available: false } });
  productsApi.filterPage.mockResolvedValue({ items: [product], nextCursor: null });
});
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';

it('every section of every sample template renders without errors or leftover values', () => {
  const problems: string[] = [];
  const errors: string[] = [];
  const spy = vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map(String).join(' ').slice(0, 200)); });
  try {
    for (const c of BUSINESS_TAXONOMY) for (const t of c.subcategories.flatMap((s) => s.types)) {
      for (const x of getShowroomTemplateSamples(t, c.name)) {
        const sections = serializeShowroomSections(x.activeSections, x.formData) as Array<Record<string, any>>;
        sections.forEach((section, i) => {
          const where = `${c.name} / ${t} / ${x.id} / ${section.type}`;
          errors.length = 0;
          try {
            const { container, unmount } = render(<SectionRenderer section={section} sectionIndex={i} products={[]} onBuy={() => {}} onGetQuote={() => {}}
              profile={{ business_name: t, business_type: t } as never} showroomId="site-1" businessId="biz-1" ctaTarget="#section-contact" preview />);
            const text = container.textContent ?? '';
            if (/\bundefined\b|\[object Object\]|\bNaN\b|\bnull\b/.test(text)) problems.push(`${where}: leftover value`);
            unmount();
          } catch (e) { problems.push(`${where}: ${String(e).slice(0, 200)}`); }
          errors.forEach((e) => problems.push(`${where}: ${e}`));
        });
      }
    }
  } finally { spy.mockRestore(); }
  expect(problems).toEqual([]);
}, 300_000);
