/**
 * beautyStarterContent.ts
 *
 * Studio starter content for the 30 Beauty & Personal Care types: the section
 * order real salons, barbers, nail studios, spas and beauty shops use, with a
 * sample menu that fits the type (audit note/2026-11-28-beauty-personal-care-audit,
 * F-001, F-002, F-008). For builder A (no-code owner).
 *
 * Rules:
 * - No claims on the owner's behalf: no results, "whitening" or "lightening",
 *   weight lost, guarantees, "best", "No. 1", counts or response times
 *   (Proclamation 1112/2019 Part 6 and EFDA's advertising guideline; mercury
 *   skin lighteners are banned under the Minamata Convention).
 *   test/businessTemplateClaims.test.ts checks every type.
 * - Weight Loss, Body Sculpting and Cosmetic Dentistry are consultation-first
 *   and never get a before & after section (owner decision 2026-11-28).
 * - Prices are "From … ETB" samples for the owner to change, not market facts.
 * - Starter samples use at most 5 free sections; Premium may add Premium
 *   sections (booking, before & after, gift cards), never Pro.
 * - Behind the flag beauty_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string; optionsLabel?: string; options?: string; options2Label?: string; options2?: string };
const L = (name: string, desc: string, price: string, more: Partial<Line> = {}): Line => ({ name, desc, price, ...more });

/** Three sample services (or products for shops) per type. */
const TYPE_LINES: Record<string, Line[]> = {
  // Hair & Barber
  'Hair Salon': [L('Box braids', 'About 3 hours', 'From 1,500 ETB'), L('Wash and blow-dry', '45 minutes', 'From 400 ETB'), L('Colour', 'Price after a short consultation', 'Get Quote')],
  "Men's Salon": [L('Haircut', '30 minutes', 'From 300 ETB'), L('Haircut and beard trim', '45 minutes', 'From 450 ETB'), L('Kids haircut', '20 minutes', 'From 200 ETB')],
  "Men's Grooming": [L('Hot towel shave', '30 minutes', 'From 350 ETB'), L('Beard shape-up', '20 minutes', 'From 250 ETB'), L('Face cleanse', '30 minutes', 'From 500 ETB')],
  'Barber Supply': [L('Hair clipper', 'Ask for the model', 'From 2,500 ETB'), L('Barber cape', 'Several colours', 'From 450 ETB'), L('Clipper blades', 'Price per blade', 'Get Quote')],
  'Hair Extensions': [L('Extension consultation', 'Colour and length match, 20 minutes', 'From 200 ETB'), L('Extension fitting', 'About 2 hours', 'From 1,200 ETB'), L('Extension removal', '45 minutes', 'From 400 ETB')],
  'Wig Shop': [L('Custom wig making', 'Made to your head measurements', 'From 4,000 ETB'), L('Wig styling', '60 minutes', 'From 600 ETB'), L('Wig fitting', '30 minutes', 'From 300 ETB')],
  // Skin, Nails & Makeup
  'Skin Care': [L('Facial', '60 minutes', 'From 1,200 ETB'), L('Skin consultation', '20 minutes', 'From 300 ETB'), L('Deep cleansing facial', '75 minutes', 'From 1,600 ETB')],
  'Nail Studio': [L('Gel manicure', '60 minutes', 'From 900 ETB'), L('Pedicure', '60 minutes', 'From 800 ETB'), L('Nail art', 'Price per design', 'Get Quote')],
  'Lash Extensions': [L('Classic full set', '2 hours', 'From 1,800 ETB'), L('Lash fill', '60 minutes', 'From 900 ETB'), L('Lash removal', '30 minutes', 'From 300 ETB')],
  'Permanent Makeup': [L('Consultation and patch test', '30 minutes', 'From 300 ETB'), L('Brow microblading', 'About 2 hours', 'From 6,000 ETB'), L('Touch-up visit', '60 minutes', 'Get Quote')],
  'Waxing Salon': [L('Full leg wax', '45 minutes', 'From 700 ETB'), L('Underarm wax', '15 minutes', 'From 250 ETB'), L('Brow shaping', '15 minutes', 'From 200 ETB')],
  'Henna Art': [L('Hand henna', '45 minutes', 'From 500 ETB'), L('Bridal henna', 'Hands and feet', 'Get Quote'), L('Event henna', 'Per guest', 'Get Quote')],
  'Bridal Services': [L('Bridal makeup', 'On the wedding day', 'Get Quote'), L('Trial session', '90 minutes', 'From 2,000 ETB'), L('Bridal party makeup', 'Per person', 'Get Quote')],
  'Makeup Agency': [L('Event makeup', 'At your venue', 'Get Quote'), L('Photo shoot makeup', 'Half day', 'Get Quote'), L('Makeup lesson', '90 minutes', 'From 1,500 ETB')],
  'Tattoo Studio': [L('Small tattoo', 'Price after design', 'Get Quote'), L('Design consultation', '30 minutes', 'Free'), L('Touch-up', '30 minutes', 'Get Quote')],
  // Body & Wellness
  'Massage Therapy': [L('Relaxation massage', '60 minutes', 'From 1,500 ETB'), L('Deep-tissue massage', '60 minutes', 'From 1,800 ETB'), L('Massage', '90 minutes', 'From 2,400 ETB')],
  'Aromatherapy': [L('Aromatherapy massage', '60 minutes', 'From 1,600 ETB'), L('Oil blend', 'Made for you', 'From 600 ETB'), L('Steam with oils', '30 minutes', 'From 500 ETB')],
  'Reflexology': [L('Foot reflexology', '45 minutes', 'From 900 ETB'), L('Hand and foot session', '60 minutes', 'From 1,200 ETB'), L('Package of 5 sessions', 'Use within 3 months', 'Get Quote')],
  'Body Sculpting': [L('Consultation', '30 minutes', 'Free'), L('Body treatment session', '60 minutes', 'Get Quote'), L('Follow-up visit', '30 minutes', 'Get Quote')],
  'Weight Loss': [L('First consultation', '45 minutes', 'From 500 ETB'), L('Weekly check-in', '20 minutes', 'From 300 ETB'), L('Meal planning session', '60 minutes', 'Get Quote')],
  'Cosmetic Dentistry': [L('Smile consultation', '30 minutes', 'From 500 ETB'), L('Teeth cleaning', '45 minutes', 'From 1,500 ETB'), L('Veneers', 'Price after examination', 'Get Quote')],
  // Beauty Products
  'Perfume Shop': [L('Oud oil 12 ml', 'Long-lasting oil', 'From 1,200 ETB'), L('Eau de parfum 100 ml', 'Ask which scents are in stock', 'From 3,500 ETB'), L('Gift set', 'Perfume and body lotion', 'From 2,800 ETB')],
  'Natural Soap': [L('Shea butter soap', '120 g bar', 'From 180 ETB'), L('Coffee scrub soap', '120 g bar', 'From 200 ETB'), L('Soap gift box', 'Four bars', 'From 750 ETB')],
  'Herbal Beauty': [L('Hair oil', '100 ml', 'From 350 ETB'), L('Body butter', '200 g', 'From 450 ETB'), L('Face mask powder', '100 g', 'From 300 ETB')],
  'Beauty Box': [L('Monthly beauty box', 'Five products, delivered every month', '1,200 ETB / month'), L('Gift box', 'Choose the products', 'Get Quote'), L('Mini sample box', 'Three samples', 'From 600 ETB')],
  'Beauty Equipment': [L('Salon chair', 'Ask for colours', 'From 18,000 ETB'), L('Hair dryer', 'Professional', 'From 4,500 ETB'), L('Facial steamer', 'Ask for the model', 'Get Quote')],
  'Fitness Wear': [
    L('Leggings', 'Stretch fabric with a high waist', 'From 900 ETB', { optionsLabel: 'Size', options: 'S, M, L, XL', options2Label: 'Colour', options2: 'Black, Navy, Grey' }),
    L('Sports top', 'Light fabric that dries quickly', 'From 650 ETB', { optionsLabel: 'Size', options: 'S, M, L, XL', options2Label: 'Colour', options2: 'Black, White, Green' }),
    L('Running shoes', 'For road and track', 'From 3,200 ETB', { optionsLabel: 'Size', options: '38, 39, 40, 41, 42, 43, 44' }),
  ],
  // Style & Training
  'Personal Stylist': [L('Style consultation', '60 minutes', 'From 1,500 ETB'), L('Wardrobe review', 'At your home', 'Get Quote'), L('Shopping session', 'Half day', 'Get Quote')],
  'Image Consultant': [L('Personal image session', '90 minutes', 'From 2,000 ETB'), L('Colour analysis', '60 minutes', 'From 1,500 ETB'), L('Team workshop', 'For companies', 'Get Quote')],
  'Beauty School': [L('Braiding course', '4 weeks', 'From 6,000 ETB'), L('Makeup course', '6 weeks', 'From 9,000 ETB'), L('Nail technician course', '4 weeks', 'From 7,000 ETB')],
};

