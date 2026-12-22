/**
 * lib/aiWorkspaceContext.ts — the data the AI guide can read for one question.
 *
 * The guide used to answer from a fixed prompt only, so it could describe pages
 * but not say anything about the user's own shop, orders or the marketplace.
 * Before each chat call the server now gathers a small, read-only snapshot:
 *
 *   - the signed-in user's own businesses, sites, products, sales and purchases
 *     (always scoped to req.user.id; never another user's private data)
 *   - unread notification count and latest titles
 *   - the product or site on the page being viewed
 *   - public marketplace / business / site search for the words in the question
 *
 * It is passed to the model as DATA with a list of SOURCES (app links) the
 * model may cite. Provider-agnostic: no tool calling, so OpenAI, Gemini and
 * Anthropic all work the same way. Every query is independent and fails soft,
 * so one missing table never breaks chat.
 *
 * Buyer and seller names, emails, phones and addresses are never selected.
 *
 * The snapshot goes to an outside AI company, so the user's own data is read
 * and sent only when the question is about it (asksAboutOwnData) and the user
 * has not switched it off in the assistant (audit NB-585). Notification titles
 * can name other people, so only the unread count is sent.
 */
import pool from '../db/pool';
import logger from './logger';

export interface AssistantSource {
  /** Short key the model cites, e.g. "P1". */
  key: string;
  label: string;
  /** App-relative link, always starting with "/". */
  href: string;
  kind: 'product' | 'business' | 'site' | 'order' | 'page';
}

export interface WorkspaceContextInput {
  userId: string;
  realOnly: boolean;
  /** The latest user message, used for search terms. */
  message: string;
  /** Route pattern from the client, e.g. "/products/[id]". */
  page?: string;
  /** The id or slug in the current URL, already validated by the route. */
  entityId?: string;
  /** Recent questions, so "and last week?" keeps its subject. Default: message. */
  recentQuestions?: string;
  /** False when the user switched account data off in the assistant. */
  accountData?: boolean;
}

export interface WorkspaceContext {
  text: string;
  sources: AssistantSource[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// English question words and filler that make poor search terms. Amharic text
// is kept as-is: Ethiopic words are matched directly with ILIKE.
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'what', 'which', 'where', 'when', 'who', 'how', 'why', 'can', 'could', 'would',
  'should', 'are', 'is', 'was', 'were', 'have', 'has', 'had', 'you', 'your', 'yours', 'mine', 'my', 'our',
  'any', 'some', 'there', 'this', 'that', 'these', 'those', 'from', 'about', 'into', 'than', 'then', 'them',
  'they', 'their', 'does', 'did', 'doing', 'show', 'find', 'list', 'tell', 'give', 'please', 'help', 'want',
  'need', 'like', 'sell', 'sells', 'selling', 'buy', 'buying', 'near', 'best', 'good', 'cheap', 'price',
  'prices', 'cost', 'much', 'many', 'more', 'most', 'also', 'just', 'only', 'all', 'get', 'got', 'make',
  'write', 'draft', 'create', 'product', 'products', 'item', 'items', 'shop', 'shops', 'store', 'stores',
  'seller', 'sellers', 'business', 'businesses', 'site', 'sites', 'showroom', 'showrooms', 'marketplace',
  'nodbusiness', 'app', 'page', 'me', 'i', 'a', 'an', 'to', 'of', 'in', 'on', 'it', 'do', 'be', 'or', 'not',
  'summarize', 'summary', 'month', 'week', 'today', 'last', 'this', 'order', 'orders', 'sales', 'stock',
]);

const OWN_THINGS = 'products?|shops?|stores?|business(?:es)?|sales?|orders?|purchases?|sites?|websites?|showrooms?|stock|inventory|items?|listings?|customers?|revenue|earnings|income|views|notifications?';
const OWN_DATA_EN = new RegExp([
  `\\b(?:my|our)\\b[^.?!]{0,40}\\b(?:${OWN_THINGS})\\b`,
  '\\b(?:sales|revenue|earnings|purchases|restock(?:ing)?|unread|low on stock|low stock|out of stock|sold out)\\b',
  '\\b(?:products|items|stock)\\b[^.?!]{0,20}\\b(?:low|running out)\\b',
  '\\b(?:have|did|do) i (?:sell|sold|buy|bought|order|ordered|earn|earned|have|own)\\b',
  '\\bi (?:sold|bought|ordered|earned)\\b',
].join('|'), 'i');
// Sales, order, purchase, stock, notification, and "my product / shop / business / mine".
const OWN_DATA_AM = /ሽያጭ|ትዕዛዝ|ትእዛዝ|ግዢ|ገዛሁ|ሸጥኩ|ክምችት|ማሳወቂያ|ምርቴ|ምርቶቼ|ሱቄ|ንግዴ|የእኔ|የኔ/;

