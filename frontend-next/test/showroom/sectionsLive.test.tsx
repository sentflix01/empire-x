/**
 * Every Studio section, strictly: what the owner fills in is what visitors
 * see on the published site, every button works, and no form asks for
 * things social-media users don't know (image addresses, colour or icon
 * codes, map embeds). The Studio preview renders through the same code.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup as cleanupAll } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
const productsApi = vi.hoisted(() => ({ filterPage: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: productsApi } }));
vi.mock('@/components/ui/BookmarkButton', () => ({ default: ({ targetId }: { targetId: string }) => <button type="button">Save {targetId}</button> }));
const upload = vi.hoisted(() => ({ uploadFile: vi.fn() }));
vi.mock('@/lib/uploadFile', () => upload);

import { SECTION_TYPES } from '@/lib/builderSections';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import SectionRenderer, { mapEmbedUrl, youtubeEmbedUrl } from '@/components/showroom/SectionRenderer';
import BuilderPreview from '@/components/showroom/BuilderPreview';
import PhotoField from '@/components/showroom/PhotoField';

/** What an owner might type into every section, keyed by field. */
const FILLED: Record<string, unknown> = {
  title: 'Selam Bakery', subtitle: 'Fresh bread every morning', cta: 'See our bread',
  memPlans: [{ name: 'Bread club', fee: '900 ETB', months: '1', includes: 'A loaf a day' }],
  loyTitle: 'Our card', loyCount: '9', loyReward: '1 free loaf',
  waitTitle: 'Tell me when it is back', waitItems: [{ name: 'Honey cake' }],
  freeTitle: 'Our oven', freeText: 'Built by hand in 2010', freeBtn: 'See more', freeLink: 'https://selam.test',
  goodTitle: 'Good to know', goodFacts: [{ name: 'Free parking', kind: 'parking' }],
  latestTitle: 'Bakery news',
  tableTitle: 'Bread sizes', tableCol1: 'Size', tableCol2: 'Weight', tableRows: [{ c1: 'Large', c2: '900 g' }],
  filesTitle: 'Our papers', files: [{ name: 'Price list 2027', file: 'https://cdn.example.test/prices.pdf' }],
  countTitle: 'Second shop opens', countDate: '2099-01-07',
  compareTitle: 'Boxes', compareName1: 'Small box', compareName2: 'Big box', compareRows: [{ name: 'Loaves', a: '3', b: '7' }],
  journeyTitle: 'Our journey', journey: [{ year: '2010', title: 'First shop' }],
  ppTitle: 'Pay in parts', ppPrice: '12,000 ETB', ppDeposit: '25', ppMonths: '9',
  aboutTitle: 'Our story', aboutDesc: 'Baking since 2010', aboutImage: 'https://cdn.example.test/shop.jpg',
  itemsTitle: 'Bread', items: [{ name: 'Sourdough', desc: 'Slow risen', price: '120 ETB' }],
  galleryTitle: 'Photos', galleryImages: [{ url: 'https://cdn.example.test/oven.jpg', caption: 'Our oven' }],
  servTitle: 'Services', services: [{ name: 'Cake orders', desc: 'Birthdays', price: 'From 900 ETB' }],
  location: 'Bole, near Medhanialem', phone: '+251 91 234 5678', email: 'hi@selam.test', hours: 'Mon–Sat 7–19', whatsapp: '+251 91 234 5678',
  facebook: 'https://facebook.com/selam', telegram: 'https://t.me/selam',
  pricingTitle: 'Packages', plans: [{ name: 'Weekly box', price: '700 ETB', features: 'Delivery, 7 loaves' }],
  teamTitle: 'Team', members: [{ name: 'Abebe', role: 'Baker' }],
  faqTitle: 'Questions', faqs: [{ question: 'Do you deliver?', answer: 'Yes, in Addis' }],
  featTitle: 'Why us', features: [{ name: 'Baked daily', desc: 'Every morning' }],
  statsTitle: 'Numbers', stats: [{ number: '5,000+', label: 'Loaves a week' }],
  portTitle: 'Our work', portfolio: [{ title: 'Wedding cake', client: 'Meron' }],
  newsTitle: 'Get our news', newsBtn: 'Sign up',
  vidTitle: 'How we bake', vidUrl: 'https://youtu.be/dQw4w9WgXcQ',
  mapTitle: 'Find us', address: 'Bole Road, Addis Ababa',
  ctaTitle: 'Order today', ctaBtn: 'Message us',
  processTitle: 'How to order', processSteps: [{ title: 'Choose', desc: 'Pick your bread' }],
  bookingTitle: 'Book a cake', bookingBtn: 'Request a booking',
  giftTitle: 'Give bread', giftDesc: 'A gift they will enjoy',
  cateringTitle: 'Cakes for your event', cateringDesc: 'Tell us the date',
  roomsTitle: 'Our rooms', roomsDesc: 'Breakfast included',
  toursTitle: 'Bakery tours', toursDesc: 'See how we bake',
  rentalsTitle: 'Our delivery vans', rentalsDesc: 'With a driver',
  eventTitle: 'Book the bakery', eventDesc: 'For parties',
  quoteTitle: 'Order a wedding cake', quoteDesc: 'Tell us the size', quoteServices: 'Wedding cake, Birthday cake',
  classesTitle: 'Baking classes', classesDesc: 'Learn to bake bread',
  applyTitle: 'Apply for the apprenticeship', applyDesc: 'For young bakers', programs: 'Bread, Pastry', terms: 'September 2027',
  caseTitle: 'Stories', caseStudies: [{ title: 'Hotel supply', result: 'Daily order since 2024' }],
  partnersTitle: 'Partners', partners: [{ name: 'Hotel Lalibela' }],
  awardsTitle: 'Awards', awards: [{ title: 'Best Bakery 2025' }],
  industriesTitle: 'Who we serve', industries: [{ name: 'Cafés' }],
  catalogTitle: 'All products', showStock: true,
  locationTitle: 'Our van today',
  saveTitle: 'Save Selam Bakery',
  menuTitle: 'Our menu', dishes: [{ category: 'Breakfast', name: 'Special Firfir', price: '180 ETB' }],
  offerTitle: '20% off all cakes', offerEnds: '2099-12-31', offerBtn: 'Order now',
  hoursTitle: 'When we are open', openingHours: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(day => ({ day, open: day !== 'Sunday', from: '07:00', to: '19:00' })),
  payTitle: 'How to pay', payNote: 'Send the receipt on WhatsApp',
  // New sections added in builder overhaul
  deliveryTitle: 'Delivery Options', deliveryZones: [{ zone: 'Bole', fee: '50 ETB', time: '30 min' }], deliveryNote: 'Mon–Sat 8am–8pm',
  certsTitle: 'Our Credentials', certs: [{ name: 'Food Safety Licence', issuer: 'Addis Health Bureau', year: '2024' }],
  brandsTitle: 'Brands We Carry', brands: [{ name: 'Anchor', note: 'Official dealer' }],
  eventsTitle: 'Upcoming Events', events: [{ title: 'Sourdough Workshop', date: 'Sat 10 Jan, 9am', price: '500 ETB', seats: '12 seats' }],
  baTitle: 'Before & After', baPairs: [{ label: 'Kitchen renovation', before: 'https://cdn.example.test/before.jpg', after: 'https://cdn.example.test/after.jpg' }],
  jobsTitle: "We're Hiring", jobs: [{ title: 'Baker', type: 'Full-time', desc: 'Early morning shifts', salary: '8,000 ETB/month' }],
  tickerText: 'New arrivals this week — browse now!', tickerType: 'promo',
  vehiclesTitle: 'Delivery vans for sale', vehicles: [{ name: 'Isuzu NPR', year: '2018', mileage: '120,000 km', fuel: 'Diesel', gearbox: 'Manual', duty: 'Duty paid', price: '2,400,000 ETB' }],
  unitsTitle: 'Flats above the bakery', units: [{ name: 'Flat 2A', unit_type: 'Apartment', size: '142 m²', bedrooms: '3', ready: 'June 2027 (expected)', title_status: 'Title after handover' }],
  branchesTitle: 'Our branches', branches: [{ name: 'Piassa branch', address: 'Piassa, near the post office', hours: 'Mon–Sat 8:00–20:00', phone: '+251 91 234 5678', services: 'Diesel, car wash' }],
  animalsTitle: 'Our dairy cows', animals: [{ name: 'Holstein heifer', breed: 'Holstein cross', age: '18 months', sex: 'Female', weight: '320 kg', vaccinated: 'Anthrax, LSD (March 2026)', price: '95,000 ETB' }],
  trackTitle: 'Track your bread order', trackDesc: 'Use the number on your receipt',
};

