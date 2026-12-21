/**
 * Heavy libraries stay out of the pages' first download (audit NB-335):
 * jspdf is imported inside the PDF functions, recharts only in the admin chart
 * module that views/Admin.tsx loads with next/dynamic, and the feed card loads
 * the profile overlay on demand.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const staticImport = (src: string, mod: string) => new RegExp(`^import\\s+(?!type\\b)[^;]*from\\s+['"]${mod}['"]`, 'm').test(src);

describe('static imports of heavy libraries', () => {
  it('jspdf is never imported statically', () => {
    for (const file of ['lib/generateInvoice.ts', 'lib/generateSubscriptionReceipt.ts']) {
      expect(staticImport(read(file), 'jspdf')).toBe(false);
      expect(read(file)).toContain("await import('jspdf')");
    }
  });

  it('the admin view loads recharts through next/dynamic', () => {
    const admin = read('views/Admin.tsx');
    expect(staticImport(admin, 'recharts')).toBe(false);
    expect(admin).toContain("import('@/components/admin/AdminCharts')");
  });

  it('the feed card loads the profile overlay on demand', () => {
    const card = read('components/feed/PostCard.tsx');
    expect(staticImport(card, '@/components/profile/ProfilePeek')).toBe(false);
    expect(card).toContain("dynamic(() => import('@/components/profile/ProfilePeek')");
  });
});

const save = vi.fn();
vi.mock('jspdf', () => {
  class FakePdf {
    constructor(public opts: unknown) {}
    save = save;
  }
  // Every drawing method is a no-op that returns the document.
  return { jsPDF: new Proxy(FakePdf, {
    construct(target, args) {
      const doc = new target(args[0]) as unknown as Record<string, unknown>;
      return new Proxy(doc, { get: (t, k) => (k in t ? t[k as string] : (k === 'internal'
        ? { pageSize: { getWidth: () => 210, getHeight: () => 297 } }
        : k === 'splitTextToSize' ? (text: string) => [text]
        : k === 'getTextWidth' ? () => 10
        : k === 'getNumberOfPages' ? () => 1
        : () => doc)) });
    },
  }) };
});

describe('generateSubscriptionReceipt', () => {
  it('loads jspdf when called and saves the PDF', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { generateSubscriptionReceipt } = await import('@/lib/generateSubscriptionReceipt');
    await generateSubscriptionReceipt({
      receipt_number: 'R-1', business_name: 'Abebe Coffee', business_id: null, plan: 'Pro', tier: 'pro', kind: 'new',
      months: 1, amount: '500.00', currency: 'ETB', provider: 'chapa', provider_ref: 'ref', paid_at: '2026-12-01T00:00:00Z',
      period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z',
    });
    expect(save).toHaveBeenCalledWith('nodbusiness-receipt-R-1.pdf');
    vi.unstubAllGlobals();
  });
});
