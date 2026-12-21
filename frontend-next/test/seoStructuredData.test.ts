import { describe, it, expect, vi, afterEach } from 'vitest';
import { serializeJsonLd } from '@/components/seo/JsonLd';
import { productJsonLd, showroomJsonLd, loadPublicProduct, profileMetadata, profileBusinessJsonLd, loadPublicBusinessProfile } from '@/lib/sharePreview';

// Search-engine structured data for product and showroom pages.

afterEach(() => vi.unstubAllGlobals());

function stubPreview(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })));
}

describe('serializeJsonLd', () => {
  it('cannot close the script tag from listing text', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>');
  });
});

describe('productJsonLd', () => {
  it('builds a Product with offer, stock and rating', async () => {
    stubPreview(200, { title: 'Red onions', description: 'Fresh', image: 'https://img/x.jpg', price: 95, currency: 'ETB', in_stock: true, brand: 'Merkato Fresh', category: 'Food', rating: { average: 4.25, count: 8 } });
    const data = await productJsonLd('abc');
    expect(data).toMatchObject({
      '@type': 'Product', name: 'Red onions', brand: { name: 'Merkato Fresh' },
      offers: { '@type': 'Offer', price: 95, priceCurrency: 'ETB', availability: 'https://schema.org/InStock' },
      aggregateRating: { ratingValue: 4.3, reviewCount: 8 },
    });
  });

  it('omits rating without reviews and marks sold-out items', async () => {
    stubPreview(200, { title: 'Tea', price: 10, currency: 'ETB', in_stock: false, rating: null });
    const data = await productJsonLd('abc');
    expect(data?.aggregateRating).toBeUndefined();
    expect((data?.offers as Record<string, unknown>).availability).toBe('https://schema.org/OutOfStock');
  });

  it('gives nothing for pages that are not public', async () => {
    stubPreview(404, { error: 'Not found' });
    expect(await productJsonLd('abc')).toBeNull();
    expect(await showroomJsonLd('private-site')).toBeNull();
  });
});

describe('showroomJsonLd', () => {
  it('builds a LocalBusiness', async () => {
    stubPreview(200, { title: 'Hair Salon', business_name: 'Mahide Hair', description: 'Cuts', rating: null });
    expect(await showroomJsonLd('hair-salon')).toMatchObject({ '@type': 'LocalBusiness', name: 'Mahide Hair' });
  });
});

describe('loadPublicProduct', () => {
  const ID = '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';
  it('returns the public product for server rendering', async () => {
    stubPreview(200, { id: ID, title: 'Red onions' });
    expect(await loadPublicProduct(ID)).toEqual({ id: ID, title: 'Red onions' });
    // A server render is not a visit: it must not count a view.
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain(`/api/products/${ID}?count_view=false`);
  });
  it('returns null for private products, other ids and malformed ids', async () => {
    stubPreview(401, { error: 'Sign in' });
    expect(await loadPublicProduct(ID)).toBeNull();
    stubPreview(200, { id: 'someone-else', title: 'X' });
    expect(await loadPublicProduct(ID)).toBeNull();
    expect(await loadPublicProduct('../../admin')).toBeNull();
  });
});

describe('profile pages', () => {
  const ID = '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';
  it('uses the public business for title, description and LocalBusiness data', async () => {
    stubPreview(200, { title: 'Abebe Coffee', description: 'Roastery', business_name: 'Abebe Coffee', category: 'Food', rating: { average: 5, count: 1 } });
    const meta = await profileMetadata(ID);
    expect(meta.title).toBe('Abebe Coffee');
    // The profile layout says noindex; a public business page must override it (audit NB-323).
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(await profileBusinessJsonLd(ID)).toMatchObject({ '@type': 'LocalBusiness', name: 'Abebe Coffee', aggregateRating: { reviewCount: 1 } });
  });
  it('marks personal profiles noindex', async () => {
    stubPreview(404, { error: 'Not found' });
    expect((await profileMetadata(ID)).robots).toEqual({ index: false, follow: true });
    expect(await profileBusinessJsonLd(ID)).toBeNull();
    expect(await loadPublicBusinessProfile(ID)).toBeNull();
  });
  it('gives the guest view the public business, with only safe site links (audit NB-323)', async () => {
    stubPreview(200, { title: 'Abebe Coffee', business_name: 'Abebe Coffee', description: 'Roastery', image: 'https://cdn.example/c.jpg', logo: 'https://cdn.example/l.png',
      address: null, telephone: '+251911000200', rating: null, site_path: '/showroom/abebe-coffee' });
    expect(await loadPublicBusinessProfile(ID)).toMatchObject({ name: 'Abebe Coffee', logo: 'https://cdn.example/l.png', telephone: '+251911000200', site_path: '/showroom/abebe-coffee' });
    stubPreview(200, { title: 'X', site_path: 'https://evil.example/' });
    expect((await loadPublicBusinessProfile(ID))?.site_path).toBeNull();
  });
});