/** Text each section must show on the live site once filled. */
const SHOWS: Record<string, string> = {
  hero: 'Fresh bread every morning', about: 'Baking since 2010', items: '120 ETB', gallery: 'Our oven', services: 'Cake orders',
  contact: 'hi@selam.test', social: 'Telegram', pricing: '700 ETB', team: 'Abebe',
  faq: 'Do you deliver?', features: 'Baked daily', stats: 'Loaves a week', portfolio: 'Wedding cake', newsletter: 'Get our news',
  video: 'How we bake', map: 'Bole Road, Addis Ababa', cta: 'Message us', process: 'Pick your bread', booking: 'Request a booking', rooms: 'Breakfast included',
  caseStudies: 'Daily order since 2024', partners: 'Hotel Lalibela', awards: 'Best Bakery 2025', industries: 'Cafés',
  inventory_catalog: 'Injera pack', live_location_tracking: 'Our van today', save_showroom: 'Save Selam Bakery',
  menu: 'Special Firfir', offer: '20% off all cakes', hours: 'Closed', payment_info: 'Send the receipt on WhatsApp',
  // New sections
  delivery: 'Bole', certifications: 'Food Safety Licence', brands: 'Anchor',
  waiting_list: 'Honey cake', loyalty_card: '1 free loaf', memberships: 'Bread club', free_text: 'Built by hand in 2010', good_to_know: 'Free parking', latest_news: 'New rye bread', info_table: '900 g', downloads: 'Price list 2027',
  countdown: 'days left', compare: 'Big box', journey: 'First shop', payment_plan: '1,000 ETB',
  event_schedule: 'Sourdough Workshop', before_after: 'Kitchen renovation', job_openings: 'Baker',
  feed_ticker: 'New arrivals this week — browse now!',
  // Gift cards and packages (Beauty audit F-005): the title, once the business has offers.
  gift_cards: 'Give bread',
  // Catering request (Food audit F-006).
  catering: 'Cakes for your event',
  // Hospitality & Tourism audit F-002, F-004, F-005.
  tours: 'Bakery tours', rentals: 'Our delivery vans', event_request: 'Book the bakery',
  // Professional Services audit F-002.
  quote_request: 'Order a wedding cake',
  // Education audit F-002 to F-004.
  classes: 'Baking classes', school_application: 'Apply for the apprenticeship',
  // Transport & Logistics audit F-003, F-005.
  vehicles_for_sale: '2018 · 120,000 km · Diesel · Manual · Duty paid', parcel_tracking: 'Track your bread order',
  // Construction & Trade audit F-005.
  properties: 'Apartment · 142 m² · 3 bedrooms',
  // Agriculture & Farming audit F-008.
  animals: 'Holstein cross · 18 months · Female · 320 kg',
  branches: 'Piassa, near the post office',
};

