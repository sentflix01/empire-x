/**
 * lib/telegramLogin.ts — "Log in with Telegram" (OpenID Connect, authorization code + PKCE).
 * https://core.telegram.org/bots/telegram-login
 *
 * Telegram gives the person's phone number, already verified, when they agree to share it. No message is sent, so it
 * costs nothing. The code is exchanged here with the client secret; the browser never sees an ID token.
 */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { providerNumberToE164 } from './phoneNumber';
import { getPrimaryFrontendUrl } from './frontendUrl';

const ISSUER = 'https://oauth.telegram.org';
const AUTHORIZE_URL = `${ISSUER}/auth`;
const TOKEN_URL = `${ISSUER}/token`;
const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;
const TIMEOUT_MS = 10_000;
const KEYS_TTL_MS = 60 * 60 * 1000;
const KEYS_RETRY_MS = 60 * 1000;

export class TelegramLoginError extends Error {
  constructor(public readonly reason: 'unavailable' | 'refused' | 'no_phone', message: string) { super(message); }
}

export interface TelegramIdentity { sub: string; phone: string; name: string | null }

function credentials(): { id: string; secret: string } | null {
  const id = process.env.TELEGRAM_LOGIN_CLIENT_ID?.trim();
  const secret = process.env.TELEGRAM_LOGIN_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}

export function isTelegramLoginConfigured(): boolean { return credentials() !== null; }

/** Must be registered, exactly, in BotFather → Login Widget → Allowed URLs. */
export function telegramRedirectUri(): string { return `${getPrimaryFrontendUrl()}/auth/telegram/callback`; }

/** The address to send the browser to, and what must come back with it. */
export function startTelegramLogin(): { url: string; state: string; verifier: string } {
  const client = credentials();
  if (!client) throw new TelegramLoginError('unavailable', 'Telegram login is not configured');
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const url = `${AUTHORIZE_URL}?${new URLSearchParams({
    client_id: client.id,
    redirect_uri: telegramRedirectUri(),
    response_type: 'code',
    scope: 'openid profile phone',
    state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString().replace(/\+/g, '%20')}`;
  return { url, state, verifier };
}

type Jwk = crypto.JsonWebKeyInput['key'] & { kid?: string };
let keys: { list: Jwk[]; at: number } | null = null;

/** Telegram's signing key for `kid`; asks again once when the key is new to us (rotation). */
async function signingKey(kid: string | undefined): Promise<crypto.KeyObject> {
  const find = () => keys?.list.find((k) => (kid ? k.kid === kid : keys?.list.length === 1));
  const age = keys ? Date.now() - keys.at : Infinity;
  if (age > KEYS_TTL_MS || (!find() && age > KEYS_RETRY_MS)) {
    const res = await request(JWKS_URL);
    const body = await res.json().catch(() => null) as { keys?: Jwk[] } | null;
    if (!res.ok || !Array.isArray(body?.keys)) throw new TelegramLoginError('unavailable', `Telegram keys: HTTP ${res.status}`);
    keys = { list: body.keys, at: Date.now() };
  }
  const jwk = find();
  if (!jwk) throw new TelegramLoginError('refused', 'Telegram ID token signed with an unknown key');
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
}

async function request(url: string, init: RequestInit = {}): Promise<globalThis.Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new TelegramLoginError('unavailable', `Telegram did not answer: ${(err as Error).message}`);
  }
}

/** Exchanges the code and returns who it is. Throws TelegramLoginError. */
export async function finishTelegramLogin(code: string, verifier: string): Promise<TelegramIdentity> {
  const client = credentials();
  if (!client) throw new TelegramLoginError('unavailable', 'Telegram login is not configured');
  const res = await request(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${client.id}:${client.secret}`).toString('base64')}`,
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: telegramRedirectUri(), client_id: client.id, code_verifier: verifier,
    }).toString(),
  });
  if (res.status >= 500 || res.status === 429) throw new TelegramLoginError('unavailable', `Telegram token: HTTP ${res.status}`);
  const body = await res.json().catch(() => null) as { id_token?: unknown } | null;
  if (!res.ok || typeof body?.id_token !== 'string') throw new TelegramLoginError('refused', `Telegram token: HTTP ${res.status}`);

  const header = jwt.decode(body.id_token, { complete: true })?.header;
  const key = await signingKey(header?.kid);
  let claims: jwt.JwtPayload;
  try {
    claims = jwt.verify(body.id_token, key, { algorithms: ['RS256', 'ES256'], issuer: ISSUER, clockTolerance: 30 }) as jwt.JwtPayload;
  } catch (err) {
    throw new TelegramLoginError('refused', `Telegram ID token: ${(err as Error).message}`);
  }
  // Checked by hand: Telegram's docs show `aud` as text in one place and as a number in another.
  const audience = (Array.isArray(claims.aud) ? claims.aud : [claims.aud]).map(String);
  if (!audience.includes(client.id) || !claims.exp || !claims.sub) throw new TelegramLoginError('refused', 'Telegram ID token is not for this site');

  const phone = providerNumberToE164(typeof claims.phone_number === 'number' ? String(claims.phone_number) : claims.phone_number);
  if (!phone || claims.phone_number_verified === false) throw new TelegramLoginError('no_phone', 'Telegram shared no verified phone number');
  const name = typeof claims.name === 'string' ? claims.name.trim().slice(0, 100) : '';
  return { sub: String(claims.sub), phone, name: name || null };
}
