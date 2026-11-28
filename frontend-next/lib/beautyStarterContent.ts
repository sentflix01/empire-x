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

type Line = { name: string; desc: string; price: string };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });

/** Three sample services (or products for shops) per type. */
const TYPE_LINES: Record<string, Line[]> = {
  // Hair & Barber
  'Hair Salon': [L('Box braids', 'About 3 hours', 'From 1,500 ETB'), L('Wash and blow-dry', '45 minutes', 'From 400 ETB'), L('Colour', 'Price after a short consultation', 'Get Quote')],
  "Men's Salon": [L('Haircut', '30 minutes', 'From 300 ETB'), L('Haircut and beard trim', '45 minutes', 'From 450 ETB'), L('Kids haircut', '20 minutes', 'From 200 ETB')],
  "Men's Grooming": [L('Hot towel shave', '30 minutes', 'From 350 ETB'), L('Beard shape-up', '20 minutes', 'From 250 ETB'), L('Face cleanse', '30 minutes', 'From 500 ETB')],
  'Barber Supply': [L('Hair clipper', 'Ask for the model', 'From 2,500 ETB'), L('Barber cape', 'Several colours', 'From 450 ETB'), L('Clipper blades', 'Price per blade', 'Get Quote')],
  'Hair Extensions': [L('Human hair bundle', 'Choose length and texture', 'From 3,500 ETB'), L('Extension fitting', 'About 2 hours', 'From 1,200 ETB'), L('Extension removal', '45 minutes', 'From 400 ETB')],
  'Wig Shop': [L('Lace front wig', 'Choose length and colour', 'From 6,000 ETB'), L('Wig styling', '60 minutes', 'From 600 ETB'), L('Wig fitting', '30 minutes', 'From 300 ETB')],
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
  'Beauty Box': [L('Monthly beauty box', 'Five products', 'From 1,500 ETB'), L('Gift box', 'Choose the products', 'Get Quote'), L('Mini sample box', 'Three samples', 'From 600 ETB')],
  'Beauty Equipment': [L('Salon chair', 'Ask for colours', 'From 18,000 ETB'), L('Hair dryer', 'Professional', 'From 4,500 ETB'), L('Facial steamer', 'Ask for the model', 'Get Quote')],
  'Fitness Wear': [L('Leggings', 'Sizes S–XL', 'From 900 ETB'), L('Sports top', 'Sizes S–XL', 'From 650 ETB'), L('Running shoes', 'Ask for sizes', 'From 3,200 ETB')],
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
      ...gifts(),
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
  'Wig Shop': { hero: { subtitle: 'Wigs to buy, and fitting and styling by appointment.', cta: 'See wigs' }, listTitle: 'Wigs and services' },
  'Bridal Services': {
    hero: { subtitle: 'Tell us your wedding date and book a trial.', cta: 'Book a trial' },
    premium: ['hero', 'services', 'booking', 'gallery', 'team', 'faq', 'contact'],
    extra: () => ({ ...gallery('Our brides'), ...team('Our artists', 'Add their speciality'), ...booking('Book a trial or ask for your date', 'Book a trial'),
      ...faq('Questions', [['How early should I book?', 'Add how far ahead brides should book.'], ['Do you ask for a deposit?', 'Add your deposit and cancellation rule.']]) }),
  },
  'Tattoo Studio': {
    hero: { subtitle: 'Book a design consultation.', cta: 'Book a consultation' },
    extra: () => ({ ...gallery('Our work'), ...team('Our artists', 'Add their style'), ...booking('Book a consultation', 'Book a consultation'), ...gifts(),
      ...faq('Before your visit', [['Is there an age limit?', 'Add your age rule.'], ['How do I care for a new tattoo?', 'Add your aftercare advice.']]) }),
  },
  'Body Sculpting': {
    hero: { subtitle: 'Start with a consultation.', cta: 'Book a consultation' },
    starter: ['hero', 'services', 'team', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'process', 'team', 'certifications', 'faq', 'contact'],
    extra: () => consultationFirst('Our team'),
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

function consultationFirst(teamTitle: string) {
  return {
    ...booking('Book a consultation', 'Book a consultation'),
    processTitle: 'How it works',
    processSteps: [{ title: 'Consultation', desc: 'We listen and explain the options.' }, { title: 'Your plan', desc: 'Add how you agree on a plan and its price.' }, { title: 'Follow-up', desc: 'Add how you follow up.' }],
    ...team(teamTitle, 'Add their qualification'),
    certsTitle: 'Licence', certs: [{ name: 'Add your licence', issuer: 'Add who issued it', year: 'Add the year' }],
    ...faq('Questions', [['Is the first consultation free?', 'Add the price of the first consultation.'], ['What should I bring?', 'Add what clients should bring.']]),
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
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle'];

export function beautySample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const pack: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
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
  });
  let sections = premium ? pack.premium : pack.starter;
  if (MEDICAL_ADJACENT.has(typeKey)) sections = sections.filter((s) => s !== 'before_after');
  return { activeSections: [...new Set(sections)], formData };
}
