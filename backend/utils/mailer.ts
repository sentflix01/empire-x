/**
 * utils/mailer.ts — Transactional email
 *
 * Provider priority:
 *   1. Gmail API (GMAIL_*)               — free, HTTPS, no own domain needed
 *   2. Resend (RESEND_API_KEY)           — HTTPS, needs a verified domain
 *   3. SMTP  (SMTP_HOST/USER/PASS)       — blocked on Render's free plan
 *   4. Console fallback                  — dev only, prints to terminal
 */
import { amharic, emailLanguage, escapeHtml } from '../lib/emailText';
import nodemailer from 'nodemailer';
import { getPrimaryFrontendUrl } from '../lib/frontendUrl';
import logger from '../lib/logger';
import { gmailSettings, sendViaGmail } from './gmail';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface OrderLike {
  product_title: string;
  quantity: number;
  total_price?: number;
  currency?: string;
  /** The language the buyer ordered in (orders.buyer_language); anything else is English. */
  buyer_language?: unknown;
}

/**
 * How long one email may take. nodemailer waits 2 minutes to connect by
 * default, so where SMTP ports are blocked (Render's free plan blocks 25, 465
 * and 587) every sign-up code request and digest hung for 2 minutes.
 */
const EMAIL_TIMEOUT_MS = 15_000;

// ── Resend ────────────────────────────────────────────────────────────────────

async function sendViaResend(to: string, subject: string, html: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY as string}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? 'Nodbusiness <onboarding@resend.dev>',
      to,
      subject,
      html,
    }),
    signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(`Resend error: ${err.message ?? res.statusText}`);
  }
}

// ── SMTP ──────────────────────────────────────────────────────────────────────

async function sendViaSMTP(to: string, subject: string, html: string): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT ?? '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: EMAIL_TIMEOUT_MS,
    greetingTimeout: EMAIL_TIMEOUT_MS,
    socketTimeout: 30_000,
  });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM ?? 'Nodbusiness <noreply@nodbusiness.app>',
    to,
    subject,
    html,
  });
}

// ── Dispatcher ────────────────────────────────────────────────────────────────

const smtpSettings = () => [process.env.SMTP_HOST, process.env.SMTP_USER, process.env.SMTP_PASS];

/** A subject line: no line breaks or control characters (header injection), at most 200 characters. */
export function safeSubject(subject: string): string {
  // eslint-disable-next-line no-control-regex
  return String(subject).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200);
}

type Provider = 'gmail' | 'resend' | 'smtp';
type Send = (to: string, subject: string, html: string) => Promise<void>;

const SEND: Record<Provider, Send> = {
  gmail: (to, subject, html) => sendViaGmail(to, subject, html, EMAIL_TIMEOUT_MS),
  resend: sendViaResend,
  smtp: sendViaSMTP,
};

/** The providers that are fully set up, in the order they are tried. */
function providers(): Provider[] {
  const ready: Provider[] = [];
  if (gmailSettings().every(Boolean)) ready.push('gmail');
  if (process.env.RESEND_API_KEY) ready.push('resend');
  if (smtpSettings().every(Boolean)) ready.push('smtp');
  return ready;
}

/** For /health: the provider tried first, `misconfigured` when one is only partly set, or `console` when there is none. */
export function emailServiceStatus(): Provider | 'misconfigured' | 'console' {
  const partly = [gmailSettings(), smtpSettings()].some((s) => s.some(Boolean) && !s.every(Boolean));
  return providers()[0] ?? (partly ? 'misconfigured' : 'console');
}

/**
 * One rule for every email (codes, resets, orders, digests): the first provider
 * that is set up, then the next one if it fails.
 */
async function sendEmail(to: string, rawSubject: string, html: string): Promise<void> {
  const subject = safeSubject(rawSubject);
  const ready = providers();
  for (const [i, provider] of ready.entries()) {
    try {
      return await SEND[provider](to, subject, html);
    } catch (err) {
      if (i === ready.length - 1) throw err;
      logger.error({ err: (err as Error).message, provider, next: ready[i + 1] }, 'Email provider failed: trying the next one');
    }
  }
  if (gmailSettings().some(Boolean)) {
    throw new Error('Gmail is partially configured. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN.');
  }
  if (smtpSettings().some(Boolean)) {
    throw new Error('SMTP is partially configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS.');
  }

  // Dev-only console fallback
  if (process.env.NODE_ENV !== 'production') {
    console.warn('\n⚠️  No email provider configured (set GMAIL_*, RESEND_API_KEY or SMTP_*)');
    console.log(`📧  To: ${to} | Subject: ${subject}\n`);
    return;
  }

  throw new Error('Email provider not configured. Set GMAIL_*, RESEND_API_KEY or SMTP_*');
}

