/**
 * Turns one selling section into the small cards the Spotlight strip shows,
 * so every section type fits the same fixed-height frame:
 *   - catalogue, items, menu, services, packages, events: item cards
 *     (picture, name, price, Order/Book/View);
 *   - gallery and portfolio: picture cards;
 *   - offer, about and story: one wide card (picture and shortened text);
 *   - the other section types an owner may choose (team, FAQ, hours, branches,
 *     request forms…): see each case below.
 * Which section is shown is decided by lib/spotlight.ts.
 */
import { sectionItemBuyPayload, isGetQuote, periodSuffix, type BuyPayload } from '@/lib/sectionItemPurchase';
// Straight from the renderer (not lib/spotlight, which uses spotlightTiles to
// decide what has content).
import { isCatalogueSection } from '@/components/showroom/SectionRenderer';
import { youtubeEmbedUrl, youtubeThumbnail } from '@/lib/youtube';
import { formatTime, readOpeningHours, type DayHours } from '@/lib/openingHours';

export type TileKind = 'item' | 'picture' | 'wide' | 'video' | 'placeholder' | 'visit';

export interface SpotlightTile {
  key: string;
  kind: TileKind;
  title: string;
  subtitle?: string;
  price?: string;
  image?: string;
  /** Opens the item's own page (catalogue products). */
  href?: string;
  /** What Order/Book sends to the buy sheet; null means no button. */
  buy?: Record<string, any> | BuyPayload | null;
  /** Button label: Order, Book, or Get quote. */
  action?: 'Order' | 'Book' | 'Get quote';
  /** Video tiles: the privacy-friendly YouTube player URL. */
  video?: string;
  /** Placeholder tiles (owner's Studio preview only): the section to fill in. */
  section?: string;
}

const list = (v: unknown): Array<Record<string, any>> => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const text = (...v: unknown[]) => {
  for (const x of v) if (typeof x === 'string' && x.trim()) return x.trim();
  return undefined;
};

/** First picture of a product (`images` is a JSON array, a URL or an array). */
export function firstImage(images: unknown): string | undefined {
  if (Array.isArray(images)) return text(images[0]);
  if (typeof images !== 'string' || !images.trim()) return undefined;
  try {
    const parsed = JSON.parse(images);
    return Array.isArray(parsed) ? text(parsed[0]) : text(parsed);
  } catch {
    return images.trim();
  }
}

function money(price: unknown, currency?: unknown): string | undefined {
  if (price === null || price === undefined || price === '') return undefined;
  const n = Number(price);
  if (Number.isFinite(n)) return `${n.toLocaleString()} ${text(currency) ?? 'ETB'}`;
  return text(price);
}

function itemTile(it: Record<string, any>, i: number, prefix: string, fallback: string, image?: unknown): SpotlightTile {
  const quote = isGetQuote(it);
  const buy = sectionItemBuyPayload(it, fallback);
  return {
    key: `${prefix}-${i}`,
    kind: 'item',
    title: text(it.name, it.title) ?? fallback,
    subtitle: text(it.desc, it.description),
    price: quote ? undefined : text(it.price === undefined ? undefined : String(it.price)),
    image: text(image),
    buy: quote ? null : buy,
    action: quote ? 'Get quote' : buy ? 'Order' : undefined,
  };
}

