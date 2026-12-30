import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { productNotPrivateSql } from '../lib/siteVisibility';
import { uuidParams } from '../lib/uuidParams';
import { isEnabled } from '../lib/featureFlags';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router();

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['productId', 'id']);
// Resolves to 'ok', or the HTTP status to send when the variant is missing or
// its product belongs to someone else.
async function checkVariantOwner(req: Request): Promise<'ok' | 404 | 403> {
  const { rows } = await pool.query(
    'SELECT p.seller_id FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id=$1',
    [req.params.id],
  );
  if (!rows.length) return 404;
  if (rows[0].seller_id !== req.user!.id && !isAdminWithMfa(req.user)) return 403;
  recordAdminOverride(req, rows[0].seller_id);
  return 'ok';
}

router.get('/product/:productId', optionalAuth, async (req: Request, res: Response) => {
  try {
    if (req.realOnly) {
      const { rows: products } = await pool.query(
        'SELECT id FROM products WHERE id=$1 AND seller_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)',
        [req.params.productId],
      );
      if (!products.length) { res.status(404).json({ error: 'Product not found' }); return; }
    }
    if (!req.user) {
      const { rows: visible } = await pool.query(`SELECT 1 FROM products p WHERE p.id=$1 AND ${productNotPrivateSql('p')}`, [req.params.productId]);
      if (!visible.length) { res.status(404).json({ error: 'Product not found' }); return; }
    }
    const { rows } = await pool.query('SELECT * FROM product_variants WHERE product_id=$1 ORDER BY name, value', [req.params.productId]);
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch variants' }); }
});

/**
 * Validated option fields (audit F-006): short name and value, an optional
 * price above 0, whole stock from 0, an optional SKU. `partial` allows the
 * fields an update leaves out.
 */
function variantFields(body: Record<string, unknown>, partial: boolean): { name?: string; value?: string; price?: number | null; stock?: number; sku?: string | null } | { error: string } {
  const out: { name?: string; value?: string; price?: number | null; stock?: number; sku?: string | null } = {};
  for (const [key, max] of [['name', 40], ['value', 60]] as const) {
    if (body[key] === undefined && partial) continue;
    const v = typeof body[key] === 'string' ? (body[key] as string).trim() : '';
    if (!v || v.length > max) return { error: `${key === 'name' ? 'Option name (e.g. Size)' : 'Option value (e.g. XL)'} is required, up to ${max} characters` };
    out[key] = v;
  }
  if (body.price !== undefined) {
    const p = body.price === null || body.price === '' ? null : Number(body.price);
    if (p !== null && (!Number.isFinite(p) || p <= 0 || p > 10_000_000)) return { error: 'Price must be more than 0, or empty to use the product price' };
    out.price = p === null ? null : Math.round(p * 100) / 100;
  } else if (!partial) out.price = null;
  if (body.stock !== undefined || !partial) {
    const s = body.stock === undefined ? 0 : Number(body.stock);
    if (!Number.isInteger(s) || s < 0 || s > 1_000_000) return { error: 'Stock must be a whole number from 0' };
    out.stock = s;
  }
  if (body.sku !== undefined) {
    const sku = body.sku === null || body.sku === '' ? null : String(body.sku).trim();
    if (sku !== null && sku.length > 60) return { error: 'SKU must be at most 60 characters' };
    out.sku = sku;
  } else if (!partial) out.sku = null;
  return out;
}

async function variantsOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('product_variants', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Product options are not available right now', code: 'FEATURE_OFF' });
  return true;
}

router.post('/product/:productId', requireAuth, async (req: Request, res: Response) => {
  const fields = variantFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { res.status(400).json({ error: fields.error }); return; }
  const { name, value, price, stock, sku } = fields;
  try {
    if (await variantsOff(req, res)) return;
    const { rows: products } = await pool.query('SELECT seller_id FROM products WHERE id=$1', [req.params.productId]);
    if (!products.length) { res.status(404).json({ error: 'Product not found' }); return; }
    if (products[0].seller_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, products[0].seller_id);
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM product_variants WHERE product_id=$1', [req.params.productId]);
    if (count.n >= 100) { res.status(409).json({ error: 'A product can have up to 100 options' }); return; }
    const { rows } = await pool.query(
      `INSERT INTO product_variants (product_id,name,value,price,stock,sku) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.params.productId, name, value, price ?? null, stock ?? 0, sku ?? null],
    );
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to add variant' }); }
});

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const fields = variantFields(body, true);
  if ('error' in fields) { res.status(400).json({ error: fields.error }); return; }
  try {
    if (await variantsOff(req, res)) return;
    const access = await checkVariantOwner(req);
    if (access === 404) { res.status(404).json({ error: 'Variant not found' }); return; }
    if (access === 403) { res.status(403).json({ error: 'Forbidden' }); return; }
    // Fields left out keep their value (price and SKU included; send null to clear them).
    const { rows } = await pool.query(
      `UPDATE product_variants SET name=COALESCE($1,name), value=COALESCE($2,value),
              price=CASE WHEN $7 THEN $3 ELSE price END, stock=COALESCE($4,stock),
              sku=CASE WHEN $8 THEN $5 ELSE sku END, updated_at=NOW() WHERE id=$6 RETURNING *`,
      [fields.name ?? null, fields.value ?? null, fields.price ?? null, fields.stock ?? null, fields.sku ?? null, req.params.id,
        'price' in fields, 'sku' in fields],
    );
    if (!rows.length) { res.status(404).json({ error: 'Variant not found' }); return; }
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to update variant' }); }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await checkVariantOwner(req);
    if (access === 404) { res.status(404).json({ error: 'Variant not found' }); return; }
    if (access === 403) { res.status(403).json({ error: 'Forbidden' }); return; }
    await pool.query('DELETE FROM product_variants WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete variant' }); }
});

module.exports = router;
