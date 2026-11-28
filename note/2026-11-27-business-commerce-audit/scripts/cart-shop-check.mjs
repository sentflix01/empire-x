// Cart with two items from one shop: one "Check out these 2 items" button and one dialog (after-run, F-003).
// Run from frontend-next/ after `source ~/.nodbusiness-local/env.sh`; local stack only.
import { createRequire } from 'node:module';
const r = createRequire('/workspace/empire-x/frontend-next/package.json'), b = createRequire('/workspace/empire-x/backend/package.json');
const { chromium } = r('playwright'); const { Pool } = b('pg'); const bcrypt = b('bcryptjs'); const jwt = b('jsonwebtoken'); const crypto = await import('node:crypto');
const pool = new Pool({ connectionString: process.env.DATABASE_URL }); const tag = crypto.randomBytes(3).toString('hex'); const PW = 'Cart-' + crypto.randomBytes(8).toString('hex');
const mk = async (l) => { const { rows: [u] } = await pool.query(`INSERT INTO users (email,password_hash,full_name,provider,is_verified,is_demo,is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id,email`, [`cart-${l}-${tag}@example.test`, await bcrypt.hash(PW, 10), l]); await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, l]); return u; };
const seller = await mk('seller'), buyer = await mk('buyer');
const { rows: [biz] } = await pool.query(`INSERT INTO businesses (owner_id,business_name,business_category,visibility) VALUES ($1,'Cart Shop ${tag}','shop','public') RETURNING id`, [seller.id]);
await pool.query(`INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [biz.id]); await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Cart Shop','0911000555')`, [biz.id]);
const tok = jwt.sign({ sub: buyer.id, type: 'access', demo: false }, process.env.JWT_SECRET, { expiresIn: '30m', jwtid: crypto.randomUUID() });
for (const [t, p] of [['Teff flour 5 kg', 950], ['Cooking oil 3 L', 780]]) {
  const { rows: [pr] } = await pool.query(`INSERT INTO products (seller_id,business_id,title,price,currency,stock,status,category) VALUES ($1,$2,$3,$4,'ETB',20,'active','Pantry') RETURNING id`, [seller.id, biz.id, t, p]);
  const res = await fetch('http://localhost:3001/api/cart/add', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` }, body: JSON.stringify({ product_id: pr.id, quantity: 1 }) }); console.log('add', res.status);
}
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); const page = await (await br.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto('http://localhost:3002/login', { waitUntil: 'networkidle' }); await page.getByLabel(/email/i).first().fill(buyer.email); await page.getByLabel(/^password/i).first().fill(PW);
await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto('http://localhost:3002/cart', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
const shopBtn = page.getByRole('button', { name: /Check out these 2 items/ }); console.log('shop checkout button', await shopBtn.count()); if (await shopBtn.count()) { await shopBtn.click(); const d = page.getByRole('dialog').first(); await d.getByTestId('checkout-price').waitFor({ timeout: 15000 }).catch(() => {}); console.log('dialog', (await d.textContent()).slice(0, 400)); }
await page.screenshot({ path: '/workspace/empire-x/note/2026-11-27-business-commerce-audit/evidence/after/cart-shop-checkout-1440.png', fullPage: true });
await br.close(); await pool.query('DELETE FROM users WHERE id = ANY($1)', [[seller.id, buyer.id]]); await pool.end();
