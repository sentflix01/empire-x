/**
 * templateFeedPreview.ts: a template sample shaped as a business feed card
 * entry, so Studio's template step can show each template exactly as its
 * post will look in the business feed once published (owner, 14 Dec 2026).
 *
 * It builds the same fields the published site gives the feed
 * (ShowroomCreate's buildShowroomPayload, then lib/feedBusiness.ts), so the
 * preview cannot drift from the real card:
 *   - title, description (the hero subtitle), category, theme colour;
 *   - the cover picture (lib/showroomCover.ts);
 *   - the sections the Spotlight strip and the contact bar read;
 *   - the Spotlight set to every section the sample uses, once each, in page
 *     order, except what the card already shows (hero, contact, social links,
 *     map). So a Starter card shows the Starter sections and a Premium card the
 *     Premium ones (owner, 15 Dec 2026).
 * Sample photos are loaded small, because the cards are small.
 */
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import { showroomToFeedBusiness } from '@/lib/feedBusiness';
import { showroomCoverImage } from '@/lib/showroomCover';
import { ON_CARD_TYPES, canSpotlight } from '@/lib/spotlight';
import type { ShowroomTemplateSample } from '@/lib/showroomTemplateSamples';
import { smallCommonsPhoto, smallFlickrPhoto } from '@/lib/sampleCommonsPhotos';

type Row = Record<string, any>;

/** Photo widths for the card: the cover spans the card, the strip's photos are small. */
export interface PreviewPhotoWidths { cover: number; photo: number }
export const PREVIEW_PHOTO_WIDTHS: PreviewPhotoWidths = { cover: 640, photo: 320 };

const SAMPLE_PHOTO = /^https:\/\/images\.unsplash\.com\/.*[?&]nb-sample=1/;

/** A sample photo's address at a smaller width (never larger); any other address unchanged. */
export function smallSamplePhoto(url: string, width: number): string {
  if (url.startsWith('https://upload.wikimedia.org/') && /[?&]nb-sample=1/.test(url)) return smallCommonsPhoto(url, width);
  if (url.startsWith('https://live.staticflickr.com/') && /[?&]nb-sample=1/.test(url)) return smallFlickrPhoto(url, width);
  if (!SAMPLE_PHOTO.test(url)) return url;
  return url.replace(/([?&])w=(\d+)/, (whole, sep: string, w: string) => (Number(w) > width ? `${sep}w=${width}` : whole));
}

/** Every sample photo in the form data at `width` (strings, arrays and objects, any depth). */
function withSmallPhotos(value: unknown, width: number): unknown {
  if (typeof value === 'string') return smallSamplePhoto(value, width);
  if (Array.isArray(value)) return value.map((v) => withSmallPhotos(v, width));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Row).map(([k, v]) => [k, withSmallPhotos(v, width)]));
  }
  return value;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * The Spotlight tabs of a template's card: every section the sample uses that
 * the strip can draw, once each, in page order. ON_CARD_TYPES (shown elsewhere
 * on the card) are never tabs; canSpotlight already leaves them out.
 */
export function templateSpotlightTabs(activeSections: readonly string[]): string[] {
  return [...new Set(activeSections)].filter((type) => !ON_CARD_TYPES.includes(type) && canSpotlight(type));
}

/** The feed card entry for one template sample. */
export function templateFeedBusiness(
  sample: ShowroomTemplateSample,
  opts: { templateId: string; category: string; widths?: PreviewPhotoWidths },
): Row & { id: string } {
  const widths = opts.widths ?? PREVIEW_PHOTO_WIDTHS;
  const fields = sample.formData ?? {};
  const cover = showroomCoverImage(fields, sample.activeSections);
  const small = withSmallPhotos(fields, widths.photo) as Row;
  const title = String(fields.title ?? '').trim();
  const tabs = templateSpotlightTabs(sample.activeSections);
  const entry = showroomToFeedBusiness({
    id: `template-${opts.templateId}-${sample.id}`,
    owner_id: '',
    business_id: null,
    title,
    category: opts.category,
    theme_color: typeof fields.heroBg === 'string' && HEX.test(fields.heroBg) ? fields.heroBg : undefined,
    logo_url: '',
    cover_image: cover ? smallSamplePhoto(cover, widths.cover) : '',
    description: String(fields.subtitle ?? '').slice(0, 1000),
    sections: serializeShowroomSections(sample.activeSections, small),
    slug: '',
    spotlight_mode: tabs.length > 1 ? 'carousel' : tabs.length === 1 ? 'single' : null,
    spotlight_section_ids: tabs,
  });
  return { ...entry, id: String(entry.id) };
}
