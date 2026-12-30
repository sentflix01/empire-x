import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * Follow requests end to end (DECISIONS 2026-12-28 "Follow requests"): the buyer asks to follow the seller, whose posts
 * are for "My followers"; sees neither the post nor the story; the seller accepts on Friends; the buyer then sees both.
 * Needs the accounts of backend/db/seed-e2e.js. Puts the setting and the follow back at the end.
 */
const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
const FAN = { email: process.env.E2E_TEST_EMAIL ?? 'e2e-buyer@nodbusiness.test', password: process.env.E2E_TEST_PASSWORD ?? 'TestCodexE2E2026!' };
const OWNER = { email: process.env.E2E_ADMIN_EMAIL ?? 'e2e-seller@nodbusiness.test', password: process.env.E2E_ADMIN_PASSWORD ?? 'AdminCodexE2E2026!' };

interface Session { id: string; name: string; call: (method: string, path: string, body?: unknown) => Promise<any> }
async function session(who: typeof FAN): Promise<Session> {
  const res = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(who) });
  expect(res.ok, `sign-in for ${who.email}`).toBe(true);
  const { access_token: token } = await res.json();
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(`${API}${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  };
  const { id } = await call('GET', '/api/auth/me');
  const { display_name: name } = await call('GET', `/api/profiles/by-user/${id}`);
  return { id, name, call };
}

async function signIn(browser: Browser, who: typeof FAN): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  await page.locator('input[type="email"], input[name="email"]').first().fill(who.email);
  await page.locator('input[type="password"]').first().fill(who.password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
  return page;
}

let fan: Session; let owner: Session; let postId = ''; let storyId = '';
const text = `Only for people I accept ${Date.now()}`;
const storyIds = async () => (await fan.call('GET', `/api/stories/user/${owner.id}`)).map((s: { id: string }) => s.id);

/** No follow and no waiting request between the two. */
async function apart(): Promise<void> {
  const rel = await fan.call('GET', `/api/social/relationship/${owner.id}`);
  if (rel.following || rel.requested) await fan.call('POST', `/api/profiles/follow/${owner.id}`);
}

test.beforeAll(async () => {
  [fan, owner] = [await session(FAN), await session(OWNER)];
  await apart();
  await owner.call('PUT', '/api/social/privacy', { profile_visibility: 'followers' });
  postId = (await owner.call('POST', '/api/posts', { content: text, post_type: 'text' })).id;
  storyId = (await owner.call('POST', '/api/stories', { media_url: 'https://example.test/story.jpg', media_type: 'image' })).id;
});
test.afterAll(async () => {
  if (postId) await owner.call('DELETE', `/api/posts/${postId}`);
  if (storyId) await owner.call('DELETE', `/api/stories/${storyId}`);
  await owner.call('PUT', '/api/social/privacy', { profile_visibility: 'public' });
  await apart();
});

test('ask, see nothing, be accepted, see the post and the story', async ({ browser }) => {
  test.setTimeout(150_000);
  const [fanPage, ownerPage] = [await signIn(browser, FAN), await signIn(browser, OWNER)];

  await fanPage.goto(`/profile/${owner.id}?view=personal`);
  await expect(fanPage.getByText('Only approved followers can see these posts.')).toBeVisible({ timeout: 30_000 });
  await fanPage.getByRole('button', { name: `Follow ${owner.name}`, exact: true }).click();
  await expect(fanPage.getByRole('button', { name: /^Requested/ })).toBeVisible();
  await expect(fanPage.getByText('Your request is waiting for an answer.')).toBeVisible();
  await expect(fanPage.getByText(text)).toHaveCount(0);
  expect(await storyIds()).not.toContain(storyId);

  await ownerPage.goto('/friends#follow-requests');
  await expect(ownerPage.getByRole('heading', { name: 'Follow requests' })).toBeVisible({ timeout: 30_000 });
  await ownerPage.getByRole('button', { name: `Accept ${fan.name}`, exact: true }).click();
  await expect(ownerPage.getByText(`${fan.name} now follows you`)).toBeVisible();

  await fanPage.reload();
  await expect(fanPage.getByText(text)).toBeVisible({ timeout: 30_000 });
  await expect(fanPage.getByRole('button', { name: `Unfollow ${owner.name}`, exact: true })).toBeVisible();
  expect(await storyIds()).toContain(storyId);

  await fanPage.context().close();
  await ownerPage.context().close();
});
