/**
 * push.ts — Web Push subscription helpers
 * Registers the service worker, fetches the VAPID key, and
 * subscribes/unsubscribes the browser from push notifications.
 */
import client from "@/lib/api/client";

const SW_PATH = "/sw.js";

/**
 * The account this browser's subscription was saved for. The browser alone
 * cannot tell: it keeps a subscription the server never stored, and a shared
 * device may hold someone else's.
 */
const PUSH_USER_KEY = "nodbusiness_push_user";

/** Set when the member said no to push here: the banner does not ask again. */
export const PUSH_BANNER_DISMISSED_KEY = "nodbusiness_push_banner_dismissed";

function pushUser(): string | null {
  try { return window.localStorage.getItem(PUSH_USER_KEY); } catch { return null; }
}
function setPushUser(userId: string | null): void {
  try {
    if (userId) window.localStorage.setItem(PUSH_USER_KEY, userId);
    else window.localStorage.removeItem(PUSH_USER_KEY);
  } catch { /* storage can be blocked: push then shows as off */ }
}

/** The sign-in check below while it runs: turning push on or off waits for it, so neither undoes the other. */
let signInCheck: Promise<void> = Promise.resolve();

async function browserSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const sub = subscription.toJSON();
  await client.post("/api/push/subscribe", {
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys?.p256dh, auth: sub.keys?.auth },
  });
}

/** Convert a URL-safe base64 string to an ArrayBuffer (for VAPID key). */
function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

/** Register the service worker (idempotent). */
export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
    return reg;
  } catch {
    return null;
  }
}

/** True when notifications reach this account on this browser: allowed, and saved on the server. */
export function isPushOn(userId: string | undefined): boolean {
  return !!userId && getPushPermission() === "granted" && pushUser() === userId;
}

/** Returns the current Notification permission state. */
export function getPushPermission(): NotificationPermission | "unsupported" {
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/**
 * Request permission and subscribe this browser for the signed-in account.
 * Returns true on success.
 */
export async function subscribeToPush(userId: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;

  // Request permission
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  await signInCheck;
  try {
    // Get VAPID public key from backend
    const { data } = await client.get("/api/push/vapid-public-key");
    if (!data.publicKey) return false;

    const reg = await registerSW();
    if (!reg) return false;

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToArrayBuffer(data.publicKey),
    });

    // Send subscription to backend
    await saveSubscription(subscription);
    setPushUser(userId);

    return true;
  } catch {
    return false;
  }
}

/**
 * Unsubscribe from push and remove from backend. The browser's subscription
 * goes even when the server cannot be reached, so notifications stop either
 * way; the server drops its copy when a send to it is refused.
 */
export async function unsubscribeFromPush(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return false;
  await signInCheck;
  try {
    const subscription = await browserSubscription();
    if (subscription) {
      await client.delete("/api/push/unsubscribe", { data: { endpoint: subscription.endpoint } }).catch(() => undefined);
      await subscription.unsubscribe();
    }
    setPushUser(null);
    try { window.localStorage.setItem(PUSH_BANNER_DISMISSED_KEY, "1"); } catch { /* storage blocked */ }
    return true;
  } catch {
    return false;
  }
}

/**
 * When an account is signed in on this browser. Push on for someone else (their session ended without
 * a sign-out): turn it off, so this person does not see their notifications. Push on for this account:
 * save it again, because ending all sessions removes every device from the server. Never throws.
 */
export function checkPushOnSignIn(userId: string): Promise<void> {
  const owner = pushUser();
  if (!owner || !("serviceWorker" in navigator)) return Promise.resolve();
  if (owner !== userId) setPushUser(null);
  signInCheck = browserSubscription().then(async (subscription) => {
    if (owner !== userId) await subscription?.unsubscribe();
    else if (subscription) await saveSubscription(subscription);
    else setPushUser(null);
  }).catch(() => undefined);
  return signInCheck;
}

/** Longest a sign-out waits for the browser to drop its subscription. */
const SIGN_OUT_WAIT_MS = 1500;

/**
 * On sign-out: this browser stops receiving the account's notifications, so the
 * next person on a shared device does not see them (audit NB-528). Then runs
 * `next` (the navigation), at once when push was not on. Never throws.
 */
export function dropPushOnSignOut(next: () => void): void {
  if (!pushUser() || !("serviceWorker" in navigator)) { next(); return; }
  setPushUser(null);
  const drop = browserSubscription()
    .then((subscription) => subscription?.unsubscribe())
    .catch(() => undefined);
  void Promise.race([drop, new Promise((resolve) => { setTimeout(resolve, SIGN_OUT_WAIT_MS); })]).then(next);
}
