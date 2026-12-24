/**
 * Every email follows one rule: Resend only when its key is set (falling back
 * to SMTP if Resend fails), otherwise SMTP. A leftover or broken Resend key
 * must never stop login codes.
 */
const sendMail = jest.fn().mockResolvedValue({});
const createTransport = jest.fn(() => ({ sendMail }));
jest.mock('nodemailer', () => ({ __esModule: true, default: { createTransport: (...a: unknown[]) => (createTransport as jest.Mock)(...a) }, createTransport: (...a: unknown[]) => (createTransport as jest.Mock)(...a) }));
jest.mock('../lib/logger', () => ({ __esModule: true, default: { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }));

import { sendCustomEmail, sendOtpEmail } from '../utils/mailer';

const ENV = { ...process.env };
const fetchMock = jest.fn();

beforeEach(() => {
  process.env = { ...ENV, NODE_ENV: 'production', EMAIL_FROM: 'NodBusiness <nodbusinesses@gmail.com>' };
  delete process.env.RESEND_API_KEY;
  delete process.env.SMTP_HOST; delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  sendMail.mockClear();
  fetchMock.mockReset();
  (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
});
afterAll(() => { process.env = ENV; });

const smtp = () => Object.assign(process.env, { SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'nodbusinesses@gmail.com', SMTP_PASS: 'app-password' });

describe('email provider rule', () => {
  it('without a Resend key, codes and digests go straight to SMTP (Resend never called)', async () => {
    smtp();
    await sendOtpEmail('user@example.test', '123456');
    await sendCustomEmail('owner@example.test', 'Weekly digest', '<p>hi</p>');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sendMail).toHaveBeenCalledTimes(2);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: 'user@example.test', from: 'NodBusiness <nodbusinesses@gmail.com>' });
  });

  it('a failing Resend key falls back to SMTP for login codes too', async () => {
    smtp();
    process.env.RESEND_API_KEY = 're_broken';
    fetchMock.mockResolvedValue({ ok: false, statusText: 'Unauthorized', json: async () => ({ message: 'API key is invalid' }) });
    await sendOtpEmail('user@example.test', '123456');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('a working Resend key sends through Resend only', async () => {
    smtp();
    process.env.RESEND_API_KEY = 're_ok';
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'e1' }) });
    await sendCustomEmail('owner@example.test', 'Hi', '<p>hi</p>');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('Resend failing with no SMTP set reports the Resend error', async () => {
    process.env.RESEND_API_KEY = 're_broken';
    fetchMock.mockResolvedValue({ ok: false, statusText: 'Unauthorized', json: async () => ({ message: 'API key is invalid' }) });
    await expect(sendCustomEmail('owner@example.test', 'Hi', '<p>hi</p>')).rejects.toThrow('API key is invalid');
  });

  it('no provider at all in production is an error, not a silent drop', async () => {
    await expect(sendCustomEmail('owner@example.test', 'Hi', '<p>hi</p>')).rejects.toThrow(/not configured/);
  });

  // NB-312: a slow provider must not hold a sign-in request open.
  it('reuses one pooled SMTP connection with timeouts, and gives Resend a time limit', async () => {
    smtp();
    process.env.SMTP_PORT = '2525'; // new settings: one new transport, then reused
    createTransport.mockClear();
    await sendOtpEmail('a@example.test', '111111');
    await sendOtpEmail('b@example.test', '222222');
    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(createTransport.mock.calls[0]).toEqual([expect.objectContaining({ pool: true, connectionTimeout: 10_000, socketTimeout: 20_000 })]);

    process.env.RESEND_API_KEY = 're_ok';
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    await sendOtpEmail('c@example.test', '333333');
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});

