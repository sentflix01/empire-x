/**
 * routes/sharePreview.ts — Link-preview data for shared business and product links.
 *
 * Mounted at /api/share-preview. Used by the Next.js server to build
 * OpenGraph/Twitter tags, so a link shared on other apps shows the business
 * or product name, description and image. Always evaluates visibility as an
 * anonymous visitor (no owner bypass) and never increments view counters.
 */
import { Router } from 'express';
import { liveSubscriptionSql } from '../lib/liveBusinessSql';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { getBusinessSubscriptionAccess, withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { uuidParams } from '../lib/uuidParams';
import { redactContactFields } from '../lib/contactPrivacy';
import { isAddressPublic } from '../lib/locationPrivacy';
import { isEnabled } from '../lib/featureFlags';
import { ownerActiveSql } from '../lib/siteVisibility';

import { SLUG_RE } from '../lib/showroomInput';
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

/** Contact and opening-hours fields of a published site's sections, for structured data. */
type DayHours = { day: string; opens: string; closes: string };
const DAYS = new Set(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
function sectionFacts(sections: unknown): { address: string | null; telephone: string | null; hours: DayHours[] } {
  let list: unknown = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  const out = { address: null as string | null, telephone: null as string | null, hours: [] as DayHours[] };
  if (!Array.isArray(list)) return out;
  for (const sec of list as Array<Record<string, unknown>>) {
    if (!sec || typeof sec !== 'object') continue;
    if (sec.type === 'contact') {
      out.address ||= clip(sec.location, 200);
      out.telephone ||= clip(sec.phone, 30);
    }
    if (sec.type === 'hours' && Array.isArray(sec.openingHours)) {
      for (const d of sec.openingHours as Array<Record<string, unknown>>) {
        if (d && d.open === true && typeof d.day === 'string' && DAYS.has(d.day) && TIME.test(String(d.from)) && TIME.test(String(d.to))) {
          out.hours.push({ day: d.day, opens: String(d.from), closes: String(d.to) });
        }
      }
    }
  }
  return out;
}

/**
 * Public place details for LocalBusiness structured data (audit F-008): the
 * business type and the address, phone and location a visitor may already
 * see. Business fields pass through the same redaction as the business page
 * (lib/contactPrivacy: only fields the owner made public; the exact pin only
 * with a public address, decision 2026-10-16). What the owner typed into the
 * published site's own contact section is public by their choice and fills gaps.
 */
function placeFields(row: Record<string, unknown>, facts: ReturnType<typeof sectionFacts>) {
  const visible = redactContactFields({
    business_contact_phone: row.business_contact_phone, business_address: row.business_address,
    public_contact_fields: row.public_contact_fields,
  }, false);
  const lat = Number(row.latitude); const lng = Number(row.longitude);
  const exactPin = isAddressPublic(row) && row.latitude != null && row.longitude != null
    && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return {
    business_type: clip(row.business_type, 100),
    main_category: clip(row.business_main_category, 60),
    address: clip(visible.business_address, 200) || facts.address,
    telephone: clip(visible.business_contact_phone, 30) || facts.telephone,
    geo: exactPin ? { latitude: lat, longitude: lng } : null,
    opening_hours: facts.hours,
  };
}

/**
 * Upcoming classes of a site with a "Classes & courses" section, for Course
 * structured data (Education audit F-007): the name, start date, days and
 * times and price a visitor already sees on the site. Places left are not
 * included (they change too often for a cached preview).
 */
async function publicCourses(businessId: unknown, sections: unknown): Promise<Array<Record<string, unknown>>> {
  if (typeof businessId !== 'string' || !businessId) return [];
  let list: unknown = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list) || !list.some((x) => x && typeof x === 'object' && (x as { type?: unknown }).type === 'classes')) return [];
  if (!(await isEnabled('class_enrolment', null))) return [];
  const { rows } = await pool.query(
    `SELECT name, description, to_char(starts_on, 'YYYY-MM-DD') AS starts_on, schedule_text, price, is_free, currency
       FROM classes WHERE business_id = $1 AND active AND starts_on >= (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date
      ORDER BY starts_on, sort_order LIMIT 20`, [businessId]);
  return rows.map((r) => ({
    name: clip(r.name, 120), description: clip(r.description, 300), starts_on: r.starts_on, schedule: clip(r.schedule_text, 200),
    price: r.is_free ? 0 : Number(r.price), currency: r.currency,
  }));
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
      `SELECT s.title, s.description, s.cover_image, s.logo_url, s.business_id, s.category, s.sections, s.kept_sections,
              b.business_name, b.average_rating, b.review_count, b.business_type, b.business_main_category,
              b.business_address, b.business_contact_phone, b.public_contact_fields, b.latitude, b.longitude
         FROM showrooms s LEFT JOIN businesses b ON b.id = s.business_id
        WHERE s.slug=$1 AND s.status='published' ${realFilter.replace('owner_id', 's.owner_id')} AND (s.expires_at IS NULL OR s.expires_at > NOW())`,
      [req.params.slug],
    );
    if (!rows.length || !(await isPubliclyVisible(rows[0].business_id))) { res.status(404).json({ error: 'Not found' }); return; }
    const [{ sections }] = await withoutSectionsAbovePlan([{ business_id: rows[0].business_id, sections: rows[0].sections as unknown, kept_sections: rows[0].kept_sections as unknown }]);
    const courses = await publicCourses(rows[0].business_id, sections);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      title: clip(rows[0].title, 90),
      description: clip(rows[0].description, 200),
      image: rows[0].cover_image || rows[0].logo_url || null,
      // For search-engine structured data (LocalBusiness); public fields only.
      category: clip(rows[0].category, 60) || null,
      business_name: clip(rows[0].business_name, 90) || null,
      ...placeFields(rows[0], sectionFacts(sections)),
      rating: Number(rows[0].review_count) > 0
        ? { average: Number(rows[0].average_rating), count: Number(rows[0].review_count) } : null,
      ...(courses.length ? { courses } : {}),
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
 * Also feeds the server-rendered guest view of that page (audit NB-323):
 * `logo` and `site_path` (the published site, if any) are for that view.
 */