const product = { id: 'p1', title: 'Injera pack', price: 80, currency: 'ETB', stock: 4, category: 'Bread', images: '[]' };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset(); productsApi.filterPage.mockReset(); upload.uploadFile.mockReset();
  http.get.mockImplementation(async (url: string) => url.endsWith('/news')
    ? { data: { posts: [{ id: 'p1', content: 'New rye bread', created_at: '2026-12-20T08:00:00Z' }] } }
    : url.includes('checkout-info')
    ? { data: { payment_accounts: [{ id: 'a1', method: 'bank', provider_name: 'CBE', account_name: 'Selam Bakery', account_number: '1000123456789' }] } }
    : url.endsWith('/gift-offers')
      ? { data: { enabled: true, offers: [{ id: 'g1', kind: 'gift_card', name: 'Bread card', price: 500, currency: 'ETB', value: 500, visits: null, valid_days: 365, active: true }] } }
      : { data: { available: false } });
  productsApi.filterPage.mockResolvedValue({ items: [product], nextCursor: null });
});

describe('every Studio section on the published site', () => {
  const sections = serializeShowroomSections(SECTION_TYPES.map(s => s.key), FILLED) as Array<Record<string, any>>;

  it('covers the whole catalogue', () => {
    expect(Object.keys(SHOWS).sort()).toEqual(SECTION_TYPES.map(s => s.key).sort());
  });

  it.each(sections.map((s, i) => [s.type, s, i] as const))('%s shows what the owner filled in', async (type, section, i) => {
    const { container } = render(
      <SectionRenderer section={section} sectionIndex={i} products={[product]} onBuy={() => {}} onGetQuote={() => {}}
        profile={{ business_name: 'Selam Bakery' }} showroomId="site-1" businessId="biz-1" ctaTarget="#section-contact" />,
    );
    // Sections that load their own data (gift cards) show it once it arrives.
    await waitFor(() => expect(container.textContent, `${type} should show "${SHOWS[type]}"`).toContain(SHOWS[type]));
    expect(container.querySelector(`#section-${i}`)).toBeTruthy();
  });
});

