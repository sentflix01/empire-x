import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { productNotPrivateSql } from '../lib/siteVisibility';
import { personProfileJoin } from '../lib/personProfile';
import { uuidParams } from '../lib/uuidParams';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { queryStrings } from '../lib/queryStrings';

const router = Router();

/** Order statuses that prove the reviewer actually bought the product. */
const PURCHASED_ORDER_STATUSES = ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'];

/** Columns the list can be sorted by; anything else means newest first. */
const REVIEW_SORTS = new Map([['created_at', 'r.created_at'], ['updated_at', 'r.updated_at'], ['rating', 'r.rating']]);

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['productId', 'id']);
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { product_id, reviewer_id, sort = '-created_at', limit = '50' } = queryStrings(req.query);
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (product_id)  { params.push(product_id);  conditions.push(`r.product_id=$${params.length}`); }
    if (reviewer_id) { params.push(reviewer_id); conditions.push(`r.reviewer_id=$${params.length}`); }
    if (req.realOnly) conditions.push('reviewer.is_seed=FALSE AND reviewer.is_demo=FALSE AND seller.is_seed=FALSE AND seller.is_demo=FALSE');
    if (!req.user) conditions.push(`(product.id IS NULL OR (${productNotPrivateSql('product')}))`);
    const where    = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortDesc = sort.startsWith('-');
    const sortCol  = REVIEW_SORTS.get(sort.replace(/^-/, '')) ?? 'r.created_at';
    params.push(Math.min(parseInt(limit) || 50, 200));
    const { rows } = await pool.query(
      `SELECT r.*, up.display_name, up.avatar_url FROM reviews r
       LEFT JOIN users reviewer ON reviewer.id=r.reviewer_id
       LEFT JOIN products product ON product.id=r.product_id
       LEFT JOIN users seller ON seller.id=product.seller_id
       ${personProfileJoin('r.reviewer_id', 'up')}
       ${where} ORDER BY ${sortCol} ${sortDesc ? 'DESC' : 'ASC'} LIMIT $${params.length}`,
      params,
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch reviews' }); }
});

/** Reviews per page of GET /product/:productId (audit NB-478: it returned every review). */
export const REVIEWS_PAGE_DEFAULT = 20;
export const REVIEWS_PAGE_MAX = 100;

/** An opaque cursor: the last review's created_at and id. */
export function encodeReviewCursor(createdAt: Date | string, id: string): string {
  return Buffer.from(`${new Date(createdAt).toISOString()}|${id}`).toString('base64url');
}
export function decodeReviewCursor(cursor: unknown): { createdAt: string; id: string } | null {
  if (typeof cursor !== 'string' || cursor.length > 200) return null;
  const [createdAt, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (!createdAt || Number.isNaN(Date.parse(createdAt)) || !/^[0-9a-f-]{36}$/i.test(id ?? '')) return null;
  return { createdAt, id };
}

/**
 * Newest first, REVIEWS_PAGE_DEFAULT a page (`limit` up to REVIEWS_PAGE_MAX).
 * With `paged=1` (or a `cursor`) the answer is `{ reviews, next_cursor }`;
 * without, the plain array of the first page, as before (older clients).
 */
router.get('/product/:productId', optionalAuth, async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const limit = Math.min(Math.max(parseInt(String(q.limit ?? REVIEWS_PAGE_DEFAULT), 10) || REVIEWS_PAGE_DEFAULT, 1), REVIEWS_PAGE_MAX);
  const paged = q.paged === '1' || q.cursor !== undefined;
  const cursor = q.cursor !== undefined ? decodeReviewCursor(q.cursor) : null;
  if (q.cursor !== undefined && !cursor) { res.status(400).json({ error: 'Invalid cursor', code: 'VALIDATION_ERROR' }); return; }
  try {
    const realFilter = (req.realOnly ? 'AND reviewer.is_seed=FALSE AND reviewer.is_demo=FALSE AND seller.is_seed=FALSE AND seller.is_demo=FALSE' : '')
      + (req.user ? '' : ` AND (product.id IS NULL OR (${productNotPrivateSql('product')}))`);
    const params: unknown[] = [req.params.productId];
    let cursorFilter = '';
    if (cursor) { params.push(cursor.createdAt, cursor.id); cursorFilter = 'AND (r.created_at, r.id) < ($2::timestamptz, $3::uuid)'; }
    params.push(limit + 1);
    const { rows } = await pool.query(
      `SELECT r.*, up.display_name, up.avatar_url FROM reviews r
       LEFT JOIN users reviewer ON reviewer.id=r.reviewer_id
       LEFT JOIN products product ON product.id=r.product_id
       LEFT JOIN users seller ON seller.id=product.seller_id
       ${personProfileJoin('r.reviewer_id', 'up')}
       WHERE r.product_id=$1 ${realFilter} ${cursorFilter}
       ORDER BY r.created_at DESC, r.id DESC LIMIT $${params.length}`,
      params,
    );
    const page = rows.slice(0, limit);
    if (!paged) { res.json(page); return; }
    const last = page[page.length - 1];
    res.json({ reviews: page, next_cursor: rows.length > limit && last ? encodeReviewCursor(last.created_at, last.id) : null });
  } catch { res.status(500).json({ error: 'Failed to fetch reviews' }); }
});