router.get('/business/:ownerId', async (req: Request, res: Response) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.ownerId)) {
    res.status(404).json({ error: 'Not found' }); return;
  }
  try {
    const realFilter = req.realOnly ? `AND b.owner_id ${REAL_OWNER}` : '';
    const { rows } = await pool.query(
      `SELECT b.id, b.business_name, b.business_description, b.business_category, b.business_logo_url,
              b.business_cover_url, b.average_rating, b.review_count, b.business_type, b.business_main_category,
              b.business_address, b.business_contact_phone, b.public_contact_fields, b.latitude, b.longitude
         FROM businesses b
        WHERE b.owner_id = $1 AND b.visibility <> 'private' AND ${ownerActiveSql('b.owner_id')} ${realFilter}
        ORDER BY b.created_at DESC LIMIT 1`,
      [req.params.ownerId],
    );
    if (!rows.length || !(await isPubliclyVisible(rows[0].id))) { res.status(404).json({ error: 'Not found' }); return; }
    const b = rows[0];
    // The business's published site, for the guest view's "Visit website"
    // (audit NB-323): the same rule as the site preview (published, not expired).
    const { rows: sites } = await pool.query(
      `SELECT slug, id FROM showrooms
        WHERE business_id = $1 AND status = 'published' AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY updated_at DESC LIMIT 1`,
      [b.id],
    );
    const site = sites[0];
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      title: clip(b.business_name, 90),
      description: clip(b.business_description, 200),
      image: b.business_cover_url || b.business_logo_url || null,
      logo: b.business_logo_url || null,
      site_path: site ? (site.slug && SLUG_RE.test(site.slug) ? `/showroom/${site.slug}` : `/showrooms/${site.id}`) : null,
      category: clip(b.business_category, 60),
      business_name: clip(b.business_name, 90),
      ...placeFields(b, { address: null, telephone: null, hours: [] }),
      rating: Number(b.review_count) > 0 ? { average: Number(b.average_rating), count: Number(b.review_count) } : null,
    });
  } catch { res.status(500).json({ error: 'Failed to load preview' }); }
});

/**
 * Owners whose business page (/profile/:ownerId) is public, for the sitemap
 * (audit F-009). Same rule as the business preview above: a non-private
 * business with a live paid plan (one day of grace, like the site sitemap).
 */
router.get('/sitemap/businesses', async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? `AND b.owner_id ${REAL_OWNER}` : '';
    const { rows } = await pool.query(
      `SELECT b.owner_id, MAX(b.updated_at) AS updated_at
         FROM businesses b
        WHERE b.visibility <> 'private' AND ${ownerActiveSql('b.owner_id')} ${realFilter}
          AND EXISTS (SELECT 1 FROM business_subscriptions s
                       WHERE s.business_id = b.id AND ${liveSubscriptionSql('s')})
        GROUP BY b.owner_id ORDER BY MAX(b.updated_at) DESC LIMIT 5000`,
    );
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(rows.map((r) => ({ owner_id: r.owner_id, updated_at: r.updated_at })));
  } catch { res.status(500).json({ error: 'Failed to load sitemap data' }); }
});

module.exports = router;
