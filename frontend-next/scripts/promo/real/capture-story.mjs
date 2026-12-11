/**
 * Real screens for the Selam Café story video (scenes/story.html), LOCAL
 * stack only, with the demo café from the promo kit's seed
 * (note/2026-12-10-promo-ai-people/tools/seed.mjs).
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-story.mjs
 * Output: scripts/promo/real/shots/st-<step>/<still>.webp and the taps in shots/taps.{json,js}.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle } from './lib.mjs';
import { seed } from '../../../../note/2026-12-10-promo-ai-people/tools/seed.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const d = await seed();
const owner = { email: d.owner.email, pw: d.pw };
const buyer = { email: d.buyer.email, pw: d.pw };
const cap = await capture();
const OFFER = 'Today at Selam Café: 2 macchiatos for 80 ETB ☕☕ 7–10 am';

try {
  // 1 · Selam edits her website in Studio.
  {
    const S = 'st-studio';
    const page = await cap.page(owner);
    await page.goto(`${WEB}/showroom/create?edit=${d.site.id}`, { waitUntil: 'networkidle' });
    const line = page.getByLabel('One line about you').first();
    await line.waitFor({ timeout: 30000 });
    await cap.mark(page, S, 'line', line);
    await cap.snap(page, S, 'a');
    await line.fill('');
    await line.pressSequentially('The best macchiato', { delay: 10 });
    await cap.snap(page, S, 'b', { wait: 150 });
    await line.pressSequentially(' in Bole ☕', { delay: 10 });
    await cap.snap(page, S, 'c', { wait: 300 });
    await cap.tap(page, S, 'preview', page.getByRole('tab', { name: /Preview/ }).first());
    await cap.snap(page, S, 'd', { wait: 900 });
    await page.context().close();
  }

  // 2 · She posts today's offer with a photo.
  {
    const S = 'st-offer';
    const page = await cap.page(owner);
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    const box = page.getByPlaceholder("What's happening?").first();
    await box.waitFor({ timeout: 30000 });
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'box', box);
    await page.getByPlaceholder("What's happening?").first().pressSequentially(OFFER.slice(0, 28), { delay: 5 });
    await cap.snap(page, S, 'b', { wait: 150 });
    await page.getByPlaceholder("What's happening?").first().pressSequentially(OFFER.slice(28), { delay: 5 });
    await cap.snap(page, S, 'c', { wait: 150 });
    const photoBtn = page.getByRole('button', { name: /photo|image|media/i }).first();
    if (await photoBtn.count()) await cap.mark(page, S, 'photo', photoBtn).catch(() => {});
    await page.locator('input[type="file"]').first().setInputFiles(path.join(root, 'backend/uploads/promo-kit/macchiato.jpg'));
    await page.locator('img[src*="/uploads/"], img[src^="blob:"]').first().waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'd', { wait: 800 });
    await cap.tap(page, S, 'post', page.getByRole('button', { name: /^(Post|Share|Publish)$/i }).first());
    const mine = page.getByText(/2 macchiatos for 80 ETB/).first();
    await mine.waitFor({ timeout: 20000 });
    await settle(page, 800);
    await mine.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'e', { wait: 800 });
    await page.context().close();
  }

  // 3 · Abel sees it on his home feed. 4 · He reacts with one tap.
  {
    const S = 'st-feed';
    const page = await cap.page(buyer);
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    const post = page.getByText(/2 macchiatos for 80 ETB/).first();
    await post.waitFor({ timeout: 30000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(page, S, 'a');
    await post.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -70));
    const y = await page.evaluate(() => window.scrollY);
    cap.taps[S] = { ...(cap.taps[S] || {}), scroll: y };
    await cap.snap(page, S, 'b');

    const R = 'st-react';
    const btn = page.getByRole('button', { name: /React to Selam Tesfaye/ }).first();
    await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, R, 'a');
    await cap.mark(page, R, 'react', btn, { scroll: false });
    await btn.dispatchEvent('click');
    const row = page.getByRole('dialog', { name: 'Choose a reaction' });
    await row.waitFor({ timeout: 8000 });
    await cap.snap(page, R, 'b', { wait: 500 });
    const clap = row.getByRole('button', { name: 'Clap' });
    await cap.mark(page, R, 'clap', clap, { scroll: false });
    await clap.dispatchEvent('click');
    await cap.snap(page, R, 'c', { wait: 900 });
    await page.context().close();
  }

  // 5 · He orders two macchiatos and pays the café directly.
  {
    const S = 'st-order';
    const page = await cap.page(buyer);
    await page.goto(`${WEB}/showroom/${d.site.slug}`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 900 });
    const order = page.getByRole('button', { name: /^Order( Macchiato)?$/ }).first();
    await order.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'b');
    await cap.tap(page, S, 'order', order, { scroll: false });
    const qty = page.getByLabel('Quantity').first();
    await qty.waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'c', { wait: 600 });
    await cap.mark(page, S, 'qty', qty);
    await qty.click();
    await qty.press('ControlOrMeta+a');
    await qty.pressSequentially('2');
    await cap.snap(page, S, 'd');
    await cap.tap(page, S, 'continue', page.getByRole('button', { name: 'Continue' }));
    await page.getByLabel('Phone').first().waitFor({ timeout: 15000 });
    await page.getByLabel('Phone').first().fill('+251 900 000 000');
    await page.getByLabel(/Note to seller/).first().fill('Two macchiatos at 8 am, please');
    const place = page.getByRole('button', { name: /^Place order/ }).first();
    await place.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await cap.snap(page, S, 'e');
    await cap.tap(page, S, 'place', place, { scroll: false });
    await settle(page, 2500);
    await cap.snap(page, S, 'f', { wait: 800 });
    await page.context().close();
  }

  // 6 · Selam sees the new order right away.
  {
    const S = 'st-notify';
    const page = await cap.page(owner);
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 1500 });
    const bell = page.getByRole('link', { name: /Notifications/i }).first();
    await cap.tap(page, S, 'bell', (await bell.count()) ? bell : page.getByRole('button', { name: /Notifications/i }).first());
    await cap.snap(page, S, 'b', { wait: 1500 });
    await page.context().close();
  }
} finally {
  await cap.close();
  await d.cleanup();
}
console.log('Story screens captured.');