/** Whether a question is about the user's own shop, orders or sales. */
export function asksAboutOwnData(question: string): boolean {
  return OWN_DATA_EN.test(question) || OWN_DATA_AM.test(question);
}

/** Up to four distinct search words from a question. */
export function extractSearchTerms(message: string): string[] {
  const words = message.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const terms: string[] = [];
  for (const word of words) {
    // Latin words need 3+ letters; Ethiopic letters are whole syllables, so
    // two-letter Amharic words such as "ቡና" (coffee) are meaningful.
    if (/^[a-z0-9]+$/.test(word) && word.length < 3) continue;
    if (STOPWORDS.has(word) || terms.includes(word)) continue;
    terms.push(word.slice(0, 40));
    if (terms.length === 4) break;
  }
  return terms;
}

/** One line of text, length-limited, safe to place inside the DATA block. */
function clip(value: unknown, max = 140): string {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function money(amount: unknown, currency: unknown): string {
  const n = Number(amount);
  return Number.isFinite(n) ? `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${clip(currency, 6) || 'ETB'}` : '';
}

function day(value: unknown): string {
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

/** Runs one query; on any error logs and returns no rows. */
async function rows<T = Record<string, unknown>>(label: string, sql: string, params: unknown[]): Promise<T[]> {
  try {
    const result = await pool.query(sql, params);
    return result.rows as T[];
  } catch (err) {
    logger.warn({ err: (err as Error).message, part: label }, 'AI workspace context query failed');
    return [];
  }
}

/** Same paid-plan rule as GET /api/products for real data (decision 2026-10-24). */
const PAID_PRODUCT_SQL = `((p.business_id IS NULL AND p.showroom_id IS NULL) OR EXISTS (
  SELECT 1 FROM business_subscriptions paid_sub
   WHERE paid_sub.business_id = COALESCE(p.business_id, (SELECT s.business_id FROM showrooms s WHERE s.id = p.showroom_id))
     AND paid_sub.tier <> 'freemium'
     AND paid_sub.current_period_end > NOW() - INTERVAL '24 hours'))`;

/** A site visitors can open: published, not expired, and (if it has a business) paid. */
const LIVE_SITE_SQL = `s.status = 'published' AND (s.expires_at IS NULL OR s.expires_at > NOW())
  AND (s.business_id IS NULL OR EXISTS (
    SELECT 1 FROM business_subscriptions live_sub
     WHERE live_sub.business_id = s.business_id AND live_sub.tier <> 'freemium'
       AND live_sub.current_period_end > NOW() - INTERVAL '24 hours'))`;

export async function buildWorkspaceContext(input: WorkspaceContextInput): Promise<WorkspaceContext> {
  const { userId, realOnly } = input;
  const sources: AssistantSource[] = [];
  const counters: Record<AssistantSource['kind'], number> = { product: 0, business: 0, site: 0, order: 0, page: 0 };
  const prefix: Record<AssistantSource['kind'], string> = { product: 'P', business: 'B', site: 'S', order: 'O', page: 'G' };
  const cite = (kind: AssistantSource['kind'], label: string, href: string): string => {
    const existing = sources.find((s) => s.href === href);
    if (existing) return existing.key;
    counters[kind] += 1;
    const key = `${prefix[kind]}${counters[kind]}`;
    sources.push({ key, label: clip(label, 80), href, kind });
    return key;
  };

  const account = input.accountData !== false && asksAboutOwnData(input.recentQuestions ?? input.message);
  const ownRows = (label: string, sql: string) => (account ? rows(label, sql, [userId]) : Promise.resolve([]));

  const terms = extractSearchTerms(input.message);
  const patterns = terms.map((t) => `%${t.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  const realSeller = realOnly ? 'AND seller_u.is_seed = FALSE AND seller_u.is_demo = FALSE' : '';

  const productId = input.page === '/products/[id]' && input.entityId && UUID_RE.test(input.entityId) ? input.entityId : null;
  const siteSlug = input.page === '/showroom/[slug]' && input.entityId && !UUID_RE.test(input.entityId) ? input.entityId : null;
  const siteId = input.page === '/showrooms/[id]' && input.entityId && UUID_RE.test(input.entityId) ? input.entityId : null;

  const [
    businesses, sites, productStats, myProducts, salesByStatus, recentSales, recentPurchases,
    unread, currentProduct, currentSite, foundProducts, foundBusinesses, foundSites,
  ] = await Promise.all([
    ownRows('my_businesses', 'SELECT id, business_name, business_category FROM businesses WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 5'),
    ownRows('my_sites', 'SELECT id, title, slug, status, view_count, expires_at FROM showrooms WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 5'),
    ownRows('my_product_stats', `SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'active')::int AS active,
        COUNT(*) FILTER (WHERE status = 'sold_out' OR stock = 0)::int AS out_of_stock,
        COUNT(*) FILTER (WHERE status = 'draft')::int AS drafts
      FROM products WHERE seller_id = $1`),
    ownRows('my_products', `SELECT id, title, price, currency, stock, status, view_count, average_rating, review_count
      FROM products WHERE seller_id = $1 ORDER BY (stock <= 3 AND status <> 'draft') DESC, created_at DESC LIMIT 8`),
    ownRows('sales_30d', `SELECT status, currency, COUNT(*)::int AS n, COALESCE(SUM(total_price), 0) AS total
      FROM orders WHERE seller_id = $1 AND created_at > NOW() - INTERVAL '30 days' GROUP BY status, currency ORDER BY n DESC`),
    ownRows('recent_sales', `SELECT id, product_title, quantity, total_price, currency, status, created_at
      FROM orders WHERE seller_id = $1 ORDER BY created_at DESC LIMIT 5`),
    ownRows('recent_purchases', `SELECT id, product_title, quantity, total_price, currency, status, created_at
      FROM orders WHERE buyer_id = $1 ORDER BY created_at DESC LIMIT 5`),
    ownRows('unread_notifications', 'SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = FALSE'),
    productId
      ? rows('current_product', `SELECT p.id, p.title, p.description, p.price, p.currency, p.stock, p.status, p.category,
            p.average_rating, p.review_count, p.seller_id = $2 AS is_mine
          FROM products p JOIN users seller_u ON seller_u.id = p.seller_id
         WHERE p.id = $1 AND (p.seller_id = $2 OR (p.status IN ('active','sold_out') ${realSeller}
           ${realOnly ? `AND ${PAID_PRODUCT_SQL}` : ''}))`, [productId, userId])
      : Promise.resolve([]),
    siteSlug || siteId
      ? rows('current_site', `SELECT s.id, s.title, s.slug, s.description, s.category, s.status, s.owner_id = $2 AS is_mine
          FROM showrooms s WHERE ${siteSlug ? 's.slug = $1' : 's.id = $1'} AND (s.owner_id = $2 OR (${LIVE_SITE_SQL}))`,
        [siteSlug ?? siteId, userId])
      : Promise.resolve([]),
    patterns.length
      ? rows('search_products', `SELECT p.id, p.title, p.price, p.currency, p.stock, p.category, p.average_rating, p.review_count
          FROM products p JOIN users seller_u ON seller_u.id = p.seller_id
         WHERE p.status IN ('active','sold_out') ${realSeller} ${realOnly ? `AND ${PAID_PRODUCT_SQL}` : ''}
           AND (p.title ILIKE ANY($1) OR p.category ILIKE ANY($1) OR p.description ILIKE ANY($1) OR p.tags ILIKE ANY($1))
         ORDER BY (p.title ILIKE ANY($1)) DESC, p.view_count DESC LIMIT 6`, [patterns])
      : Promise.resolve([]),
    patterns.length
      ? rows('search_businesses', `SELECT b.id, b.owner_id, b.business_name, b.business_category, b.business_description, b.average_rating
          FROM businesses b JOIN users owner_u ON owner_u.id = b.owner_id
         WHERE (b.business_name ILIKE ANY($1) OR b.business_category ILIKE ANY($1) OR b.business_description ILIKE ANY($1))
           ${realOnly ? 'AND owner_u.is_seed = FALSE AND owner_u.is_demo = FALSE' : ''}
         ORDER BY (b.business_name ILIKE ANY($1)) DESC LIMIT 4`, [patterns])
      : Promise.resolve([]),
    patterns.length
      ? rows('search_sites', `SELECT s.id, s.title, s.slug, s.category FROM showrooms s JOIN users owner_u ON owner_u.id = s.owner_id
         WHERE ${LIVE_SITE_SQL} AND (s.title ILIKE ANY($1) OR s.category ILIKE ANY($1) OR s.description ILIKE ANY($1))
           ${realOnly ? 'AND owner_u.is_seed = FALSE AND owner_u.is_demo = FALSE' : ''}
         ORDER BY s.view_count DESC LIMIT 4`, [patterns])
      : Promise.resolve([]),
  ]);

  const lines: string[] = [];
  const add = (heading: string, items: string[]) => { if (items.length) lines.push(`## ${heading}`, ...items, ''); };
  const siteHref = (s: Record<string, unknown>) => (s.slug ? `/showroom/${s.slug}` : `/showrooms/${s.id}`);

  if (currentProduct[0]) {
    const p = currentProduct[0];
    const key = cite('product', String(p.title), `/products/${p.id}`);
    add('Product on the current page', [
      `[${key}] ${clip(p.title)} — ${money(p.price, p.currency)}; stock ${p.stock}; status ${p.status}; category ${clip(p.category, 40) || 'none'}; rating ${Number(p.average_rating || 0).toFixed(1)} from ${p.review_count ?? 0} reviews; ${p.is_mine ? 'this is the user\'s own product' : 'sold by another seller'}.`,
      `Description: ${clip(p.description, 500) || '(none)'}`,
    ]);
  }
  if (currentSite[0]) {
    const s = currentSite[0];
    const key = cite('site', String(s.title), siteHref(s));
    add('Site on the current page', [
      `[${key}] ${clip(s.title)} — category ${clip(s.category, 40)}; status ${s.status}; ${s.is_mine ? 'the user owns this site' : 'owned by another business'}.`,
      `Description: ${clip(s.description, 400) || '(none)'}`,
    ]);
  }

  add('User\'s businesses', businesses.map((b) => `- ${clip(b.business_name, 80)} (${clip(b.business_category, 40)})`));
  add('User\'s sites', sites.map((s) => `- [${cite('site', String(s.title), siteHref(s))}] ${clip(s.title, 80)} — ${s.status}, ${s.view_count ?? 0} views${s.expires_at ? `, expires ${day(s.expires_at)}` : ''}`));

  const stats = productStats[0];
  if (stats && Number(stats.total) > 0) {
    add('User\'s products', [
      `Totals: ${stats.total} listed, ${stats.active} active, ${stats.out_of_stock} sold out or 0 stock, ${stats.drafts} drafts.`,
      ...myProducts.map((p) => `- [${cite('product', String(p.title), `/products/${p.id}`)}] ${clip(p.title, 80)} — ${money(p.price, p.currency)}; stock ${p.stock}${Number(p.stock) <= 3 && p.status !== 'draft' ? ' (LOW)' : ''}; ${p.status}; ${p.view_count ?? 0} views; rating ${Number(p.average_rating || 0).toFixed(1)} (${p.review_count ?? 0})`),
    ]);
  } else if (account) {
    lines.push('## User\'s products', 'None listed yet.', '');
  }
  if (!account) {
    lines.push('## User\'s account data', input.accountData === false
      ? 'Switched off by the user in this assistant. If they ask about their own shop, orders or sales, say it can be switched on under this chat.'
      : 'Not included: this question did not seem to be about it. If the user wants it, ask them to say "my sales", "my orders" or "my products".', '');
  }

  add('User\'s sales, last 30 days (by status and currency; do not add different currencies together)',
    salesByStatus.map((r) => `- ${r.status}: ${r.n} orders, ${money(r.total, r.currency)}`));
  if (recentSales.length) cite('page', 'My sales', '/orders');
  add('User\'s 5 most recent sales', recentSales.map((o) => `- ${day(o.created_at)} ${clip(o.product_title, 60)} ×${o.quantity ?? 1} — ${money(o.total_price, o.currency)}, ${o.status}`));
  if (recentPurchases.length) cite('page', 'My purchases', '/orders');
  add('User\'s 5 most recent purchases', recentPurchases.map((o) => `- ${day(o.created_at)} ${clip(o.product_title, 60)} ×${o.quantity ?? 1} — ${money(o.total_price, o.currency)}, ${o.status}`));

  const unreadCount = Number(unread[0]?.n ?? 0);
  if (unreadCount) cite('page', 'Notifications', '/notifications');
  add('Unread notifications', unreadCount ? [`${unreadCount} unread.`] : []);

  if (terms.length) {
    const found = [
      ...foundProducts.map((p) => `- [${cite('product', String(p.title), `/products/${p.id}`)}] product: ${clip(p.title, 80)} — ${money(p.price, p.currency)}; ${Number(p.stock) > 0 ? `${p.stock} in stock` : 'out of stock'}; ${clip(p.category, 30)}; rating ${Number(p.average_rating || 0).toFixed(1)} (${p.review_count ?? 0})`),
      ...foundBusinesses.map((b) => `- [${cite('business', String(b.business_name), `/profile/${b.owner_id}?view=business`)}] business: ${clip(b.business_name, 80)} (${clip(b.business_category, 40)}) — ${clip(b.business_description, 120)}`),
      ...foundSites.map((s) => `- [${cite('site', String(s.title), siteHref(s))}] site: ${clip(s.title, 80)} (${clip(s.category, 40)})`),
    ];
    lines.push(`## Search results for: ${terms.join(', ')}`, ...(found.length ? found : ['No matching products, businesses or sites.']), '');
  }

  if (sources.length) {
    lines.push('## SOURCES (cite as [Title](href); use only these links)', ...sources.map((s) => `- ${s.key}: ${s.label} → ${s.href}`));
  }

  return { text: lines.join('\n').trim(), sources };
}