const MEDICAL_ADJACENT = new Set(['Weight Loss', 'Body Sculpting', 'Cosmetic Dentistry']);

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const booking = (title: string, btn = 'Book a time') => ({
  bookingTitle: title,
  bookingDesc: 'Choose a service, who you would like, and a free time. You get a private link to your booking.',
  bookingBtn: btn,
});
const team = (title: string, role: string) => ({ teamTitle: title, members: [{ name: 'Add a name', role, bio: 'Add what they are known for' }] });
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const beforeAfter = (title = 'Before & after') => ({ baTitle: title, baPairs: [] });
const gifts = (title = 'Gift cards') => ({ giftTitle: title, giftDesc: 'Add what your gift cards and packages can be used for.' });
const visitFaq = () => faq('Before your visit', [
  ['Do I pay when I book?', 'Add whether you ask for a deposit or people pay at the visit.'],
  ['What if I am late or need to cancel?', 'Add your late and cancellation rule.'],
]);

interface Pack {
  hero: { subtitle: string; cta: string };
  listTitle: string;
  /** Products for shops (bought through the checkout), services otherwise. */
  shop?: boolean;
  starter: string[];
  premium: string[];
  extra: () => Record<string, unknown>;
}

const SUB_PACKS: Record<string, Pack> = {
  'hair-barber': {
    hero: { subtitle: 'Choose your service and your stylist, then book a time.', cta: 'Book now' },
    listTitle: 'Menu and prices',
    starter: ['hero', 'services', 'team', 'gallery', 'contact'],
    premium: ['hero', 'services', 'booking', 'team', 'gallery', 'before_after', 'gift_cards', 'hours', 'faq', 'contact'],
    extra: () => ({ ...team('Our stylists', 'Add their speciality'), ...gallery('Our work'), ...beforeAfter(), ...booking('Book your stylist'), ...gifts(), ...visitFaq(), hoursTitle: 'Opening hours' }),
  },
  'skin-nails-makeup': {
    hero: { subtitle: 'See the menu and book a time with your artist.', cta: 'Book now' },
    listTitle: 'Treatments and prices',
    starter: ['hero', 'services', 'gallery', 'team', 'contact'],
    premium: ['hero', 'services', 'booking', 'gallery', 'before_after', 'team', 'gift_cards', 'faq', 'contact'],
    extra: () => ({ ...gallery('Our work'), ...beforeAfter(), ...team('Our artists', 'Add their speciality'), ...booking('Book a treatment'), ...gifts(), ...visitFaq() }),
  },
  'body-wellness': {
    hero: { subtitle: 'Book a session at a time that suits you.', cta: 'Book a session' },
    listTitle: 'Sessions and prices',
    starter: ['hero', 'services', 'team', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'team', 'gift_cards', 'hours', 'faq', 'contact'],
    extra: () => ({ ...team('Our therapists', 'Add their training'), ...booking('Book a session', 'Book a session'), ...gifts('Gift cards and packages'), ...visitFaq(), hoursTitle: 'Opening hours' }),
  },
  'beauty-products': {
    hero: { subtitle: 'Order online and we deliver, or pick up in the shop.', cta: 'Shop now' },
    listTitle: 'Products',
    shop: true,
    starter: ['hero', 'items', 'delivery', 'faq', 'contact'],
    premium: ['hero', 'items', 'offer', 'gift_cards', 'delivery', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      deliveryTitle: 'Delivery',
      deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the time' }],
      offerTitle: 'Add your current offer',
      offerBtn: 'Shop now',
      giftTitle: 'Gift cards', giftDesc: 'Add how gift cards are bought and used, in the shop or online.',
      ...faq('Questions', [['Are your products registered?', 'Add the registration of the products you sell.'], ['Can I return a product?', 'Add your return rule.']]),
    }),
  },
  'style-training': {
    hero: { subtitle: 'Book a consultation and we plan it together.', cta: 'Book a consultation' },
    listTitle: 'Sessions and prices',
    starter: ['hero', 'services', 'about', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'about', 'process', 'gift_cards', 'faq', 'contact'],
    extra: () => ({
      ...booking('Book a consultation', 'Book a consultation'),
      processTitle: 'How it works',
      processSteps: [{ title: 'Book a consultation', desc: 'Choose a time that suits you.' }, { title: 'We meet', desc: 'Add what happens in the first session.' }, { title: 'Your plan', desc: 'Add what the client gets afterwards.' }],
      ...gifts('Gift a session'),
      ...faq('Questions', [['Do you meet online?', 'Add whether you meet online, in person or both.']]),
    }),
  },
};

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Barber Supply': { hero: { subtitle: 'Tools and products for barbers and salons.', cta: 'Shop now' }, listTitle: 'Products', shop: true, starter: SUB_PACKS['beauty-products'].starter, premium: SUB_PACKS['beauty-products'].premium, extra: SUB_PACKS['beauty-products'].extra },
  'Wig Shop': { hero: { subtitle: 'Wigs to buy, and fitting and styling by appointment.', cta: 'See wigs' }, listTitle: 'Wig services', starter: ['hero', 'items', 'services', 'gallery', 'contact'] },
  'Bridal Services': {
    hero: { subtitle: 'Tell us your wedding date and book a trial.', cta: 'Book a trial' },
    premium: ['hero', 'services', 'booking', 'gallery', 'team', 'faq', 'contact'],
    extra: () => ({ ...gallery('Our brides'), ...team('Our artists', 'Add their speciality'), ...booking('Book a trial or ask for your date', 'Book a trial'),
      ...faq('Questions', [['How early should I book?', 'Add how far ahead brides should book.'], ['Do you ask for a deposit?', 'Add your deposit and cancellation rule.']]) }),
  },
  'Tattoo Studio': {
    hero: { subtitle: 'Book a design consultation.', cta: 'Book a consultation' },
    listTitle: 'Tattoos and prices',
    extra: () => ({ ...gallery('Our work'), ...beforeAfter(), ...team('Our artists', 'Add their style'), ...booking('Book a consultation', 'Book a consultation'), ...gifts(),
      ...faq('Before your visit', [['Is there an age limit?', 'Add your age rule.'], ['How do I care for a new tattoo?', 'Add your aftercare advice.']]) }),
  },
  'Body Sculpting': {
    hero: { subtitle: 'Start with a consultation.', cta: 'Book a consultation' },
    starter: ['hero', 'services', 'team', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'process', 'team', 'certifications', 'faq', 'contact'],
    extra: () => consultationFirst('Our team', 'Yes, the first consultation is free. Add how long it takes and what you look at.'),
  },
  'Weight Loss': {
    hero: { subtitle: 'Start with a consultation.', cta: 'Book a consultation' },
    starter: ['hero', 'services', 'team', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'process', 'team', 'certifications', 'faq', 'contact'],
    extra: () => consultationFirst('Our coaches'),
  },
  'Cosmetic Dentistry': {
    hero: { subtitle: 'Start with a smile consultation.', cta: 'Book a consultation' },
    starter: ['hero', 'services', 'team', 'certifications', 'contact'],
    premium: ['hero', 'services', 'booking', 'process', 'team', 'certifications', 'faq', 'contact'],
    extra: () => consultationFirst('Our dentists'),
  },
  'Beauty School': {
    hero: { subtitle: 'See the courses and the next start dates.', cta: 'See courses' },
    listTitle: 'Courses',
    starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'services', 'event_schedule', 'team', 'certifications', 'faq', 'contact'],
    extra: () => ({
      eventsTitle: 'Next start dates',
      events: [{ title: 'Add a course', date: 'Add the start date', price: 'Add the price', seats: 'Add seats left' }],
      ...team('Our trainers', 'Add their experience'),
      certsTitle: 'Licence', certs: [{ name: 'Add your licence', issuer: 'Add who issued it', year: 'Add the year' }],
      ...faq('Questions', [['Do students get a certificate?', 'Add what certificate students receive.'], ['Can I pay in parts?', 'Add how students can pay.']]),
    }),
  },
};