// ── Public functions ──────────────────────────────────────────────────────────

export async function sendOtpEmail(to: string, otp: string): Promise<void> {
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#d97706;font-size:28px;margin:0;">👑 Nodbusiness</h1>
        <p style="color:#6b7280;margin:4px 0 0;">The Global Superapp</p>
      </div>
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:24px;text-align:center;">
        <p style="color:#374151;font-size:16px;margin:0 0 16px;">Your verification code is:</p>
        <div style="font-size:42px;font-weight:bold;letter-spacing:10px;color:#d97706;padding:8px 0;">${otp}</div>
        <p style="color:#6b7280;font-size:13px;margin:16px 0 0;">Expires in <strong>15 minutes</strong></p>
      </div>
      <p style="color:#9ca3af;font-size:12px;text-align:center;margin-top:24px;">
        If you didn't create a Nodbusiness account, you can safely ignore this email.
      </p>
    </div>`;

  await sendEmail(to, 'Your Nodbusiness verification code', html);

  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n📧 \x1b[33mDEV OTP for ${to}: ${otp}\x1b[0m\n`);
  }
}

export async function sendPasswordResetEmail(to: string, token: string, accountMode?: 'demo' | 'real'): Promise<void> {
  const modeParam = accountMode ? `&mode=${accountMode}` : '';
  const resetUrl = `${getPrimaryFrontendUrl()}/reset-password?token=${encodeURIComponent(token)}${modeParam}`;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#d97706;font-size:28px;margin:0;">👑 Nodbusiness</h1>
        <p style="color:#6b7280;margin:4px 0 0;">Password Reset</p>
      </div>
      <p style="color:#374151;font-size:16px;">We received a request to reset your password.</p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${resetUrl}"
           style="display:inline-block;background:#d97706;color:#fff;padding:14px 32px;
                  border-radius:10px;text-decoration:none;font-weight:bold;font-size:16px;">
          Reset Password
        </a>
      </div>
      <p style="color:#6b7280;font-size:13px;">
        This link expires in <strong>1 hour</strong>.
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>`;

  await sendEmail(to, 'Reset your Nodbusiness password', html);
}

export async function sendOrderConfirmation(to: string, order: OrderLike): Promise<void> {
  const am = emailLanguage(order.buyer_language) === 'am';
  const body = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#d97706;font-size:28px;margin:0;">👑 Nodbusiness</h1>
      </div>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;">
        <h2 style="color:#166534;margin:0 0 12px;">✅ ${am ? 'ትዕዛዝዎ ተመዝግቧል!' : 'Order Confirmed!'}</h2>
        <p style="color:#374151;margin:0;"><strong>${escapeHtml(order.product_title)}</strong></p>
        <p style="color:#6b7280;margin:4px 0 0;">${am ? 'ብዛት' : 'Qty'}: ${escapeHtml(order.quantity)} · ${am ? 'ጠቅላላ' : 'Total'}: ${escapeHtml(order.total_price?.toLocaleString() ?? '—')} ${escapeHtml(order.currency ?? 'ETB')}</p>
      </div>
      <p style="color:#374151;font-size:14px;margin-top:20px;">
        ${am ? 'ትዕዛዝዎ በተሳካ ሁኔታ ተልኳል። ሻጩ በቅርቡ ያስተናግደዋል።' : 'Your order has been placed successfully. The seller will process it shortly.'}
      </p>
    </div>`;

  await sendEmail(to, `✅ ${am ? 'ትዕዛዝዎ ተመዝግቧል፦' : 'Order confirmed:'} ${order.product_title}`, am ? amharic(body) : body).catch((err: Error) => {
    console.error('Order confirmation email failed:', err.message);
  });
}

/**
 * sendCustomEmail - generic transactional send (same provider rule as every email).
 * Used by operational features (e.g. weekly Showroom Doctor digests).
 */
export async function sendCustomEmail(to: string, subject: string, html: string): Promise<void> {
  await sendEmail(to, subject, html);
}

module.exports = { sendOtpEmail, sendPasswordResetEmail, sendOrderConfirmation, sendCustomEmail, escapeHtml, safeSubject, emailServiceStatus };
