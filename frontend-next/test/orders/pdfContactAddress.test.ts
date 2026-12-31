/**
 * The PDFs a customer keeps (order invoice, plan receipt) give the address the
 * team reads. They used to print one that is not used anywhere on the site.
 */
import { beforeEach, expect, it, vi } from 'vitest';
import { CONTACT_EMAIL } from '@/lib/legalIdentity';
import type { SubscriptionReceipt } from '@/lib/etbBilling';

const written = vi.hoisted(() => [] as string[]);
vi.mock('jspdf', () => ({
  jsPDF: function jsPDF() {
    return new Proxy({}, {
      get: (_target, method) => (value: unknown) => {
        if (method === 'text') written.push(...[value].flat().map(String));
        return method === 'splitTextToSize' ? [String(value)] : undefined;
      },
    });
  },
}));

import { generateInvoice } from '@/lib/generateInvoice';
import { generateSubscriptionReceipt } from '@/lib/generateSubscriptionReceipt';

const emails = () => [...new Set(written.join('\n').match(/[\w.]+@[\w.]+\w/g))];

beforeEach(() => {
  written.length = 0;
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('no logo')));
});

it('prints the contact address on an order invoice', async () => {
  await generateInvoice({ id: 'order-123456', product_title: 'Coffee', quantity: 1, total_price: '100', currency: 'ETB', status: 'completed' });
  expect(emails()).toEqual([CONTACT_EMAIL]);
});

it('prints the contact address on a plan receipt', async () => {
  const receipt: SubscriptionReceipt = {
    receipt_number: 'R-1', business_name: 'Test Shop', business_id: null, plan: 'pro', tier: 'pro', kind: 'new' as SubscriptionReceipt['kind'], months: 1,
    amount: '100', currency: 'ETB', provider: 'chapa', provider_ref: 'ref', paid_at: '2026-12-31', period_start: '2026-12-31', period_end: '2027-01-31',
  };
  await generateSubscriptionReceipt(receipt);
  expect(emails()).toEqual([CONTACT_EMAIL]);
});
