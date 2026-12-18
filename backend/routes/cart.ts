import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { buyerVisibleProductSql } from '../lib/productVisibility';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      // The shop (business) of each item, so the cart can check out one shop's
      // items together (audit 2026-11-27, F-003). Unlinked products have none.
      `SELECT ci.*, p.title, p.price, p.currency, p.images, p.stock, p.seller_id,
              COALESCE(p.business_id, s.business_id) AS business_id, b.business_name AS shop_name
       FROM cart_items ci JOIN products p ON p.id=ci.product_id
       LEFT JOIN showrooms s ON s.id=p.showroom_id
       LEFT JOIN businesses b ON b.id=COALESCE(p.business_id, s.business_id)
       WHERE ci.user_id=$1 AND ${buyerVisibleProductSql('p', '$1')} ORDER BY ci.created_at DESC`,
      [req.user!.id],
    );
    const total = rows.reduce((sum, i) => sum + parseFloat(i.price as string) * (i.quantity as number), 0);
    res.json({ items: rows, total, count: rows.length });
  } catch { res.status(500).json({ error: 'Failed to fetch cart' }); }
});

router.post('/add', requireAuth, async (req: Request, res: Response) => {
  const { product_id } = req.body as { product_id?: string };
  const quantity = Number((req.body as { quantity?: unknown }).quantity ?? 1);
  if (!product_id) { res.status(400).json({ error: 'product_id is required' }); return; }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(product_id))) { res.status(404).json({ error: 'Product not found' }); return; }
  if (!Number.isInteger(quantity) || quantity < 1) { res.status(400).json({ error: 'quantity must be a whole number of at least 1' }); return; }
  try {
    // Only a product the buyer may see (NB-476): drafts, archived and removed answer 404.
    const { rows: products } = await pool.query(
      `SELECT * FROM products p WHERE p.id=$1 AND ${buyerVisibleProductSql('p', '$2')}`, [product_id, req.user!.id],
    );
    if (!products.length) { res.status(404).json({ error: 'Product not found' }); return; }
    const product = products[0] as Record<string, unknown>;
    // Count what is already in the cart, so repeated adds cannot pass the stock level.
    const { rows: existing } = await pool.query(
      'SELECT quantity FROM cart_items WHERE user_id=$1 AND product_id=$2', [req.user!.id, product_id],
    );
    const inCart = Number(existing[0]?.quantity ?? 0);
    if (product.stock !== null && product.stock !== undefined && Number(product.stock) < inCart + quantity) {
      res.status(400).json({ error: `Only ${product.stock} in stock`, code: 'INSUFFICIENT_STOCK', stock: Number(product.stock) }); return;
    }
    const { rows } = await pool.query(
      `INSERT INTO cart_items (user_id,product_id,quantity) VALUES ($1,$2,$3) ON CONFLICT (user_id,product_id) DO UPDATE SET quantity=cart_items.quantity+$3,updated_at=NOW() RETURNING *`,
      [req.user!.id, product_id, quantity],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Add to cart error');
    res.status(500).json({ error: 'Failed to add to cart' });
  }
});

router.put('/:itemId', requireAuth, async (req: Request, res: Response) => {
  const quantity = Number((req.body as { quantity?: unknown }).quantity);
  if (!Number.isInteger(quantity) || quantity < 1) { res.status(400).json({ error: 'quantity must be >= 1' }); return; }
  try {
    const { rows: stockRows } = await pool.query(
      'SELECT p.stock FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.id=$1 AND ci.user_id=$2',
      [req.params.itemId, req.user!.id],
    );
    if (!stockRows.length) { res.status(404).json({ error: 'Cart item not found' }); return; }
    const stock = stockRows[0].stock as number | null;
    if (stock !== null && stock !== undefined && Number(stock) < quantity) {
      res.status(400).json({ error: `Only ${stock} in stock`, code: 'INSUFFICIENT_STOCK', stock: Number(stock) }); return;
    }
    const { rows } = await pool.query(
      'UPDATE cart_items SET quantity=$1,updated_at=NOW() WHERE id=$2 AND user_id=$3 RETURNING *',
      [quantity, req.params.itemId, req.user!.id],
    );
    if (!rows.length) { res.status(404).json({ error: 'Cart item not found' }); return; }
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to update cart' }); }
});

router.delete('/:itemId', requireAuth, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM cart_items WHERE id=$1 AND user_id=$2', [req.params.itemId, req.user!.id]);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to remove from cart' }); }
});

router.delete('/', requireAuth, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM cart_items WHERE user_id=$1', [req.user!.id]);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to clear cart' }); }
});

module.exports = router;
