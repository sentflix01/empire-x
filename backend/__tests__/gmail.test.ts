/** Email through the Gmail API: used first when set, and what happens when Google refuses. */
jest.mock('../lib/logger', () => ({ __esModule: true, default: { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }));

const ENV = { ...process.env };
const fetchMock = jest.fn();
let mailer: typeof import('../utils/mailer');

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, statusText: '', json: async () => body });
const token = (value: string) => reply(200, { access_token: value, expires_in: 3599 });
const calls = (part: string) => fetchMock.mock.calls.filter(([url]) => String(url).includes(part));
/** The email itself, as Gmail receives it. */
const sentMail = (n = 0) => Buffer.from(JSON.parse(calls('gmail.googleapis.com')[n][1].body).raw, 'base64url').toString();

beforeEach(() => {
  jest.resetModules(); // forget the saved access token
  process.env = { ...ENV, NODE_ENV: 'production', EMAIL_FROM: 'Nodbusiness <sender@example.test>', GMAIL_CLIENT_ID: 'id', GMAIL_CLIENT_SECRET: 'secret', GMAIL_REFRESH_TOKEN: 'refresh' };
  for (const k of ['RESEND_API_KEY', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) delete process.env[k];
  fetchMock.mockReset();
  (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
  mailer = require('../utils/mailer');
});
afterAll(() => { process.env = ENV; });

it('sends a complete message and reuses the access token', async () => {
  fetchMock.mockResolvedValueOnce(token('t1')).mockResolvedValue(reply(200, { id: 'm' }));
  await mailer.sendCustomEmail('buyer@example.test', 'ትዕዛዝ\r\nBcc: other@example.test', '<p>ሰላም</p>');
  await mailer.sendCustomEmail('buyer@example.test', 'Again', '<p>hi</p>');

  expect(calls('oauth2.googleapis.com')).toHaveLength(1);
  expect(Object.fromEntries(new URLSearchParams(calls('oauth2')[0][1].body))).toEqual({ grant_type: 'refresh_token', client_id: 'id', client_secret: 'secret', refresh_token: 'refresh' });
  expect(calls('gmail.googleapis.com')[0][1].headers.Authorization).toBe('Bearer t1');
  const mail = sentMail();
  expect(mail).toMatch(/^From: Nodbusiness <sender@example\.test>\r$/m);
  expect(mail).toMatch(/^To: buyer@example\.test\r$/m);
  expect(mail).not.toMatch(/^Bcc:/mi);
  expect(mail).toMatch(/^Content-Type: text\/html; charset=utf-8\r$/m);
});

it('gets a new access token once when the saved one was ended early', async () => {
  fetchMock.mockResolvedValueOnce(token('old')).mockResolvedValueOnce(reply(401, {}))
    .mockResolvedValueOnce(token('new')).mockResolvedValueOnce(reply(200, { id: 'm' }));
  await mailer.sendOtpEmail('new@example.test', '123456');
  expect(calls('gmail.googleapis.com')[1][1].headers.Authorization).toBe('Bearer new');
  expect(sentMail(1)).toContain('123456');
});

it('says what to do when the permission has ended, and never shows a secret', async () => {
  fetchMock.mockResolvedValue(reply(400, { error: 'invalid_grant' }));
  const err = await mailer.sendOtpEmail('new@example.test', '123456').catch((e: Error) => e);
  expect((err as Error).message).toBe('Gmail permission has ended: create a new GMAIL_REFRESH_TOKEN (Runbook 8)');
  expect(calls('gmail.googleapis.com')).toHaveLength(0);
});

it('reports a refused send, for example the daily limit', async () => {
  fetchMock.mockResolvedValueOnce(token('t')).mockResolvedValue(reply(429, { error: { message: 'User-rate limit exceeded' } }));
  await expect(mailer.sendCustomEmail('a@example.test', 'Hi', 'x')).rejects.toThrow('Gmail error: User-rate limit exceeded');
});

it('tries the next provider when Gmail fails', async () => {
  process.env.RESEND_API_KEY = 're_ok';
  fetchMock.mockResolvedValueOnce(reply(400, { error: 'invalid_grant' })).mockResolvedValueOnce(reply(200, { id: 'e' }));
  await mailer.sendCustomEmail('a@example.test', 'Hi', 'x');
  expect(calls('api.resend.com')).toHaveLength(1);
});

it('/health names the provider in use, and a half-finished setup', async () => {
  expect(mailer.emailServiceStatus()).toBe('gmail');
  delete process.env.GMAIL_REFRESH_TOKEN;
  expect(mailer.emailServiceStatus()).toBe('misconfigured');
  await expect(mailer.sendCustomEmail('a@example.test', 'Hi', 'x')).rejects.toThrow(/Gmail is partially configured/);
  Object.assign(process.env, { SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' });
  expect(mailer.emailServiceStatus()).toBe('smtp');
  for (const k of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) delete process.env[k];
  expect(mailer.emailServiceStatus()).toBe('console');
});