/** The signed-in person's own review of a product, or null (so the form works on any page). */
router.get('/product/:productId/mine', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM reviews WHERE product_id=$1 AND reviewer_id=$2 LIMIT 1',
      [req.params.productId, req.user!.id],
    );
    res.json(rows[0] ?? null);
  } catch { res.status(500).json({ error: 'Failed to fetch your review' }); }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  const { product_id, order_id, rating, comment } = req.body as Record<string, unknown>;
  if (!product_id || rating == null) { res.status(400).json({ error: 'product_id and rating are required' }); return; }
  if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) { res.status(400).json({ error: 'Rating must be a whole number between 1 and 5' }); return; }
  try {
    const { rows: product } = await pool.query('SELECT seller_id FROM products WHERE id=$1', [product_id]);
    if (!product.length) { res.status(404).json({ error: 'Product not found' }); return; }
    if (product[0].seller_id === req.user!.id) { res.status(403).json({ error: 'You cannot review your own product' }); return; }
    // Verified purchase only (docs/trust-safety/CONTENT_POLICY.md, SPAM_PREVENTION.md):
    // the reviewer must hold an order for this product that reached a paid state.
    // A cart order names its first item in orders.product_id and every item in
    // order_items, so both count (audit NB-477).
    const orderParams: unknown[] = [req.user!.id, product_id, PURCHASED_ORDER_STATUSES];
    let orderFilter = '';
    if (order_id != null) { orderParams.push(order_id); orderFilter = `AND o.id=$${orderParams.length}`; }
    const { rows: order } = await pool.query(
      `SELECT o.id FROM orders o
        WHERE o.buyer_id=$1 AND o.status = ANY($3::text[]) ${orderFilter}
          AND (o.product_id=$2 OR EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.product_id=$2))
        ORDER BY o.created_at DESC LIMIT 1`,
      orderParams,
    );
    if (!order.length) {
      res.status(403).json({
        error: order_id != null
          ? 'order_id does not match one of your paid orders for this product'
          : 'Only buyers who have ordered and paid for this product can review it',
        code: 'REVIEW_REQUIRES_PURCHASE',
      });
      return;
    }
    const { rows } = await pool.query(
      `INSERT INTO reviews (product_id, order_id, reviewer_id, rating, comment)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (product_id, reviewer_id)
       DO UPDATE SET rating=EXCLUDED.rating, comment=EXCLUDED.comment, order_id=EXCLUDED.order_id, updated_at=NOW() RETURNING *`,
      [product_id, order[0].id, req.user!.id, rating, comment ?? null],
    );
    await pool.query(
      `UPDATE products SET average_rating=(SELECT AVG(rating) FROM reviews WHERE product_id=$1), review_count=(SELECT COUNT(*) FROM reviews WHERE product_id=$1) WHERE id=$1`,
      [product_id],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create review error');
    res.status(500).json({ error: 'Failed to create review' });
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT reviewer_id, product_id FROM reviews WHERE id=$1', [req.params.id]);
    if (!rows.length) { res.status(404).json({ error: 'Review not found' }); return; }
    if (rows[0].reviewer_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, rows[0].reviewer_id);
    await pool.query('DELETE FROM reviews WHERE id=$1', [req.params.id]);
    await pool.query(
      `UPDATE products SET average_rating=COALESCE((SELECT AVG(rating) FROM reviews WHERE product_id=$1),0), review_count=(SELECT COUNT(*) FROM reviews WHERE product_id=$1) WHERE id=$1`,
      [rows[0].product_id],
    );
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete review' }); }
});

module.exports = router;
