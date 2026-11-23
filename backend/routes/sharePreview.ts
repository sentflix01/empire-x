/**
 * routes/sharePreview.ts — Link-preview data for shared business and product links.
 *
 * Mounted at /api/share-preview. Used by the Next.js server to build
 * OpenGraph/Twitter tags, so a link shared on other apps shows the business
 * or product name, description and image. Always evaluates visibility as an
 * anonymous visitor (no owner bypass) and never increments view counters.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { getBusinessSubscriptionAccess } from '../lib/businessSubscriptionPolicy';
import { uuidParams } from '../lib/uuidParams';

const router = Router();

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['id']);
const REAL_OWNER = 'IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)';

function firstImage(images: unknown): string | null {
  let list: unknown = images;
  if (typeof images === 'string') {
    try { list = JSON.parse(images); } catch { return images.startsWith('http') ? images : null; }
  }
  if (Array.isArray(list)) {
    const first = list.find((item) => typeof item === 'string' && item.startsWith('http'));
    return typeof first === 'string' ? first : null;
  }
  return null;
}

function clip(text: unknown, max: number): string | null {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean ? (clean.length > max ? `${clean.slice(0, max - 1)}…` : clean) : null;
}

async function isPubliclyVisible(businessId: unknown): Promise<boolean> {
  if (typeof businessId !== 'string' || !businessId) return true;
  const access = await getBusinessSubscriptionAccess(businessId);
  // Link previews are anonymous: private businesses never get one.
  return !!access && !access.hiddenFromPublic && access.visibility !== 'private';
}

router.get('/showroom/:slug', async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? `AND owner_id ${REAL_OWNER}` : '';
    const { rows } = await pool.query(
      `SELECT s.title, s.description, s.cover_image, s.logo_url, s.business_id, s.category,
              b.business_name, b.average_rating, b.review_count
         FROM showrooms s LEFT JOIN businesses b ON b.id = s.business_id
        WHERE s.slug=$1 AND s.status='published' ${realFilter.replace('owner_id', 's.owner_id')} AND (s.expires_at IS NULL OR s.expires_at > NOW())`,
      [req.params.slug],
    );
    if (!rows.length || !(await isPubliclyVisible(rows[0].business_id))) { res.status(404).json({ error: 'Not found' }); return; }
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      title: clip(rows[0].title, 90),
      description: clip(rows[0].description, 200),
      image: rows[0].cover_image || rows[0].logo_url || null,
      // For search-engine structured data (LocalBusiness); public fields only.
      category: clip(rows[0].category, 60) || null,
      business_name: clip(rows[0].business_name, 90) || null,
      rating: Number(rows[0].review_count) > 0
        ? { average: Number(rows[0].average_rating), count: Number(rows[0].review_count) } : null,
    });
  } catch { res.status(500).json({ error: 'Failed to load preview' }); }
});

router.get('/product/:id', async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? `AND seller_id ${REAL_OWNER}` : '';
    const { rows } = await pool.query(
      `SELECT p.title, p.description, p.images, p.price, p.currency, p.stock, p.status, p.category,
              p.average_rating, p.review_count,
              COALESCE(p.business_id, s.business_id) AS business_id, b.business_name
         FROM products p LEFT JOIN showrooms s ON s.id = p.showroom_id
         LEFT JOIN businesses b ON b.id = COALESCE(p.business_id, s.business_id)
        WHERE p.id=$1 AND p.status IN ('active','sold_out') ${realFilter.replace('seller_id', 'p.seller_id')}`,
      [req.params.id],
    );
    if (!rows.length || !(await isPubliclyVisible(rows[0].business_id))) { res.status(404).json({ error: 'Not found' }); return; }
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      title: clip(rows[0].title, 90),
      description: clip(rows[0].description, 200),
      image: firstImage(rows[0].images),
      price: rows[0].price !== null ? Number(rows[0].price) : null,
      currency: rows[0].currency ?? 'ETB',
      // For search-engine structured data (Product); public fields only.
      in_stock: rows[0].status === 'active' && Number(rows[0].stock) > 0,
      category: clip(rows[0].category, 60) || null,
      brand: clip(rows[0].business_name, 90) || null,
      rating: Number(rows[0].review_count) > 0
        ? { average: Number(rows[0].average_rating), count: Number(rows[0].review_count) } : null,
    });
  } catch { res.status(500).json({ error: 'Failed to load preview' }); }
});

/**
 * A person's public business, for the business view of /profile/:ownerId
 * (title, description, image and LocalBusiness structured data). The newest
 * public, visible business of that owner; 404 for people without one, so
 * personal profiles (sign-in only) get no preview and are not indexed.
 */
router.get('/business/:ownerId', async (req: Request, res: Response) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.ownerId)) {
    res.status(404).json({ error: 'Not found' }); return;
  }
  try {
    const realFilter = req.realOnly ? `AND b.owner_id ${REAL_OWNER}` : '';
    const { rows } = await pool.query(
      `SELECT b.id, b.business_name, b.business_description, b.business_category, b.business_logo_url,
              b.business_cover_url, b.average_rating, b.review_count
         FROM businesses b
        WHERE b.owner_id = $1 AND b.visibility <> 'private' ${realFilter}
        ORDER BY b.created_at DESC LIMIT 1`,
      [req.params.ownerId],
    );
    if (!rows.length || !(await isPubliclyVisible(rows[0].id))) { res.status(404).json({ error: 'Not found' }); return; }
    const b = rows[0];
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      title: clip(b.business_name, 90),
      description: clip(b.business_description, 200),
      image: b.business_cover_url || b.business_logo_url || null,
      category: clip(b.business_category, 60),
      business_name: clip(b.business_name, 90),
      rating: Number(b.review_count) > 0 ? { average: Number(b.average_rating), count: Number(b.review_count) } : null,
    });
  } catch { res.status(500).json({ error: 'Failed to load preview' }); }
});

module.exports = router;