/** The cards for one section. `products` fills catalogue sections. */
export function spotlightTiles(section: Record<string, any>, products: Array<Record<string, any>> = []): SpotlightTile[] {
  const type = String(section?.type ?? '');
  if (isCatalogueSection(type)) {
    return products.map((p, i) => ({
      key: `p-${p.id ?? i}`,
      kind: 'item' as const,
      title: text(p.title, p.name) ?? 'Product',
      price: money(p.price, p.currency),
      image: firstImage(p.images ?? p.image_url),
      href: p.id ? `/products/${p.id}` : undefined,
      buy: p,
      action: 'Order' as const,
    }));
  }
  switch (type) {
    case 'items':
      return list(section.items).filter((it) => text(it.name, it.title)).map((it, i) => itemTile(it, i, 'it', 'Item', it.image ?? it.photo));
    case 'menu': {
      const dishes = list(section.dishes).filter((d) => text(d.name));
      const rows = dishes.length > 0 ? dishes : list(section.items).filter((d) => text(d.name, d.title));
      return rows.map((d, i) => itemTile(d, i, 'dish', 'Dish', d.photo ?? d.image));
    }
    case 'services':
      return [...list(section.services), ...list(section.items)]
        .filter((s) => text(s.name, s.title))
        .map((s, i) => itemTile(s, i, 'svc', 'Service', s.image ?? s.photo));
    case 'pricing':
      return list(section.plans).filter((p) => text(p.name)).map((p, i) => {
        const t = itemTile(p, i, 'plan', 'Plan', p.image);
        return { ...t, subtitle: text(p.features)?.split(',').map((f) => f.trim()).filter(Boolean).join(' · '), price: t.price ? `${t.price}${periodSuffix(p.period)}` : t.price };
      });
    case 'event_schedule':
      return list(section.events).filter((e) => text(e.title)).map((e, i) => ({
        key: `ev-${i}`,
        kind: 'item' as const,
        title: text(e.title) ?? 'Event',
        subtitle: [text(e.date), e.seats ? `${e.seats} seats` : undefined].filter(Boolean).join(' · ') || undefined,
        price: text(e.price),
        image: text(e.image, e.photo),
        buy: { title: text(e.title) ?? 'Event', listed_price: e.price, product_id: e.product_id },
        action: 'Book' as const,
      }));
    case 'gallery':
      return list(section.galleryImages).filter((g) => text(g.url)).map((g, i) => ({
        key: `g-${i}`, kind: 'picture' as const, title: text(g.caption) ?? '', image: text(g.url),
      }));
    case 'portfolio':
      return list(section.portfolio).filter((p) => text(p.title, p.image)).map((p, i) => ({
        key: `w-${i}`, kind: 'picture' as const, title: text(p.title) ?? '', subtitle: text(p.client), image: text(p.image),
      }));
    case 'offer':
      return section.offerTitle
        ? [{ key: 'offer', kind: 'wide' as const, title: String(section.offerTitle), subtitle: text(section.offerDesc), image: text(section.offerPhoto) }]
        : [];
    case 'about': case 'story':
      return [{
        key: 'about', kind: 'wide',
        title: text(section.aboutTitle, section.title) ?? 'About us',
        subtitle: text(section.aboutDesc, section.content),
        image: text(section.aboutImage),
      }];

    // ── All other section types: renderers for chosen-mode spotlight ────────

    case 'team': {
      const members = list(section.members).filter((m) => text(m.name));
      return members.map((m, i) => ({
        key: `tm-${i}`, kind: 'picture' as const,
        title: text(m.name) ?? 'Team member',
        subtitle: text(m.role),
        image: text(m.image),
      }));
    }

    case 'faq': {
      const faqs = [...list(section.faqs), ...list(section.items)]
        .filter((f) => text(f.question, f.title));
      return faqs.map((f, i) => ({
        key: `faq-${i}`, kind: 'wide' as const,
        title: text(f.question, f.title) ?? 'Question',
        subtitle: text(f.answer, f.desc),
      }));
    }

    case 'features': {
      const features = [...list(section.features), ...list(section.items)]
        .filter((f) => text(f.name, f.title));
      return features.map((f, i) => ({
        key: `feat-${i}`, kind: 'item' as const,
        title: text(f.name, f.title) ?? 'Feature',
        subtitle: text(f.desc, f.description),
        image: text(f.image),
      }));
    }

    case 'stats': {
      // `value`: sites made from the premium sample before 15 Nov 2026.
      const stats = list(section.stats).filter((s) => text(s.number, s.value));
      return stats.map((s, i) => ({
        key: `st-${i}`, kind: 'item' as const,
        title: text(s.number, s.value) ?? '',
        subtitle: text(s.label),
      }));
    }

    case 'before_after': {
      const pairs = list(section.baPairs).filter((p) => text(p.after, p.before));
      return pairs.map((p, i) => ({
        key: `ba-${i}`, kind: 'picture' as const,
        title: text(p.label) ?? 'After',
        image: text(p.after, p.before),
      }));
    }

    case 'certifications': {
      const certs = list(section.certs).filter((c) => text(c.name));
      return certs.map((c, i) => ({
        key: `cert-${i}`, kind: 'item' as const,
        title: text(c.name) ?? 'Certificate',
        subtitle: [text(c.issuer), text(c.year)].filter(Boolean).join(' · ') || undefined,
      }));
    }

    case 'brands': {
      const brands = list(section.brands).filter((b) => text(b.name));
      return brands.map((b, i) => ({
        key: `br-${i}`, kind: 'picture' as const,
        title: text(b.name) ?? 'Brand',
        image: text(b.logo),
      }));
    }

    case 'caseStudies': {
      const cases = list(section.caseStudies).filter((c) => text(c.title));
      return cases.map((c, i) => ({
        key: `cs-${i}`, kind: 'wide' as const,
        title: text(c.title) ?? 'Case study',
        subtitle: text(c.result, c.summary),
      }));
    }

    case 'partners': {
      const partners = list(section.partners).filter((p) => text(p.name));
      return partners.map((p, i) => ({
        key: `pt-${i}`, kind: 'picture' as const,
        title: text(p.name) ?? 'Partner',
        image: text(p.logo),
      }));
    }

    case 'awards': {
      const awards = list(section.awards).filter((a) => text(a.title));
      return awards.map((a, i) => ({
        key: `aw-${i}`, kind: 'item' as const,
        title: text(a.title) ?? 'Award',
        subtitle: text(a.detail),
      }));
    }

    case 'industries': {
      const industries = list(section.industries).filter((ind) => text(ind.name));
      return industries.map((ind, i) => ({
        key: `ind-${i}`, kind: 'item' as const,
        title: text(ind.name) ?? 'Industry',
        subtitle: text(ind.desc),
      }));
    }

    case 'process': {
      const steps = list(section.processSteps).filter((s) => text(s.title));
      return steps.map((s, i) => ({
        key: `pr-${i}`, kind: 'item' as const,
        title: text(s.title) ?? `Step ${i + 1}`,
        subtitle: text(s.desc),
      }));
    }

    case 'delivery': {
      const zones = list(section.deliveryZones).filter((z) => text(z.zone));
      if (zones.length > 0) {
        return zones.map((z, i) => ({
          key: `dz-${i}`, kind: 'item' as const,
          title: text(z.zone) ?? 'Zone',
          subtitle: text(z.time),
          price: text(z.fee),
        }));
      }
      return section.deliveryNote ? [{
        key: 'del-note', kind: 'wide' as const,
        title: 'Delivery',
        subtitle: text(section.deliveryNote),
      }] : [];
    }

    case 'job_openings': {
      const jobs = list(section.jobs).filter((j) => text(j.title));
      return jobs.map((j, i) => ({
        key: `job-${i}`, kind: 'item' as const,
        title: text(j.title) ?? 'Position',
        subtitle: [text(j.type), text(j.salary)].filter(Boolean).join(' · ') || text(j.desc),
      }));
    }

    case 'booking':
      return section.bookingTitle || section.bookingDesc ? [{
        key: 'book', kind: 'wide' as const,
        title: text(section.bookingTitle, section.title) ?? 'Book an appointment',
        subtitle: text(section.bookingDesc, section.content),
      }] : [];

    case 'video': {
      // The video itself plays in the card (owner, 17 Nov 2026); a link that
      // is not a YouTube video gives no tile, so the panel asks for one.
      const video = youtubeEmbedUrl(section.vidUrl);
      return video ? [{
        key: 'vid', kind: 'video' as const,
        title: text(section.vidTitle, section.title) ?? 'Watch',
        subtitle: text(section.vidDesc),
        image: youtubeThumbnail(section.vidUrl) ?? undefined,
        video,
      }] : [];
    }

    // ── Sections the templates use that the strip draws too (owner, 15 Dec 2026:
    // every tab the template step shows must work on a real card) ──────────

    case 'hours': {
      // Only real days and times; an hours section without them shows nothing
      // on the public page either.
      const week = readOpeningHours(section.openingHours);
      return week ? [{
        key: 'hours', kind: 'wide' as const,
        title: text(section.hoursTitle, section.title) ?? 'Opening hours',
        subtitle: hoursSummary(week),
      }] : [];
    }

    case 'payment_info':
      // The accounts themselves load on the website; the card shows the owner's note.
      return text(section.payNote) ? [{
        key: 'pay', kind: 'wide' as const,
        title: text(section.payTitle, section.title) ?? 'How to pay',
        subtitle: text(section.payNote),
      }] : [];

    case 'branches':
      return list(section.branches).filter((b) => text(b.name, b.address)).map((b, i) => ({
        key: `branch-${i}`, kind: 'item' as const,
        title: text(b.name, b.address) ?? 'Branch',
        subtitle: text(b.name) ? text(b.address, b.hours) : text(b.hours),
      }));

    case 'properties':
      return list(section.units).filter((u) => text(u.name)).map((u, i) => ({
        key: `unit-${i}`, kind: 'item' as const,
        title: text(u.name) ?? 'Property',
        subtitle: [text(u.unit_type), text(u.size)].filter(Boolean).join(' · ') || undefined,
        price: text(u.price),
        image: text(u.photo, u.image),
      }));

    case 'vehicles_for_sale':
      return list(section.vehicles).filter((v) => text(v.name)).map((v, i) => ({
        key: `car-${i}`, kind: 'item' as const,
        title: text(v.name) ?? 'Vehicle',
        subtitle: [text(v.year), text(v.mileage)].filter(Boolean).join(' · ') || undefined,
        price: text(v.price),
        image: text(v.photo, v.image),
      }));

    case 'animals':
      return list(section.animals).filter((a) => text(a.name)).map((a, i) => ({
        key: `animal-${i}`, kind: 'item' as const,
        title: text(a.name) ?? 'Animal',
        subtitle: [text(a.breed), text(a.age)].filter(Boolean).join(' · ') || undefined,
        price: text(a.price),
        image: text(a.photo, a.image),
      }));

    // Request forms and sections whose items live on the website (tours,
    // classes, rooms, rentals, gift cards): one card with the section's own
    // heading and description; "See all" opens the website.
    case 'quote_request':
      return introTile(section, 'quote', 'quoteTitle', 'quoteDesc', 'Get a quote', commaList(section.quoteServices));
    case 'catering':
      return introTile(section, 'catering', 'cateringTitle', 'cateringDesc', 'Catering');
    case 'event_request':
      return introTile(section, 'event', 'eventTitle', 'eventDesc', 'Check a date');
    case 'parcel_tracking':
      return introTile(section, 'track', 'trackTitle', 'trackDesc', 'Track your delivery');
    case 'school_application':
      return introTile(section, 'apply', 'applyTitle', 'applyDesc', 'Apply for a place', commaList(section.programs));
    case 'gift_cards':
      return introTile(section, 'gift', 'giftTitle', 'giftDesc', 'Gift cards');
    case 'tours':
      return introTile(section, 'tours', 'toursTitle', 'toursDesc', 'Tours');
    case 'classes':
      return introTile(section, 'classes', 'classesTitle', 'classesDesc', 'Classes');
    case 'rentals':
      return introTile(section, 'rentals', 'rentalsTitle', 'rentalsDesc', 'Rentals');
    case 'rooms': {
      const times = [text(section.checkInTime) && `Check-in ${text(section.checkInTime)}`, text(section.checkOutTime) && `Check-out ${text(section.checkOutTime)}`].filter(Boolean).join(' · ');
      return introTile(section, 'rooms', 'roomsTitle', 'roomsDesc', 'Rooms', times || undefined);
    }

    default:
      return [];
  }
}

