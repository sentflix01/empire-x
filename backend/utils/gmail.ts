/**
 * utils/gmail.ts — sends one email through the Gmail API.
 *
 * Why not Gmail's SMTP: Render's free plan blocks the SMTP ports, and the API
 * is plain HTTPS (TD-031). The sending account gave this app permission to
 * send only (scope gmail.send): it cannot read the mailbox.
 *
 * Setup: docs/operations/ENVIRONMENT_VARIABLES.md, "Gmail over HTTPS".
 */
import nodemailer from 'nodemailer';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
/** A new access token is fetched this long before the old one ends. */
const EXPIRY_MARGIN_MS = 60_000;

export const gmailSettings = () =>
  [process.env.GMAIL_CLIENT_ID, process.env.GMAIL_CLIENT_SECRET, process.env.GMAIL_REFRESH_TOKEN].map((v) => v?.trim());

let cached: { token: string; expiresAt: number; refreshToken: string } | null = null;

async function accessToken(timeoutMs: number): Promise<string> {
  const [clientId, clientSecret, refreshToken] = gmailSettings() as string[];
  if (cached && cached.refreshToken === refreshToken && cached.expiresAt > Date.now()) return cached.token;
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken }).toString(),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({})) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !data.access_token) {
    // invalid_grant: the permission ended (Gmail password changed, access removed, or the app was left in "Testing", 7 days).
    throw new Error(data.error === 'invalid_grant'
      ? 'Gmail permission has ended: create a new GMAIL_REFRESH_TOKEN (Runbook 8)'
      : `Gmail sign-in failed: ${data.error ?? `HTTP ${res.status}`}`);
  }
  cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - EXPIRY_MARGIN_MS, refreshToken };
  return cached.token;
}

/** Builds the message with nodemailer, which encodes names and subjects and refuses header line breaks. */
async function rawMessage(to: string, subject: string, html: string): Promise<string> {
  const info = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' })
    .sendMail({ from: process.env.EMAIL_FROM, to, subject, html });
  return (info.message as Buffer).toString('base64url');
}

export async function sendViaGmail(to: string, subject: string, html: string, timeoutMs: number): Promise<void> {
  const body = JSON.stringify({ raw: await rawMessage(to, subject, html) });
  const send = async () => fetch(SEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken(timeoutMs)}`, 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  let res = await send();
  if (res.status === 401) { // the token was ended early: get a new one, once
    cached = null;
    res = await send();
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(`Gmail error: ${err.error?.message ?? `HTTP ${res.status}`}`);
  }
}