describe('forms use only what social-media users know', () => {
  it('asks for photos with Add photo, never image addresses, colour codes or icon codes', () => {
    for (const sec of SECTION_TYPES) {
      const fields = sec.fields.flatMap(f => [f, ...(f.itemFields ?? [])]);
      for (const f of fields) {
        expect(f.label, `${sec.key}.${f.key}`).not.toMatch(/URL|fa-|Icon|Gradient|Embed/);
        if (f.type === 'color') throw new Error(`${sec.key}.${f.key} shows a colour code`);
        if (/image|photo|logo|^url$/i.test(f.key) && !['hidden', 'repeater'].includes(f.type)) expect(f.type, `${sec.key}.${f.key}`).toBe('image');
      }
    }
  });

  it('gives every section a plain one-line purpose', () => {
    for (const sec of SECTION_TYPES) expect(sec.purpose, sec.key).toMatch(/\w/);
  });
});

describe('buttons and forms work for visitors', () => {
  it('Email sign-up saves the address and thanks the visitor', async () => {
    http.post.mockResolvedValue({ data: { ok: true } });
    render(<SectionRenderer section={{ type: 'newsletter', newsBtn: 'Sign up' }} sectionIndex={0} showroomId="site-1" />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'reader@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign up/ }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/showrooms/site-1/newsletter', { email: 'reader@example.test' }));
    expect(await screen.findByText(/on the list/)).toBeTruthy();
  });

  it('Email sign-up in the Studio preview explains instead of sending', () => {
    render(<SectionRenderer section={{ type: 'newsletter' }} sectionIndex={0} preview />);
    expect((screen.getByRole('button', { name: /Subscribe/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/once your website is published/)).toBeTruthy();
  });

  it('Contact details are tappable', () => {
    render(<SectionRenderer section={{ type: 'contact', phone: '+251 91 234 5678', email: 'hi@selam.test', whatsapp: '+251 91 234 5678' }} sectionIndex={0} />);
    expect(screen.getByRole('link', { name: /\+251 91 234 5678/ }).getAttribute('href')).toBe('tel:+251912345678');
    expect(screen.getByRole('link', { name: /hi@selam.test/ }).getAttribute('href')).toBe('mailto:hi@selam.test');
    expect(screen.getByRole('link', { name: /Chat on WhatsApp/ }).getAttribute('href')).toBe('https://wa.me/251912345678');
  });

  it('Product catalogue shows real products and stock only when switched on', () => {
    const { rerender } = render(<SectionRenderer section={{ type: 'inventory_catalog', catalogTitle: 'All', showStock: true }} sectionIndex={0} products={[product]} onBuy={() => {}} />);
    expect(screen.getByText('4 left')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Order' })).toBeTruthy();
    rerender(<SectionRenderer section={{ type: 'inventory_catalog', catalogTitle: 'All', showStock: false }} sectionIndex={0} products={[product]} onBuy={() => {}} />);
    expect(screen.queryByText('4 left')).toBeNull();
  });

  it('Live location shows the map while the owner shares it, and Share only to the owner', async () => {
    http.get.mockResolvedValue({ data: { available: true, lat: 9.01, lng: 38.76, updated_at: new Date().toISOString() } });
    const { unmount } = render(<SectionRenderer section={{ type: 'live_location_tracking' }} sectionIndex={0} businessId="biz-1" />);
    expect(await screen.findByTitle(/map/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Directions/ }).getAttribute('href')).toContain('9.01,38.76');
    expect(screen.queryByRole('button', { name: /Share my location/ })).toBeNull();
    unmount();
    render(<SectionRenderer section={{ type: 'live_location_tracking' }} sectionIndex={0} businessId="biz-1" isOwner />);
    expect(await screen.findByRole('button', { name: /Share my location now/ })).toBeTruthy();
  });

  it('YouTube links in any shape play; a map comes from the typed address', () => {
    for (const u of ['https://youtu.be/dQw4w9WgXcQ?si=a', 'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ']) {
      expect(youtubeEmbedUrl(u)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    }
    expect(youtubeEmbedUrl('https://example.test/video')).toBeNull();
    expect(mapEmbedUrl('', 'Bole Road, Addis Ababa')).toBe('https://www.google.com/maps?q=Bole%20Road%2C%20Addis%20Ababa&output=embed');
    expect(mapEmbedUrl('https://www.google.com/maps/embed?pb=1', 'x')).toBe('https://www.google.com/maps/embed?pb=1');
  });
});

describe('the Studio preview is the published renderer', () => {
  it('shows the Save button, the catalogue with real products, and a contact block', async () => {
    render(<BuilderPreview formData={FILLED} activeSections={['hero', 'inventory_catalog', 'save_showroom']} mode="mobile" showWhatsapp fontFamily="Inter" />);
    expect(screen.getByText('Save Selam Bakery')).toBeTruthy();
    expect(await screen.findByText('Injera pack')).toBeTruthy();
    expect(productsApi.filterPage).toHaveBeenCalledWith({ seller_id: 'owner-1', status: 'active' }, '-created_at', 24);
    expect(document.getElementById('section-contact')).toBeTruthy();
  });
});

describe('sample photo credits in the Studio preview', () => {
  it('credits the sample photos still on the page at its foot, and shows no line without one', () => {
    const SAMPLE = 'https://images.unsplash.com/photo-1422363119751-1d2b703a7546?auto=format&w=1600&nb-sample=1';
    const { unmount } = render(<BuilderPreview formData={{ ...FILLED, heroImage: SAMPLE }} activeSections={['hero']} mode="mobile" showWhatsapp={false} fontFamily="Inter" />);
    expect(screen.getByTestId('sample-photo-credits').textContent).toMatch(/^Photo: .+ on Unsplash\.$/);
    unmount();
    render(<BuilderPreview formData={{ ...FILLED, heroImage: '/uploads/me.jpg' }} activeSections={['hero']} mode="mobile" showWhatsapp={false} fontFamily="Inter" />);
    expect(screen.queryByTestId('sample-photo-credits')).toBeNull();
  });
});

describe('Add photo', () => {
  it('uploads the chosen picture and keeps its address', async () => {
    upload.uploadFile.mockResolvedValue('https://cdn.example.test/new.jpg');
    const onChange = vi.fn();
    render(<PhotoField id="p" label="Photo" value="" onChange={onChange} />);
    const file = new File(['x'], 'shop.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Photo'), { target: { files: [file] } });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('https://cdn.example.test/new.jpg'));
  });

  it('refuses files that are not photos', async () => {
    render(<PhotoField id="p" label="Photo" value="" onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText('Photo'), { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Choose a photo/);
    expect(upload.uploadFile).not.toHaveBeenCalled();
  });
});

import { renderToString } from 'react-dom/server';
import { isOpenNow, DEFAULT_WEEK, businessClock, todayIndex } from '@/lib/openingHours';
import { OfferSection, OpeningHoursSection, offerEndsAt } from '@/components/showroom/NewPieces';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

describe('new pieces for local businesses', () => {
  it('Opening hours knows when the business is open, including after midnight (Addis Ababa time)', () => {
    // Instants in UTC; Addis Ababa is UTC+3 all year.
    const monday10 = new Date('2026-10-19T07:00:00Z'); // Monday 19 Oct 2026, 10:00 in Addis Ababa
    expect(isOpenNow(DEFAULT_WEEK, monday10)).toBe(true);
    expect(isOpenNow(DEFAULT_WEEK, new Date('2026-10-19T16:00:00Z'))).toBe(false); // 19:00
    expect(isOpenNow(DEFAULT_WEEK, new Date('2026-10-25T07:00:00Z'))).toBe(false); // Sunday: closed
    const lateBar = DEFAULT_WEEK.map(d => ({ ...d, open: d.day === 'Friday', from: '20:00', to: '02:00' }));
    expect(isOpenNow(lateBar, new Date('2026-10-23T22:00:00Z'))).toBe(true); // Saturday 01:00, Friday's late shift
    expect(isOpenNow(lateBar, new Date('2026-10-24T00:00:00Z'))).toBe(false); // Saturday 03:00
  });

  it("uses the business's clock, not the visitor's (a visitor abroad sees the café's day)", () => {
    // Monday 23:30 UTC is already Tuesday 02:30 in Addis Ababa.
    const instant = new Date('2026-10-19T23:30:00Z');
    expect(businessClock(instant)).toEqual({ day: 1, minutes: 150 });
    expect(todayIndex(instant)).toBe(1);
    expect(todayIndex(instant, 'UTC')).toBe(0);
    expect(isOpenNow(DEFAULT_WEEK, new Date('2026-10-19T12:00:00Z'), 'America/New_York')).toBe(true); // 08:00 in New York
  });

  it('Opening hours marks today and Open now only after mount, so server and browser HTML match', () => {
    const s = { hoursTitle: 'Hours', openingHours: DEFAULT_WEEK };
    const html = renderToString(<OpeningHoursSection s={s} sectionIndex={0} legacyHours={[]} isOwner={false} preview={false} themeColor="#000" />);
    expect(html).not.toMatch(/today|Open now|Closed now/i);
    render(<OpeningHoursSection s={s} sectionIndex={0} legacyHours={[]} isOwner={false} preview={false} themeColor="#000" />);
    expect(screen.getByText(/Open now|Closed now/)).toBeInTheDocument();
  });

  it("Today's offer disappears for visitors after its last day, and tells the owner", () => {
    const after = new Date(2026, 10, 2);
    const s = { offerTitle: 'Weekend cakes', offerEnds: '2026-11-01', offerBtn: 'Order now' };
    const visitor = render(<OfferSection s={s} sectionIndex={0} ctaTarget="#section-1" isOwner={false} preview={false} themeColor="#000" now={after} />);
    expect(visitor.container.textContent).toBe('');
    visitor.unmount();
    render(<OfferSection s={s} sectionIndex={0} ctaTarget="#section-1" isOwner preview={false} themeColor="#000" now={after} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Visitors no longer see it/);
    expect(offerEndsAt('2026-11-01')!.getDate()).toBe(1);
    expect(offerEndsAt('')).toBeNull();
  });

  it("Today's offer button goes to what the business sells", () => {
    render(<OfferSection s={{ offerTitle: 'Weekend cakes', offerEnds: '2099-01-01', offerBtn: 'Order now' }} sectionIndex={0} ctaTarget="#section-3" isOwner={false} preview={false} themeColor="#000" />);
    expect(screen.getByRole('link', { name: 'Order now' }).getAttribute('href')).toBe('#section-3');
  });

  it('How to pay me lists the business accounts with Copy, and hides from visitors when there are none', async () => {
    render(<SectionRenderer section={{ type: 'payment_info' }} sectionIndex={0} businessId="biz-1" />);
    expect(await screen.findByRole('button', { name: 'Copy CBE number' })).toHaveTextContent('1000123456789');
    expect(http.get).toHaveBeenCalledWith('/api/businesses/biz-1/checkout-info');
    cleanupAll();
    http.get.mockResolvedValue({ data: { payment_accounts: [] } });
    const visitor = render(<SectionRenderer section={{ type: 'payment_info' }} sectionIndex={0} businessId="biz-1" />);
    await waitFor(() => expect(visitor.container.textContent).toBe(''));
    visitor.unmount();
    render(<SectionRenderer section={{ type: 'payment_info' }} sectionIndex={0} businessId="biz-1" isOwner />);
    expect((await screen.findByRole('link', { name: /Add payment accounts/ })).getAttribute('href')).toBe('/business/edit?id=biz-1#payment-accounts');
  });

  it('Menu groups dishes and orders one', () => {
    const onBuy = vi.fn();
    render(<SectionRenderer section={{ type: 'menu', dishes: [
      { category: 'Breakfast', name: 'Firfir', price: '180 ETB' },
      { category: 'Drinks', name: 'Macchiato', price: '40 ETB' },
    ] }} sectionIndex={0} onBuy={onBuy} />);
    expect(screen.getByRole('region', { name: 'Breakfast' })).toHaveTextContent('Firfir');
    expect(screen.getByRole('region', { name: 'Drinks' })).toHaveTextContent('Macchiato');
    fireEvent.click(screen.getAllByRole('button', { name: 'Order' })[1]);
    expect(onBuy).toHaveBeenCalledWith(expect.objectContaining({ title: 'Macchiato', listed_price: '40 ETB' }));
  });
});
