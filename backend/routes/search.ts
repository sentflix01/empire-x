/**
 * routes/search.ts — Cross-entity full-text search
 * Uses tsvector GIN indexes (migrate32) for queries ≥ 3 chars.
 * Falls back to ILIKE when search_vector column not yet present.
 *
 * Types: users, products, showrooms, businesses, posts (or all). With lat/lon,
 * sort=distance puts the nearest first and radius_km (1–200 km, 0.5 km steps;
 * smaller values are raised to 1 km) limits the area. Distances, the filter and
 * the sort are computed between ~1 km grid cells (viewer and target snapped)
 * except for a business whose street address is public, which keeps its exact
 * pin. Businesses and sites use the business's map pin. Every distance that leaves
 * the server is rounded to 0.5 km (lib/locationPrivacy.ts).
 */
import { Router } from 'express';
import { liveSubscriptionSql } from '../lib/liveBusinessSql';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { optionalAuth } from '../middleware/auth';
import { announcementLiveSql, notPrivateBusinessSql, ownerActiveSql, productNotPrivateSql } from '../lib/siteVisibility';
import { feedFilterSql } from '../lib/socialGraph';
import { addressPublicSql, clampRadiusKm, haversineSql, roundedDistanceKm, snapPoint, snappedCoordinateSql } from '../lib/locationPrivacy';
import { sharedWithSql } from '../lib/locationSharing';
import { amharicBusinessMatches } from '../lib/amharicBusinessSearch';

const router = Router();

const SORTS = new Set(['relevance', 'recent', 'distance', 'price_asc', 'price_desc']);
const TYPES = new Set(['all', 'users', 'products', 'showrooms', 'businesses', 'posts']);

function toTsQuery(q: string): string|null {
  const t = q.replace(/[^\w\s]/g,' ').trim().split(/\s+/).filter(Boolean);
  return t.length ? t.join(' & ') : null;
}
/**
 * Distance SQL with the coordinates and radius as bound parameters, starting at
 * $firstIndex. They were once written into the SQL, so a negative value made
 * `col--54.4`, which Postgres reads as a comment.
 *
 * The distance, the radius filter and the distance sort are computed between
 * grid cells: the row's pin is snapped in SQL and the viewer's point is
 * snapped before it is bound (lib/locationPrivacy.ts, NB-006). With
 * `exactWhen` (SQL true for a business whose street address is public) those
 * rows use the exact pin and the exact viewer point instead; the params are
 * then [exact lat, exact lon, cell lat, cell lon].
 */
