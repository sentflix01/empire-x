/** When ETB billing turns on, and how Chapa webhooks are authenticated. */
import crypto from 'crypto';
import { isChapaConfigured, isChapaSandbox, isValidWebhookSignature } from '../lib/chapaClient';

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe('isChapaConfigured', () => {
  it('needs both the secret key and the webhook secret for real use', () => {
    process.env.CHAPA_SECRET_KEY = 'CHASECK_TEST-abc';
    delete process.env.CHAPA_WEBHOOK_SECRET;
    expect(isChapaConfigured()).toBe(false);
    process.env.CHAPA_WEBHOOK_SECRET = 'hash';
    expect(isChapaConfigured()).toBe(true);
  });

  it('allows the sandbox everywhere except production', () => {
    process.env.CHAPA_SECRET_KEY = 'SANDBOX';
    process.env.NODE_ENV = 'test';
    expect(isChapaSandbox()).toBe(true);
    expect(isChapaConfigured()).toBe(true);
    process.env.NODE_ENV = 'production';
    expect(isChapaSandbox()).toBe(false);
    expect(isChapaConfigured()).toBe(false);
  });
});

describe('isValidWebhookSignature', () => {
  const body = '{"tx_ref":"nbsub-1","status":"success"}';
  const sig = (secret: string) => crypto.createHmac('sha256', secret).update(body).digest('hex');

  it('accepts the HMAC of the raw body in either header', () => {
    process.env.CHAPA_WEBHOOK_SECRET = 'hash';
    expect(isValidWebhookSignature(body, { 'x-chapa-signature': sig('hash') })).toBe(true);
    expect(isValidWebhookSignature(Buffer.from(body), { 'chapa-signature': sig('hash') })).toBe(true);
  });

  it('rejects other secrets, other bodies and missing configuration', () => {
    process.env.CHAPA_WEBHOOK_SECRET = 'hash';
    expect(isValidWebhookSignature(body, { 'x-chapa-signature': sig('other') })).toBe(false);
    expect(isValidWebhookSignature(`${body} `, { 'x-chapa-signature': sig('hash') })).toBe(false);
    expect(isValidWebhookSignature(body, {})).toBe(false);
    delete process.env.CHAPA_WEBHOOK_SECRET;
    expect(isValidWebhookSignature(body, { 'x-chapa-signature': sig('hash') })).toBe(false);
  });
});

describe('isChapaTestMode', () => {
  it('is on for test keys and the sandbox, off for live keys', async () => {
    const { isChapaTestMode } = await import('../lib/chapaClient');
    process.env.CHAPA_SECRET_KEY = 'CHASECK_TEST-abc';
    expect(isChapaTestMode()).toBe(true);
    process.env.CHAPA_SECRET_KEY = 'SANDBOX';
    expect(isChapaTestMode()).toBe(true);
    process.env.CHAPA_SECRET_KEY = 'CHASECK-live';
    expect(isChapaTestMode()).toBe(false);
    delete process.env.CHAPA_SECRET_KEY;
    expect(isChapaTestMode()).toBe(false);
  });
});

// Audit NB-046: every Chapa call has a timeout; only verify is retried, once.
describe('Chapa network calls', () => {
  const realFetch = global.fetch;
  const answer = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;
  const paid = { status: 'success', data: { status: 'success', amount: '500', currency: 'ETB', reference: 'APx1' } };
  const checkout = { txRef: 'nbsub-2', amount: 500, currency: 'ETB' as const, title: 't', description: 'd', callbackUrl: 'https://a.test/c', returnUrl: 'https://a.test/r' };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.CHAPA_SECRET_KEY = 'CHASECK_TEST-abc';
    process.env.NODE_ENV = 'test';
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => { global.fetch = realFetch; });

  it('sends a timeout signal with verify and initialize', async () => {
    const { verifyTransaction, initializeCheckout } = await import('../lib/chapaClient');
    fetchMock.mockResolvedValueOnce(answer(200, paid));
    await verifyTransaction('nbsub-1');
    fetchMock.mockResolvedValueOnce(answer(200, { status: 'success', data: { checkout_url: 'https://checkout.chapa.co/x' } }));
    await initializeCheckout(checkout);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
  });

  it('retries verify once after a network error or timeout', async () => {
    const { verifyTransaction } = await import('../lib/chapaClient');
    fetchMock.mockRejectedValueOnce(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }));
    fetchMock.mockResolvedValueOnce(answer(200, paid));
    await expect(verifyTransaction('nbsub-1')).resolves.toMatchObject({ paid: true, amount: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries verify once after a 5xx or 429, then reports it unpaid', async () => {
    const { verifyTransaction } = await import('../lib/chapaClient');
    fetchMock.mockResolvedValueOnce(answer(503, {})).mockResolvedValueOnce(answer(200, paid));
    await expect(verifyTransaction('nbsub-1')).resolves.toMatchObject({ paid: true });
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(answer(429, {}));
    await expect(verifyTransaction('nbsub-1')).resolves.toMatchObject({ paid: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws when the retry fails too, and makes no third call', async () => {
    const { verifyTransaction } = await import('../lib/chapaClient');
    fetchMock.mockResolvedValueOnce(answer(502, {})).mockRejectedValueOnce(new Error('ECONNRESET'));
    await expect(verifyTransaction('nbsub-1')).rejects.toThrow('ECONNRESET');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry a definite answer (404) from verify', async () => {
    const { verifyTransaction } = await import('../lib/chapaClient');
    fetchMock.mockResolvedValueOnce(answer(404, { status: 'failed', data: null }));
    await expect(verifyTransaction('nbsub-1')).resolves.toMatchObject({ paid: false, status: 'not_found' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('never retries initialize', async () => {
    const { initializeCheckout } = await import('../lib/chapaClient');
    fetchMock.mockRejectedValueOnce(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    await expect(initializeCheckout(checkout)).rejects.toThrow('timeout');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
