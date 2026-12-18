'use strict';

/**
 * NB-306: seller-controlled text (product titles) is escaped in the order
 * confirmation email, and subject lines cannot carry header line breaks.
 */
const { escapeHtml, safeSubject, sendOrderConfirmation } = require('../utils/mailer');

describe('mailer escaping (NB-306)', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; jest.restoreAllMocks(); });

  test('escapeHtml escapes the five HTML characters', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  test('safeSubject removes line breaks and control characters', () => {
    expect(safeSubject('Order\r\nBcc: attacker@example.test')).toBe('Order Bcc: attacker@example.test');
    expect(safeSubject('x'.repeat(300))).toHaveLength(200);
  });

  test('the order confirmation shows a hostile product title as text', async () => {
    process.env.RESEND_API_KEY = 're_test_dummy';
    const sent = [];
    global.fetch = jest.fn(async (_url, init) => { sent.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }) }; });
    await sendOrderConfirmation('buyer@example.test', {
      product_title: '<img src=x onerror=alert(1)>\r\nBcc: x@example.test', quantity: 1, total_price: 10, currency: 'ETB',
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].html).not.toMatch(/<img src=x/);
    expect(sent[0].html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(sent[0].subject).not.toMatch(/[\r\n]/);
  });
});