describe('shop structured data (audit F-008)', () => {
  it.each(['Business & Commerce', 'Health & Medical', 'Beauty & Personal Care', 'Food & Beverage'])('maps every %s type to a schema.org type', async (cat) => {
    const { BUSINESS_TAXONOMY } = await import('@/lib/businessTaxonomy');
    const { SCHEMA_TYPE_FOR } = await import('@/lib/sharePreview');
    const types = BUSINESS_TAXONOMY.find((c) => c.name === cat)!.subcategories.flatMap((s) => s.types);
    expect(types.filter((t) => !SCHEMA_TYPE_FOR[t])).toEqual([]);
  });

  it('uses medical types for health businesses (audit H-004)', async () => {
    stubPreview(200, { title: 'Fitsum Dental', business_name: 'Fitsum Dental', business_type: 'Dental Clinic', telephone: '+251911000300' });
    expect((await showroomJsonLd('fitsum'))?.['@type']).toBe('Dentist');
    stubPreview(200, { title: 'Paws', business_name: 'Paws', business_type: 'Veterinary Clinic' });
    expect((await showroomJsonLd('paws'))?.['@type']).toBe('VeterinaryCare');
  });

  it('uses beauty types for salons and spas (Beauty audit F-006)', async () => {
    stubPreview(200, { title: 'Hana Hair', business_name: 'Hana Hair', business_type: 'Hair Salon' });
    expect((await showroomJsonLd('hana'))?.['@type']).toBe('HairSalon');
    stubPreview(200, { title: 'Polish', business_name: 'Polish', business_type: 'Nail Studio' });
    expect((await showroomJsonLd('polish'))?.['@type']).toBe('NailSalon');
    stubPreview(200, { title: 'Calm', business_name: 'Calm', business_type: 'Massage Therapy' });
    expect((await showroomJsonLd('calm'))?.['@type']).toBe('DaySpa');
  });

  it('uses food types for restaurants, cafés and bakeries (Food audit F-009)', async () => {
    stubPreview(200, { title: 'Habesha', business_name: 'Habesha', business_type: 'Ethiopian Restaurant' });
    expect((await showroomJsonLd('habesha'))?.['@type']).toBe('Restaurant');
    stubPreview(200, { title: 'Buna', business_name: 'Buna', business_type: 'Coffee Shop' });
    expect((await showroomJsonLd('buna'))?.['@type']).toBe('CafeOrCoffeeShop');
    stubPreview(200, { title: 'Crumb', business_name: 'Crumb', business_type: 'Bakery & Pastry' });
    expect((await showroomJsonLd('crumb'))?.['@type']).toBe('Bakery');
  });

  it('uses the specific type with public phone, address, pin and opening hours', async () => {
    stubPreview(200, {
      title: 'Desta Electronics', business_name: 'Desta Electronics', business_type: 'Electronics & Appliances',
      telephone: '+251911000700', address: 'Bole Road, Addis Ababa', geo: { latitude: 9.01, longitude: 38.76 },
      opening_hours: [{ day: 'Monday', opens: '08:30', closes: '20:00' }], rating: null,
    });
    expect(await showroomJsonLd('desta')).toMatchObject({
      '@type': 'ElectronicsStore', telephone: '+251911000700',
      address: { '@type': 'PostalAddress', streetAddress: 'Bole Road, Addis Ababa' },
      geo: { '@type': 'GeoCoordinates', latitude: 9.01 },
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Monday', opens: '08:30', closes: '20:00' }],
      additionalType: 'Electronics & Appliances',
    });
  });

  it('leaves out what the owner keeps private, and keeps LocalBusiness for other types', async () => {
    stubPreview(200, { title: 'Fixit', business_name: 'Fixit', business_type: 'Plumbing Service', telephone: null, address: null, geo: null, opening_hours: [] });
    const data = await showroomJsonLd('cafe');
    expect(data?.['@type']).toBe('LocalBusiness');
    expect(data).not.toHaveProperty('telephone');
    expect(data).not.toHaveProperty('address');
    expect(data).not.toHaveProperty('openingHoursSpecification');
  });

  it('real estate agencies are RealEstateAgent on the profile page too', async () => {
    stubPreview(200, { title: 'Sheba Homes', business_name: 'Sheba Homes', business_type: 'Real Estate Agency' });
    expect((await profileBusinessJsonLd('1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10'))?.['@type']).toBe('RealEstateAgent');
  });
});