function consultationFirst(teamTitle: string, firstConsultation = 'Add the price of the first consultation.') {
  return {
    ...booking('Book a consultation', 'Book a consultation'),
    processTitle: 'How it works',
    processSteps: [{ title: 'Consultation', desc: 'We listen and explain the options.' }, { title: 'Your plan', desc: 'Add how you agree on a plan and its price.' }, { title: 'Follow-up', desc: 'Add how you follow up.' }],
    ...team(teamTitle, 'Add their qualification'),
    certsTitle: 'Licence', certs: [{ name: 'Add your licence', issuer: 'Add who issued it', year: 'Add the year' }],
    ...faq('Questions', [['Is the first consultation free?', firstConsultation], ['What should I bring?', 'Add what clients should bring.']]),
  };
}

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Beauty & Personal Care')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Beauty & Personal Care types, each with its own starter content. */
export const BEAUTY_STARTER_TYPES: readonly string[] = Object.keys(TYPE_LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return BEAUTY_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasBeautyStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Business types whose reviews describe the service only, like Health (owner decision 2026-11-28). */
export function isMedicalAdjacentBeauty(type: string): boolean {
  return MEDICAL_ADJACENT.has(type);
}

/** Keys of the shared sample that hold invented claims or shop wording; never carried into beauty samples. */
/** What the reference websites add (note/2026-12-10-reference-sites-review/comparison/10-beauty-personal-care.md). */
const salons = (title = 'Our salons', name = 'Add the salon name', services = 'Add the services offered here') => ({
  branchesTitle: title,
  branches: [{ name, address: 'Add the address', hours: 'Add the opening hours', phone: '', services }],
});
const memberships = (plans: Array<[string, string, string]>) => ({
  pricingTitle: 'Memberships',
  plans: plans.map(([name, price, features]) => ({ name, price, period: '/month', features })),
});
type ShopItem = { name: string; desc: string; price: string; optionsLabel?: string; options?: string; options2Label?: string; options2?: string };
const shop = (title: string, items: ShopItem[]) => ({ itemsTitle: title, items });
const HOME_CARE = (what: string): ShopItem[] => [
  { name: `${what} you use in the salon`, desc: 'Add the brand and size', price: 'Add the price' },
  { name: 'Gift set', desc: 'Add what is inside', price: 'Add the price' },
];
const insertAfter = (list: string[], after: string, add: string[]) => {
  const i = list.indexOf(after);
  return [...list.slice(0, i + 1), ...add, ...list.slice(i + 1)];
};
const TYPE_PREMIUM = (t: string) => TYPE_PACKS[t]?.premium ?? [];
const HAIR = SUB_PACKS['hair-barber'].premium;
const SKIN = SUB_PACKS['skin-nails-makeup'].premium;
const BODY = SUB_PACKS['body-wellness'].premium;
const STYLE = SUB_PACKS['style-training'].premium;

/** Sections and content the reference websites show, added over the sub and type packs. */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Hair Salon': {
    premium: insertAfter(HAIR, 'gift_cards', ['items', 'branches']),
    extra: () => ({ ...salons(), ...shop('Hair care to take home', HOME_CARE('Shampoo and treatments')) }),
  },
  "Men's Salon": { premium: insertAfter(HAIR, 'gift_cards', ['branches']), extra: () => salons('Our barbershops') },
  "Men's Grooming": {
    premium: insertAfter(HAIR, 'gift_cards', ['items']),
    extra: () => shop('Shave and beard care', [
      { name: 'Shaving kit', desc: 'Razor, cream and brush', price: 'Add the price' },
      { name: 'Beard oil', desc: 'Add the size', price: 'Add the price', optionsLabel: 'Scent', options: 'Unscented, Cedar, Citrus' },
    ]),
  },
  'Hair Extensions': {
    premium: insertAfter(HAIR, 'services', ['items']),
    extra: () => shop('Hair to buy', [
      { name: 'Human hair bundle', desc: 'Add the origin and weight', price: 'From 3,500 ETB', optionsLabel: 'Length', options: '12 inch, 16 inch, 20 inch, 24 inch', options2Label: 'Texture', options2: 'Straight, Body wave, Curly' },
      { name: 'Clip-in set', desc: 'Add how many pieces', price: 'Add the price', optionsLabel: 'Colour', options: 'Natural black, Dark brown, Burgundy' },
    ]),
  },
  'Wig Shop': {
    premium: insertAfter(HAIR, 'services', ['items']),
    extra: () => shop('Wigs', [
      { name: 'Lace front wig', desc: 'Human hair', price: 'From 6,000 ETB', optionsLabel: 'Length', options: '14 inch, 18 inch, 22 inch', options2Label: 'Colour', options2: 'Natural black, Dark brown, Burgundy' },
      { name: 'Synthetic wig', desc: 'Ready to wear', price: 'From 2,500 ETB', optionsLabel: 'Style', options: 'Straight, Curly, Bob' },
    ]),
  },
  'Skin Care': {
    premium: insertAfter(SKIN, 'gift_cards', ['pricing', 'items', 'branches']),
    extra: () => ({
      ...memberships([['Monthly facial', '1,800 ETB', 'One facial a month, Member price on extra treatments'], ['Facial plus', '3,200 ETB', 'Two treatments a month, Member price on products']]),
      ...shop('Skin care to take home', HOME_CARE('Cleansers and creams')), ...salons('Our studios'),
    }),
  },
  'Nail Studio': { premium: insertAfter(SKIN, 'gift_cards', ['items', 'branches']), extra: () => ({ ...shop('Nail care to take home', HOME_CARE('Polish and nail care')), ...salons('Our studios') }) },
  'Lash Extensions': {
    premium: insertAfter(SKIN, 'gift_cards', ['pricing', 'branches']),
    extra: () => ({ ...memberships([['Refill membership', '1,500 ETB', 'One refill a month, Member price on full sets']]), ...salons('Our studios') }),
  },
  'Waxing Salon': {
    premium: insertAfter(SKIN, 'gift_cards', ['pricing', 'items', 'branches']),
    extra: () => ({
      ...memberships([['Wax pass', '1,200 ETB', 'One wax a month, Member price on extra services']]),
      ...shop('Aftercare to take home', HOME_CARE('Aftercare products')), ...salons('Our studios'),
    }),
  },
  'Henna Art': {
    premium: insertAfter(SKIN, 'services', ['items']),
    extra: () => shop('Henna to buy', [
      { name: 'Henna cones', desc: 'Pack of 5', price: 'Add the price' },
      { name: 'Henna powder', desc: 'Add the weight', price: 'Add the price' },
    ]),
  },
  'Massage Therapy': {
    premium: insertAfter(BODY, 'gift_cards', ['pricing', 'branches']),
    extra: () => ({ ...memberships([['Monthly massage', '1,500 ETB', 'One 60-minute massage a month, Member price on extra sessions']]), ...salons('Our locations', 'Add the location name', 'Add the sessions offered here') }),
  },
  'Aromatherapy': {
    premium: insertAfter(BODY, 'services', ['items']),
    extra: () => shop('Oils and blends', [
      { name: 'Essential oil', desc: 'Add the size', price: 'Add the price', optionsLabel: 'Oil', options: 'Lavender, Eucalyptus, Rosemary' },
      { name: 'Blend for sleep', desc: 'Add what is in it', price: 'Add the price' },
    ]),
  },
  'Reflexology': {
    premium: insertAfter(BODY, 'team', ['certifications']),
    extra: () => ({ certsTitle: 'Training and membership', certs: [{ name: 'Add your training certificate', issuer: 'Add who issued it', number: 'Add the number', year: 'Add the year' }] }),
  },
  'Weight Loss': {
    premium: insertAfter(TYPE_PREMIUM('Weight Loss'), 'services', ['pricing']),
    extra: () => ({
      pricingTitle: 'Programmes',
      plans: [
        { name: 'Coaching', price: 'Add the price', period: '/month', features: 'Weekly check-in, Meal plan' },
        { name: 'Coaching and group', price: 'Add the price', period: '/month', features: 'Weekly check-in, Meal plan, Group sessions' },
      ],
    }),
  },
  'Beauty Box': {
    premium: insertAfter(SUB_PACKS['beauty-products'].premium, 'items', ['pricing']),
    extra: () => ({
      pricingTitle: 'Subscribe',
      plans: [
        { name: 'Monthly box', price: '1,200 ETB', period: '/month', features: 'Five products, Cancel any time' },
        { name: 'Three months', price: '3,300 ETB', period: 'for three months', features: 'Five products a month, Paid up front' },
      ],
    }),
  },
  'Beauty Equipment': {
    premium: insertAfter(SUB_PACKS['beauty-products'].premium, 'items', ['quote_request']),
    extra: () => ({ quoteTitle: 'Fitting out a salon?', quoteDesc: 'Tell us the size of your salon and what you need, and we send you a package price.', quoteServices: 'Chairs and stations, Treatment beds, Full salon package' }),
  },
  'Image Consultant': {
    premium: insertAfter(STYLE, 'services', ['items']),
    extra: () => shop('Shop', [
      { name: 'Colour swatch wallet', desc: 'Your colours to carry when you shop', price: 'Add the price', optionsLabel: 'Season', options: 'Spring, Summer, Autumn, Winter' },
      { name: 'Style guide', desc: 'Printed guide after your session', price: 'Add the price' },
    ]),
  },
  'Beauty School': {
    premium: insertAfter(TYPE_PREMIUM('Beauty School'), 'event_schedule', ['booking', 'branches']),
    extra: () => ({
      bookingTitle: 'Book a school tour', bookingDesc: 'Choose a day and time to visit the school and meet the teachers.', bookingBtn: 'Book a tour',
      ...salons('Our schools', 'Add the school name', 'Add the courses taught here'),
    }),
  },
  'Personal Stylist': {
    premium: insertAfter(STYLE, 'services', ['pricing']),
    extra: () => ({
      pricingTitle: 'Packages',
      plans: [
        { name: 'One look', price: 'Add the price', period: '/session', features: 'One consultation, Shopping list' },
        { name: 'Full wardrobe', price: 'Add the price', period: '', features: 'Wardrobe edit, Two shopping trips' },
      ],
    }),
  },
};