/** "a, b, c" as "a · b · c"; undefined when empty. */
function commaList(v: unknown): string | undefined {
  const parts = String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/**
 * One wide card from a section's own heading and description (plus an extra
 * line). Needs a description or the extra line, so a bare heading never
 * becomes a tab that says nothing.
 */
function introTile(section: Record<string, any>, key: string, titleKey: string, descKey: string, fallback: string, extra?: string): SpotlightTile[] {
  const desc = text(section[descKey], section.content);
  const subtitle = [desc, extra].filter(Boolean).join('\n');
  return subtitle ? [{ key, kind: 'wide', title: text(section[titleKey], section.title) ?? fallback, subtitle }] : [];
}

/** Opening hours in a few lines: days with the same hours grouped ("Mon–Fri 8:00 AM – 6:00 PM"). */
export function hoursSummary(week: DayHours[]): string {
  const short = (day: string) => day.slice(0, 3);
  const value = (d: DayHours) => (d.open ? `${formatTime(d.from)} – ${formatTime(d.to)}` : 'Closed');
  const lines: string[] = [];
  let start = 0;
  for (let i = 1; i <= week.length; i += 1) {
    if (i === week.length || value(week[i]) !== value(week[start])) {
      const days = i - 1 === start ? short(week[start].day) : `${short(week[start].day)}–${short(week[i - 1].day)}`;
      lines.push(`${days} ${value(week[start])}`);
      start = i;
    }
  }
  return lines.join('\n');
}