interface GeoSql { expr: string|null; sel: string; flt: string; params: number[] }
function geoSql(lc: string, lonc: string, lat: number|null, lon: number|null, radius: number|null, firstIndex: number, exactWhen: string|null = null): GeoSql {
  if (lat==null||lon==null) return { expr: null, sel: ',NULL AS distance_km', flt: '', params: [] };
  const cell=snapPoint({ lat, lon });
  let expr: string; let params: number[];
  if (exactWhen) {
    const la=`$${firstIndex}::float8`, lo=`$${firstIndex+1}::float8`, cla=`$${firstIndex+2}::float8`, clo=`$${firstIndex+3}::float8`;
    expr=`(CASE WHEN ${exactWhen} THEN ${haversineSql(la,lo,lc,lonc)} ELSE ${haversineSql(cla,clo,snappedCoordinateSql(lc),snappedCoordinateSql(lonc))} END)`;
    params=[lat,lon,cell.lat,cell.lon];
  } else {
    const cla=`$${firstIndex}::float8`, clo=`$${firstIndex+1}::float8`;
    expr=haversineSql(cla,clo,snappedCoordinateSql(lc),snappedCoordinateSql(lonc));
    params=[cell.lat,cell.lon];
  }
  let flt='';
  if (radius!=null&&Number.isFinite(radius)&&radius>0) { flt=`AND ${lc} IS NOT NULL AND ${expr}<=$${firstIndex+params.length}::float8`; params.push(radius); }
  return { expr, sel: `,ROUND(CAST(${expr} AS NUMERIC),1) AS distance_km`, flt, params };
}
/** Nearest first; rows in the same cell keep a stable, non-location order (`tie`). */
function oBy(def: string, lc: string, distExpr: string|null, pc: string|null, sort: string, tie: string): string {
  if (sort==='distance'&&distExpr) return `${lc} IS NULL,${distExpr} ASC,${tie}`;
  if (sort==='recent') return 'created_at DESC';
  if (sort==='price_asc'&&pc) return `${pc} ASC NULLS LAST`;
  if (sort==='price_desc'&&pc) return `${pc} DESC NULLS LAST`;
  return def;
}

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const query = req.query as Record<string,string>;
  const { q, date_from, date_to, price_min, price_max, lat, lon, radius_km, limit='20' } = query;
  const type = TYPES.has(query.type) ? query.type : 'all';
  const sort = SORTS.has(query.sort) ? query.sort : 'relevance';
  if (!q||q.trim().length<2) { res.status(400).json({ error: 'Query must be at least 2 characters' }); return; }
  const raw=q.trim(), ilike=`%${raw}%`, tsQ=toTsQuery(raw), useFTS=raw.length>=3&&tsQ!==null;
  const lim=Math.min(parseInt(limit)||20,50);
  const uL=lat!=null&&!isNaN(parseFloat(lat))?parseFloat(lat):null, uLon=lon!=null&&!isNaN(parseFloat(lon))?parseFloat(lon):null;
  const sL=uL!=null&&uL>=-90&&uL<=90?uL:null, sLon=uLon!=null&&uLon>=-180&&uLon<=180?uLon:null;
  const rParsed=radius_km?parseFloat(radius_km):NaN;
  // At least 1 km in 0.5 km steps (smaller values are raised to 1 km); above 200 km the filter is ignored.
  const radius=Number.isFinite(rParsed)&&rParsed>0&&rParsed<=200?clampRadiusKm(rParsed,200):null;
  // People who turned off "appear in search", and anyone blocked either way, are left out.
  const viewerId = typeof req.user?.id === 'string' && /^[0-9a-f-]{36}$/i.test(req.user.id) ? req.user.id : null;
  // The viewer id is bound as $3 in every people query ($1 is the search term, $2 the limit).
  const viewerParams = viewerId ? [viewerId] : [];
  const realUserFilter=(req.realOnly?'AND u.is_seed=FALSE AND u.is_demo=FALSE':'')
    + (viewerId ? ' AND (up.user_id=$3 OR COALESCE(up.searchable, TRUE)) AND NOT EXISTS (SELECT 1 FROM blocks sb WHERE (sb.blocker_id=$3 AND sb.blocked_id=up.user_id) OR (sb.blocker_id=up.user_id AND sb.blocked_id=$3))' : ' AND COALESCE(up.searchable, TRUE)');
  const realProductFilter=req.realOnly?`AND p.seller_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)
    AND ((p.business_id IS NULL AND p.showroom_id IS NULL) OR EXISTS (
      SELECT 1 FROM business_subscriptions paid_sub
      WHERE paid_sub.business_id=COALESCE(p.business_id,(SELECT s.business_id FROM showrooms s WHERE s.id=p.showroom_id))
        AND ${liveSubscriptionSql('paid_sub')}))`:'';
  const realShowroomFilter=req.realOnly?`AND s.owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)
    AND EXISTS (SELECT 1 FROM business_subscriptions paid_sub
      WHERE paid_sub.business_id=s.business_id AND ${liveSubscriptionSql('paid_sub')})`:'';
  // Posts removed by moderators never show (NB-005).
  const realPostFilter='AND p.removed_at IS NULL '+(req.realOnly?'AND p.author_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)':'');
  // Guests search businesses only: no personal profiles or posts, and no private businesses (decision §7).
  const guest=!req.user;
  const guestProductFilter=guest?`AND ${productNotPrivateSql('p')}`:'';
  const guestShowroomFilter=guest?`AND ${notPrivateBusinessSql('s.business_id')}`:'';
  const R: Record<string,unknown[]> = {};
  try {
    if (guest&&(type==='all'||type==='users')) R.users=[];
    else if (type==='all'||type==='users') {
      const geo=geoSql('ls.latitude','ls.longitude',sL,sLon,radius,3+viewerParams.length);
      const ds=geo.sel, df=geo.flt, ob=oBy('up.follower_count DESC','ls.latitude',geo.expr,null,sort,'up.user_id');
      const userParams=[...viewerParams,...geo.params];
      // A distance only for friends who share their location with the viewer (lib/locationSharing.ts).
      const sharedPlace=`LEFT JOIN location_sharing ls ON ls.user_id=up.user_id AND ${viewerId?sharedWithSql('$3','ls'):'FALSE'}`;
      let rows;
      if (useFTS) { try { ({rows}=await pool.query(`SELECT up.id,up.user_id,up.display_name,up.avatar_url,up.headline,up.is_verified,up.location,u.is_seed,ts_rank(up.search_vector,to_tsquery('english',$1)) AS rank ${ds} FROM user_profiles up JOIN users u ON u.id=up.user_id ${sharedPlace} WHERE up.search_vector@@to_tsquery('english',$1) ${df} ${realUserFilter} ORDER BY ${sort==='relevance'?'rank DESC,up.follower_count DESC':ob} LIMIT $2`,[tsQ,lim,...userParams])); } catch { ({rows}=await pool.query(`SELECT up.id,up.user_id,up.display_name,up.avatar_url,up.headline,up.is_verified,up.location,u.is_seed ${ds} FROM user_profiles up JOIN users u ON u.id=up.user_id ${sharedPlace} WHERE (up.display_name ILIKE $1 OR up.headline ILIKE $1 OR up.bio ILIKE $1) ${df} ${realUserFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...userParams])); } }
      else { ({rows}=await pool.query(`SELECT up.id,up.user_id,up.display_name,up.avatar_url,up.headline,up.is_verified,up.location,u.is_seed ${ds} FROM user_profiles up JOIN users u ON u.id=up.user_id ${sharedPlace} WHERE (up.display_name ILIKE $1 OR up.headline ILIKE $1 OR up.bio ILIKE $1) ${df} ${realUserFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...userParams])); }
      // One result per person: someone with a personal and business profiles matched once per profile.
      const seen = new Set<string>();
      // People get a distance rounded up to 0.5 km, never the 0.1 km value (DECISIONS.md, 2026-11-12).
      // The radius filter and distance sort above use the distance between grid cells (NB-006).
      R.users = (rows as Array<{ user_id: string; distance_km?: unknown }>)
        .filter((r) => { const k = String(r.user_id); if (seen.has(k)) return false; seen.add(k); return true; })
        .map((r) => r.distance_km == null ? r : { ...r, distance_km: roundedDistanceKm(Number(r.distance_km)), distance_approx: true });
    }
    if (type==='all'||type==='products') {
      const pC: string[]=[], pE: unknown[]=[];
      if (price_min) { pE.push(parseFloat(price_min)); pC.push(`p.price>=$${pE.length+2}`); }
      if (price_max) { pE.push(parseFloat(price_max)); pC.push(`p.price<=$${pE.length+2}`); }
      const pW=pC.length?'AND '+pC.join(' AND '):'';
      // Price params are $3/$4; the distance params follow them.
      const geo=geoSql('p.latitude','p.longitude',sL,sLon,radius,3+pE.length);
      const ds=geo.sel, df=geo.flt, ob=oBy('p.view_count DESC','p.latitude',geo.expr,'p.price',sort,'p.id');
      pE.push(...geo.params);
      let rows;
      if (useFTS) { try { ({rows}=await pool.query(`SELECT p.id,p.seller_id,p.title,p.description,p.price,p.currency,p.images,p.category,p.status,ts_rank(p.search_vector,to_tsquery('english',$1)) AS rank ${ds} FROM products p WHERE p.status='active' AND p.search_vector@@to_tsquery('english',$1) ${pW} ${df} ${realProductFilter} ${guestProductFilter} ORDER BY ${sort==='relevance'?'rank DESC,p.view_count DESC':ob} LIMIT $2`,[tsQ,lim,...pE])); } catch { ({rows}=await pool.query(`SELECT p.id,p.seller_id,p.title,p.description,p.price,p.currency,p.images,p.category,p.status ${ds} FROM products p WHERE p.status='active' AND (p.title ILIKE $1 OR p.description ILIKE $1 OR p.category ILIKE $1) ${pW} ${df} ${realProductFilter} ${guestProductFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...pE])); } }
      else { ({rows}=await pool.query(`SELECT p.id,p.seller_id,p.title,p.description,p.price,p.currency,p.images,p.category,p.status ${ds} FROM products p WHERE p.status='active' AND (p.title ILIKE $1 OR p.description ILIKE $1 OR p.category ILIKE $1) ${pW} ${df} ${realProductFilter} ${guestProductFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...pE])); }
      R.products = rows;
    }
    if (type==='all'||type==='showrooms') {
      // Distance comes from the site's business pin.
      // The full-text query binds $1-$3, the fallbacks $1-$2; the distance params follow.
      const geoFts=geoSql('sb.latitude','sb.longitude',sL,sLon,radius,4,addressPublicSql('sb'));
      const geo=geoSql('sb.latitude','sb.longitude',sL,sLon,radius,3,addressPublicSql('sb'));
      const showroomOrder = (g: GeoSql) => sort==='distance'&&g.expr ? oBy('s.view_count DESC','sb.latitude',g.expr,null,sort,'s.id') : sort==='recent'?'s.created_at DESC':'s.view_count DESC';
      const ob=showroomOrder(geo), obFts=showroomOrder(geoFts);
      const from = 'FROM showrooms s LEFT JOIN businesses sb ON sb.id=s.business_id';
      let rows;
      // The ILIKE pattern is $2 in the full-text query and $1 in the fallbacks.
      const ownerNameMatch = (param: string) => `EXISTS (SELECT 1 FROM user_profiles up WHERE up.user_id=s.owner_id AND up.display_name ILIKE ${param})`;
      if (useFTS) { try { ({rows}=await pool.query(`SELECT s.id,s.owner_id,s.business_id,s.slug,s.title,s.description,s.category,s.cover_image,s.logo_url,s.view_count${geoFts.sel},ts_rank(to_tsvector('english',coalesce(s.title,'')||' '||coalesce(s.description,'')),to_tsquery('english',$1)) AS rank ${from} WHERE s.status='published' AND (s.expires_at IS NULL OR s.expires_at > NOW()) AND (to_tsvector('english',coalesce(s.title,'')||' '||coalesce(s.description,''))@@to_tsquery('english',$1) OR s.title ILIKE $2 OR s.description ILIKE $2 OR ${ownerNameMatch('$2')}) ${geoFts.flt} ${realShowroomFilter} ${guestShowroomFilter} ORDER BY ${sort==='relevance'?'rank DESC,s.view_count DESC':obFts} LIMIT $3`,[tsQ,ilike,lim,...geoFts.params])); } catch { ({rows}=await pool.query(`SELECT s.id,s.owner_id,s.business_id,s.slug,s.title,s.description,s.category,s.cover_image,s.logo_url,s.view_count${geo.sel} ${from} WHERE s.status='published' AND (s.expires_at IS NULL OR s.expires_at > NOW()) AND (s.title ILIKE $1 OR s.description ILIKE $1 OR ${ownerNameMatch('$1')}) ${geo.flt} ${realShowroomFilter} ${guestShowroomFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...geo.params])); } }
      else { ({rows}=await pool.query(`SELECT s.id,s.owner_id,s.business_id,s.slug,s.title,s.description,s.category,s.cover_image,s.logo_url,s.view_count${geo.sel} ${from} WHERE s.status='published' AND (s.expires_at IS NULL OR s.expires_at > NOW()) AND (s.title ILIKE $1 OR s.description ILIKE $1 OR ${ownerNameMatch('$1')}) ${geo.flt} ${realShowroomFilter} ${guestShowroomFilter} ORDER BY ${ob} LIMIT $2`,[ilike,lim,...geo.params])); }
      R.showrooms = rows;
    }
    if (type==='all'||type==='businesses') {
      // Businesses on a paid plan, found by name, category or description; distance from their pin.
      // An Amharic search ("ቡና ቤት") also finds the English type or category it means.
      // $1 is the pattern, $2 the limit; then those types and categories, when there are any; then the distance params.
      const named=amharicBusinessMatches(raw);
      const namedParams=named.types.length||named.categories.length?[named.types,named.categories]:[];
      const namedSql=namedParams.length?' OR b.business_type=ANY($3::text[]) OR b.business_main_category=ANY($4::text[])':'';
      const geo=geoSql('b.latitude','b.longitude',sL,sLon,radius,3+namedParams.length,addressPublicSql('b'));
      const ds=geo.sel, df=geo.flt;
      const ob=sort==='distance'&&geo.expr ? oBy('b.created_at DESC','b.latitude',geo.expr,null,sort,'b.id') : sort==='recent'?'b.created_at DESC':'(b.business_name ILIKE $1) DESC,b.created_at DESC';
      const realBizFilter=req.realOnly?'AND b.owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)':'';
      const guestBizFilter=guest?"AND b.visibility='public'":'';
      const { rows } = await pool.query(
        `SELECT b.id,b.owner_id,b.business_name,b.business_category,b.business_main_category,b.business_type,b.business_description,b.business_logo_url,b.created_at,b.average_rating,b.review_count${ds}
         FROM businesses b
         WHERE (b.business_name ILIKE $1 OR b.business_category ILIKE $1 OR b.business_main_category ILIKE $1 OR b.business_type ILIKE $1 OR b.business_description ILIKE $1${namedSql})
           AND EXISTS (SELECT 1 FROM business_subscriptions paid_sub WHERE paid_sub.business_id=b.id AND ${liveSubscriptionSql('paid_sub')})
           AND ${ownerActiveSql('b.owner_id')}
           ${df} ${realBizFilter} ${guestBizFilter}
         ORDER BY ${ob} LIMIT $2`,
        [ilike,lim,...namedParams,...geo.params],
      );
      R.businesses = rows;
    }
    if (guest&&(type==='all'||type==='posts')) R.posts=[];
    else if (type==='all'||type==='posts') {
      const dC: string[]=[], dP: unknown[]=[];
      if (date_from) { dP.push(date_from); dC.push(`p.created_at>=$${dP.length+2}`); }
      if (date_to)   { dP.push(date_to);   dC.push(`p.created_at<=$${dP.length+2}`); }
      const dW=dC.length?'AND '+dC.join(' AND '):'';
      // The feed's rules apply to found posts too (QA pass 3, T-3): the author's "who sees my posts", blocks, mutes,
      // hidden posts, and announcements only of live sites. The viewer is bound after the date values.
      dP.push(req.user!.id);
      const vis=`AND ${feedFilterSql(`$${dP.length+2}`)} AND ${announcementLiveSql('p')}`;
      let rows;
      if (useFTS) { try { ({rows}=await pool.query(`SELECT p.id,p.author_id,p.author_name,p.author_avatar,p.content,p.post_type,p.like_count,p.comment_count,p.created_at,ts_rank(p.search_vector,to_tsquery('english',$1)) AS rank FROM posts p WHERE p.search_vector@@to_tsquery('english',$1) ${dW} ${realPostFilter} ${vis} ORDER BY ${sort==='recent'?'p.created_at DESC':'rank DESC,p.like_count DESC'} LIMIT $2`,[tsQ,lim,...dP])); } catch { ({rows}=await pool.query(`SELECT p.id,p.author_id,p.author_name,p.content,p.post_type,p.like_count,p.comment_count,p.created_at FROM posts p WHERE p.content ILIKE $1 ${dW} ${realPostFilter} ${vis} ORDER BY ${sort==='recent'?'p.created_at DESC':'p.like_count DESC'} LIMIT $2`,[ilike,lim,...dP])); } }
      else { ({rows}=await pool.query(`SELECT p.id,p.author_id,p.author_name,p.content,p.post_type,p.like_count,p.comment_count,p.created_at FROM posts p WHERE p.content ILIKE $1 ${dW} ${realPostFilter} ${vis} ORDER BY ${sort==='recent'?'p.created_at DESC':'p.like_count DESC'} LIMIT $2`,[ilike,lim,...dP])); }
      R.posts = rows;
    }
    // Distances leave the server rounded to 0.5 km; nobody's exact spot can be worked out.
    for (const k of ['users','products','showrooms','businesses']) {
      if (R[k]) R[k] = (R[k] as Record<string,unknown>[]).map((r) => ({ ...r, distance_km: roundedDistanceKm(r.distance_km) }));
    }
    res.json(R);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Search error');
    res.status(500).json({ error: 'Search failed' });
  }
});

module.exports = router;