/** Per-type wording laid over the packs (reference review comparison/10-beauty-personal-care.md). */
const TYPE_EXTRA: Record<string, Record<string, unknown>> = {
  'Barber Supply': { offerTitle: 'Clipper and blades bundle', offerDesc: 'A hair clipper with a spare blade at a bundle price. Add the price and the end date.' },
  'Perfume Shop': { offerTitle: 'Holiday gift sets', offerDesc: 'A free gift bag with every gift set before Genna. Add the end date.' },
  'Natural Soap': { offerTitle: 'Buy three bars, get one free', offerDesc: 'Mix any scents. Add the end date.' },
  'Herbal Beauty': { offerTitle: 'Hair oil and body butter set', offerDesc: 'Both for 700 ETB instead of 800 ETB. Add the end date.' },
  'Beauty Box': { offerTitle: 'Your first box for less', offerDesc: 'Your first monthly box for 1,000 ETB, then 1,200 ETB a month. Add the end date.' },
  'Beauty Equipment': {
    offerTitle: 'Salon starter set', offerDesc: 'A salon chair, a hair dryer and a facial steamer together at a package price. Ask us for a quote.',
    ...faq('Questions', [['Is there a warranty?', 'Add the warranty on each machine and who repairs it.'], ['Do you deliver and set up?', 'Add whether you deliver and install equipment, and the fee.'], ['Can I return a product?', 'Add your return rule.']]),
  },
  'Fitness Wear': {
    offerTitle: 'Leggings and top set', offerDesc: 'Leggings and a sports top for 1,400 ETB instead of 1,550 ETB. Add the end date.',
    ...faq('Questions', [['How do I choose my size?', 'Add your size guide in centimetres.'], ['Can I exchange a size?', 'Add your exchange and return rule.']]),
  },
  'Makeup Agency': {
    ...booking('Book an artist for your event', 'Book an artist'),
    ...faq('Before we come to you', [
      ['Do I pay when I book?', 'Add whether you ask for a deposit.'],
      ['Do you charge for travel?', 'Add your travel fee and the areas you cover.'],
      ['What if I need to cancel?', 'Add your cancellation rule.'],
    ]),
  },
};

const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle'];

export function beautySample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: () => ({ ...own.extra(), ...(ref?.extra ? ref.extra() : {}) }) };
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  const lines = TYPE_LINES[typeKey].map((l) => ({ ...l }));
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add who you are, what you do and where to find you.',
    ...(pack.shop ? { itemsTitle: pack.listTitle, items: lines } : { servTitle: pack.listTitle, services: lines }),
    ...pack.extra(),
    ...TYPE_EXTRA[typeKey],
  });
  let sections = premium ? pack.premium : pack.starter;
  if (MEDICAL_ADJACENT.has(typeKey)) sections = sections.filter((s) => s !== 'before_after');
  return { activeSections: [...new Set(sections)], formData };
}
