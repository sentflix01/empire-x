/**
 * commerceStarterContent.ts
 *
 * Studio starter content for the 30 Business & Commerce types. Each type gets
 * the section order real stores of its kind use and sample items that fit it,
 * instead of one shared sample with the name swapped in (audit F-001,
 * note/2026-11-27-business-commerce-audit/REPORT.md §3).
 *
 * Rules:
 * - Sample items show what to sell; owners replace them. Sample wording never
 *   states facts for the owner (delivery times, guarantees, customer counts,
 *   discounts, opening days) — test/businessTemplateClaims.test.ts checks every
 *   type (audit F-002, LEGAL-01).
 * - Starter samples use at most 5 sections so they publish on every paid plan
 *   (backend/lib/builderSectionRequirements.js: more than 5 needs Premium).
 * - Only freemium sections in Starter; Premium samples may use Premium sections
 *   (map, booking), never Pro ones.
 * - Behind the flag commerce_starter_content (docs/product/FEATURE_FLAGS.md).
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';

export type SampleItem = { name: string; desc: string; price: string };
export interface CommerceSample { activeSections: string[]; formData: Record<string, unknown> }

/** Three sample items per type: what a real store of that type puts first. */
const TYPE_ITEMS: Record<string, SampleItem[]> = {
  'Fashion & Clothing Store': [
    { name: 'Hand-woven cotton dress', desc: 'Sizes S–XL', price: '2,400 ETB' },
    { name: 'Linen shirt', desc: 'Sizes S–XXL', price: '1,900 ETB' },
    { name: 'Netela scarf', desc: 'One size', price: '850 ETB' },
  ],
  'Jewelry Shop': [
    { name: 'Gold pendant necklace', desc: '18k, 45 cm chain', price: '18,000 ETB' },
    { name: 'Silver Meskel cross', desc: 'Hand-made, with chain', price: '3,200 ETB' },
    { name: 'Wedding ring', desc: 'Sizes on request', price: 'Get Quote' },
  ],
  'Cosmetics Store': [
    { name: 'Moisturising face cream', desc: '50 ml, for dry skin', price: '950 ETB' },
    { name: 'Matte lipstick', desc: 'Six shades', price: '600 ETB' },
    { name: 'Shea body butter', desc: '200 g', price: '700 ETB' },
  ],
  'Baby & Maternity': [
    { name: 'Newborn starter set', desc: 'Bodysuits, hat and blanket', price: '2,200 ETB' },
    { name: 'Baby carrier', desc: 'For 3–18 months', price: '3,800 ETB' },
    { name: 'Maternity dress', desc: 'Sizes S–XL', price: '1,800 ETB' },
  ],
  'Thrift Store': [
    { name: 'Denim jacket (pre-loved)', desc: 'Size M, good condition', price: '900 ETB' },
    { name: 'Leather handbag (pre-loved)', desc: 'Brown, medium', price: '1,200 ETB' },
    { name: 'Clothing bundle', desc: '5 items, choose your size', price: '1,500 ETB' },
  ],
  'Luggage Store': [
    { name: 'Cabin suitcase', desc: '55 cm, four wheels', price: '6,500 ETB' },
    { name: 'Large suitcase', desc: '75 cm, four wheels', price: '8,900 ETB' },
    { name: 'Travel backpack', desc: '35 litres', price: '3,400 ETB' },
  ],
  'Textile & Fabric': [
    { name: 'Cotton fabric', desc: 'Price per metre, 12 colours', price: '350 ETB' },
    { name: 'Habesha kemis fabric', desc: 'Price per metre, hand-woven', price: '900 ETB' },
    { name: 'Bulk fabric order', desc: 'Rolls for tailors and factories', price: 'Get Quote' },
  ],
  'Electronics & Appliances': [
    { name: 'Smartphone 128 GB', desc: 'Dual SIM, black or blue', price: '18,500 ETB' },
    { name: '43" LED TV', desc: 'Smart TV, full HD', price: '32,000 ETB' },
    { name: 'Blender 1.5 L', desc: 'Three speeds', price: '4,200 ETB' },
  ],
  'Furniture & Decor': [
    { name: 'Three-seat sofa', desc: 'Fabric, four colours', price: '38,000 ETB' },
    { name: 'Dining table set', desc: 'Table and six chairs', price: '45,000 ETB' },
    { name: 'Made-to-measure furniture', desc: 'Tell us the size and wood', price: 'Get Quote' },
  ],
  'Bookshop & Stationery': [
    { name: 'Grade 12 exam guide', desc: 'Maths and science', price: '450 ETB' },
    { name: 'Notebook pack', desc: '5 × 100 pages', price: '300 ETB' },
    { name: 'Amharic novel', desc: 'Paperback', price: '380 ETB' },
  ],
  'Toys & Children': [
    { name: 'Building blocks set', desc: '120 pieces, age 4+', price: '1,600 ETB' },
    { name: 'Remote-control car', desc: 'Rechargeable', price: '2,300 ETB' },
    { name: 'Picture book', desc: 'Amharic and English', price: '350 ETB' },
  ],
  'Sports Equipment': [
    { name: 'Football', desc: 'Size 5', price: '1,200 ETB' },
    { name: 'Running shoes', desc: 'Sizes 38–46', price: '4,500 ETB' },
    { name: 'Dumbbell pair', desc: '2 × 5 kg', price: '2,800 ETB' },
  ],
  'Music Instruments': [
    { name: 'Acoustic guitar', desc: 'With bag', price: '9,500 ETB' },
    { name: 'Krar', desc: 'Hand-made', price: '4,000 ETB' },
    { name: 'Keyboard 61 keys', desc: 'With stand', price: '14,000 ETB' },
  ],
  'Pet Shop': [
    { name: 'Dog food 10 kg', desc: 'Adult dogs', price: '3,600 ETB' },
    { name: 'Cat litter 5 L', desc: 'Clumping', price: '900 ETB' },
    { name: 'Pet collar and lead', desc: 'Sizes S–L', price: '650 ETB' },
  ],
  'Gift Shop': [
    { name: 'Gift box', desc: 'Coffee, cup and card', price: '1,800 ETB' },
    { name: 'Personalised mug', desc: 'Your name or photo', price: '600 ETB' },
    { name: 'Custom gift hamper', desc: 'Tell us your budget', price: 'Get Quote' },
  ],
  'Camera Rental': [
    { name: 'DSLR camera with lens', desc: 'Price per day', price: '2,500 ETB' },
    { name: 'Video light kit', desc: 'Price per day', price: '1,200 ETB' },
    { name: 'Wedding shoot kit', desc: 'Camera, lenses and lights', price: 'Get Quote' },
  ],
  'Religious Products': [
    { name: 'Hand-painted icon', desc: '20 × 30 cm', price: '2,800 ETB' },
    { name: 'Prayer book', desc: 'Ge’ez and Amharic', price: '450 ETB' },
    { name: 'Wooden cross', desc: 'Hand-carved', price: '700 ETB' },
  ],
  'Pharmacy & Drugstore': [
    { name: 'Paracetamol 500 mg', desc: 'Pack of 20', price: '60 ETB' },
    { name: 'Digital thermometer', desc: 'For the whole family', price: '450 ETB' },
    { name: 'Vitamin C 1000 mg', desc: '30 tablets', price: '380 ETB' },
  ],
  'Supermarket & Grocery': [
    { name: 'Teff flour 5 kg', desc: 'White teff', price: '950 ETB' },
    { name: 'Cooking oil 3 L', desc: 'Sunflower', price: '780 ETB' },
    { name: 'Fresh milk 1 L', desc: 'Pasteurised', price: '95 ETB' },
  ],
  'Cleaning Supplies': [
    { name: 'Floor cleaner 5 L', desc: 'Pine scent', price: '650 ETB' },
    { name: 'Laundry soap 3 kg', desc: 'Powder', price: '520 ETB' },
    { name: 'Office cleaning pack', desc: 'For offices and hotels', price: 'Get Quote' },
  ],
  'Gas Station': [
    { name: 'Benzine', desc: 'Price per litre', price: 'Add today’s price' },
    { name: 'Diesel', desc: 'Price per litre', price: 'Add today’s price' },
    { name: 'Engine oil 4 L', desc: 'From our shop', price: '2,600 ETB' },
  ],
  'Auto Parts & Garage': [
    { name: 'Brake pads', desc: 'Tell us your car model', price: '3,200 ETB' },
    { name: 'Engine oil 5W-30, 4 L', desc: 'Synthetic', price: '2,600 ETB' },
    { name: 'Car battery 70Ah', desc: 'Fitting on request', price: '9,800 ETB' },
  ],
  'Hardware Store': [
    { name: 'Cement 50 kg', desc: 'Price per bag', price: '1,100 ETB' },
    { name: 'Wall paint 20 L', desc: 'White, interior', price: '3,900 ETB' },
    { name: 'Building materials order', desc: 'Send your list', price: 'Get Quote' },
  ],
  'Car Care Products': [
    { name: 'Car shampoo 1 L', desc: 'Concentrate', price: '550 ETB' },
    { name: 'Tyre shine', desc: '500 ml spray', price: '480 ETB' },
    { name: 'Microfibre cloths', desc: 'Pack of 6', price: '420 ETB' },
  ],
  'Chemical Supplies': [
    { name: 'Industrial detergent 20 L', desc: 'For factories', price: 'Get Quote' },
    { name: 'Lab-grade ethanol 1 L', desc: 'Safety sheet available', price: '1,400 ETB' },
    { name: 'Water treatment chemicals', desc: 'Tell us the volume', price: 'Get Quote' },
  ],
  'Wholesale Supplier': [
    { name: 'Rice, carton of 10 × 5 kg', desc: 'For shops and hotels', price: '7,800 ETB' },
    { name: 'Soft drinks, crate of 24', desc: 'Mixed flavours', price: '1,200 ETB' },
    { name: 'Large orders', desc: 'Send your list for a price', price: 'Get Quote' },
  ],
  'Import/Export': [
    { name: 'Product sourcing', desc: 'Tell us the product, quantity and country', price: 'Get Quote' },
    { name: 'Customs paperwork', desc: 'Add which documents you prepare', price: 'Get Quote' },
    { name: 'Freight coordination', desc: 'Add the routes you handle', price: 'Get Quote' },
  ],
  'Office Supplies': [
    { name: 'A4 paper, box of 5 reams', desc: '80 g', price: '1,900 ETB' },
    { name: 'Office chair', desc: 'Adjustable', price: '6,500 ETB' },
    { name: 'Monthly office supply', desc: 'For companies', price: 'Get Quote' },
  ],
  'Printing & Branding': [
    { name: 'Business cards', desc: '500 cards, both sides', price: '1,200 ETB' },
    { name: 'Roll-up banner', desc: '85 × 200 cm with stand', price: '3,500 ETB' },
    { name: 'Branded T-shirts and caps', desc: 'Send your logo and quantity', price: 'Get Quote' },
  ],
  'Real Estate Agency': [
    { name: '3-bedroom apartment, Bole', desc: 'For sale · 145 m² · 2 bathrooms', price: 'Get Quote' },
    { name: 'Office space, Kazanchis', desc: 'For rent · 120 m²', price: 'Get Quote' },
    { name: 'Villa with garden, CMC', desc: 'For sale · 4 bedrooms', price: 'Get Quote' },
  ],
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

/** Plain section headings and prompts shared by every pack (no claims). */
const delivery = (title = 'Delivery') => ({
  deliveryTitle: title,
  deliveryZones: [
    { zone: 'Your area', fee: 'Add your fee', time: 'Add how long it takes' },
    { zone: 'Other areas', fee: 'Add your fee', time: 'Add how long it takes' },
  ],
});
const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });

interface Pack {
  hero: { subtitle: string; cta: string };
  itemsTitle: string;
  starter: string[];
  premium: string[];
  extra: (name: string) => Record<string, unknown>;
}

const SUB_PACKS: Record<string, Pack> = {
  'fashion-lifestyle': {
    hero: { subtitle: 'New arrivals are in. Find your style.', cta: 'Shop new arrivals' },
    itemsTitle: 'New arrivals',
    starter: ['hero', 'offer', 'items', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'features', 'delivery', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      offerTitle: 'Add this week’s offer',
      offerBtn: 'Shop now',
      featTitle: 'Why shop with us',
      features: [{ name: 'Add a reason', desc: 'For example how you choose your fabrics' }, { name: 'Add a reason', desc: 'For example how exchanges work' }],
      ...faq('Sizes and exchanges', [['How do I find my size?', 'Add your size guide or ask buyers to message their measurements.'], ['Can I exchange an item?', 'Add your exchange rules here.']]),
      ...delivery('Delivery and pickup'),
      payTitle: 'How to pay',
    }),
  },
  'home-tech-hobbies': {
    hero: { subtitle: 'Shop our best sellers and newest arrivals.', cta: 'See best sellers' },
    itemsTitle: 'Best sellers',
    starter: ['hero', 'items', 'brands', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'brands', 'features', 'delivery', 'payment_info', 'hours', 'map', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s deal',
      offerBtn: 'See the deal',
      brandsTitle: 'Brands we carry',
      brands: [{ name: 'Add a brand', note: 'For example: authorised dealer' }, { name: 'Add a brand' }],
      featTitle: 'Why buy here',
      features: [{ name: 'Add your warranty terms', desc: 'What is covered and for how long' }, { name: 'Add installation or set-up', desc: 'If you offer it, and its price' }],
      ...faq('Questions before you buy', [['Is there a warranty?', 'Add your warranty terms.'], ['Can I collect from the shop?', 'Add where and when buyers can collect.']]),
      ...delivery('Delivery'),
      payTitle: 'How to pay',
      hoursTitle: 'Shop hours',
      mapTitle: 'Visit our shop',
    }),
  },
  'daily-essentials': {
    hero: { subtitle: 'Order your everyday essentials from us.', cta: 'Start shopping' },
    itemsTitle: 'Shop by aisle',
    starter: ['hero', 'items', 'delivery', 'payment_info', 'contact'],
    premium: ['hero', 'offer', 'items', 'delivery', 'payment_info', 'hours', 'faq', 'contact', 'social'],
    extra: () => ({
      offerTitle: 'Add this week’s offer',
      offerBtn: 'Shop now',
      ...delivery('Delivery areas and fees'),
      deliveryNote: 'Add your delivery days and any minimum order.',
      payTitle: 'How to pay',
      hoursTitle: 'Opening hours',
      ...faq('Ordering', [['How do I order?', 'Tap Buy on an item, or message us your list.'], ['Which areas do you deliver to?', 'Add your delivery areas above.']]),
    }),
  },
  'auto-hardware': {
    hero: { subtitle: 'Parts, tools and materials. Tell us what you need.', cta: 'Find your part' },
    itemsTitle: 'Popular items',
    starter: ['hero', 'items', 'services', 'hours', 'contact'],
    premium: ['hero', 'items', 'services', 'booking', 'brands', 'hours', 'map', 'payment_info', 'contact'],
    extra: () => ({
      servTitle: 'Services',
      services: [
        { name: 'Fitting or installation', desc: 'Add what you fit and how long it takes', price: 'Get Quote' },
        { name: 'Add a service', desc: 'Describe the service', price: 'Get Quote' },
      ],
      bookingTitle: 'Book a service',
      bookingDesc: 'Tell us your car or project and the day that suits you.',
      bookingBtn: 'Request a booking',
      brandsTitle: 'Brands we stock',
      brands: [{ name: 'Add a brand' }, { name: 'Add a brand' }],
      hoursTitle: 'Opening hours',
      mapTitle: 'Find us',
      payTitle: 'How to pay',
    }),
  },
  'trade-b2b-property': {
    hero: { subtitle: 'Supplying shops, offices and businesses. Ask for a price.', cta: 'Ask for a price' },
    itemsTitle: 'Our range',
    starter: ['hero', 'items', 'about', 'faq', 'contact'],
    premium: ['hero', 'items', 'about', 'process', 'features', 'faq', 'payment_info', 'contact', 'social'],
    extra: (name) => ({
      aboutTitle: `About ${name}`,
      aboutDesc: 'Add who you supply, what you stock and how ordering works.',
      processTitle: 'How ordering works',
      processSteps: [{ title: 'Send your list', desc: 'Tell us the products and quantities.' }, { title: 'Get a price', desc: 'We reply with a quote.' }, { title: 'Pay and receive', desc: 'Add how payment and delivery work.' }],
      featTitle: 'Who we supply',
      features: [{ name: 'Add a kind of customer', desc: 'For example shops, hotels or offices' }, { name: 'Add a kind of customer', desc: 'And how you help them' }],
      ...faq('Ordering', [['Is there a minimum order?', 'Add your minimum order here.'], ['Do you offer prices for large orders?', 'Add how you price large orders.']]),
      payTitle: 'How to pay',
    }),
  },
};

/** Types whose selling works differently from their subcategory (REPORT.md §3). */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Pharmacy & Drugstore': {
    hero: { subtitle: 'Medicines, health and personal care products.', cta: 'See our products' },
    itemsTitle: 'Health products',
    starter: ['hero', 'items', 'certifications', 'hours', 'contact'],
    premium: ['hero', 'items', 'certifications', 'delivery', 'payment_info', 'hours', 'faq', 'contact', 'social'],
    extra: () => ({
      certsTitle: 'Our licence',
      certs: [{ name: 'Add your pharmacy licence', issuer: 'Add who issued it', year: 'Add the year' }],
      hoursTitle: 'Opening hours',
      ...delivery('Delivery'),
      payTitle: 'How to pay',
      ...faq('Prescriptions', [['How do I order a prescription medicine?', 'Add how customers send you their prescription and how you check it.'], ['Can I ask a pharmacist?', 'Add how customers can reach your pharmacist.']]),
    }),
  },
  'Gas Station': {
    hero: { subtitle: 'Fuel, car care and a shop on the way.', cta: 'See today’s prices' },
    itemsTitle: 'Today’s prices',
    starter: ['hero', 'items', 'services', 'hours', 'contact'],
    premium: ['hero', 'items', 'services', 'hours', 'map', 'payment_info', 'contact'],
    extra: () => ({
      servTitle: 'At our station',
      services: [{ name: 'Car wash', desc: 'Add your price', price: '' }, { name: 'Tyre air and repair', desc: 'Add your price', price: '' }, { name: 'Shop', desc: 'Add what you sell', price: '' }],
      hoursTitle: 'Opening hours',
      mapTitle: 'Find the station',
      payTitle: 'How to pay',
    }),
  },
  'Real Estate Agency': {
    hero: { subtitle: 'Homes and offices for sale and rent.', cta: 'See listings' },
    itemsTitle: 'Featured listings',
    starter: ['hero', 'items', 'team', 'faq', 'contact'],
    premium: ['hero', 'items', 'team', 'booking', 'certifications', 'faq', 'map', 'contact', 'social'],
    extra: () => ({
      teamTitle: 'Our agents',
      members: [{ name: 'Add an agent', role: 'Add their role', bio: 'Add the areas they cover' }],
      bookingTitle: 'Book a viewing',
      bookingDesc: 'Tell us which property and the day that suits you.',
      bookingBtn: 'Request a viewing',
      certsTitle: 'Licensed agency',
      certs: [{ name: 'Add your broker licence', issuer: 'Add who issued it', year: 'Add the year' }],
      ...faq('Buying and renting', [['How do I book a viewing?', 'Tap a listing or message us with the property name.'], ['What documents do I need?', 'Add what buyers and tenants should prepare.']]),
      mapTitle: 'Our office',
    }),
  },
  'Printing & Branding': {
    hero: { subtitle: 'Print and branding for businesses and events. Send your design.', cta: 'Ask for a price' },
    itemsTitle: 'Popular print jobs',
    starter: ['hero', 'items', 'about', 'faq', 'contact'],
    premium: ['hero', 'items', 'portfolio', 'process', 'faq', 'payment_info', 'contact', 'social'],
    extra: (name) => ({
      aboutTitle: `About ${name}`,
      aboutDesc: 'Add what you print, the machines you use and how to order.',
      portTitle: 'Our work',
      portfolio: [{ title: 'Add a job you printed', desc: 'Add what you made' }],
      processTitle: 'How it works',
      processSteps: [{ title: 'Send your design', desc: 'Share your file or idea by message.' }, { title: 'Approve the proof', desc: 'Add how you share the proof.' }, { title: 'Collect or receive', desc: 'Add how buyers get their order.' }],
      ...faq('Ordering print', [['Which file types do you accept?', 'Add the file types you accept.'], ['Can you design it for me?', 'Add whether you offer design and its price.']]),
      payTitle: 'How to pay',
    }),
  },
};
/** Subcategory key of each Business & Commerce type, from the shared taxonomy. */
const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Business & Commerce')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Business & Commerce types, each with its own starter content. */
export const COMMERCE_STARTER_TYPES: readonly string[] = Object.keys(TYPE_ITEMS);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return COMMERCE_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

/** Whether this Business & Commerce type has its own starter content. */
export function hasCommerceStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/**
 * Starter or Premium sample for a Business & Commerce type, or null when the
 * type has no pack (an owner-typed type keeps the older sample).
 * `base` is the shared sample (contact placeholders, colours) to build on.
 */
export function commerceSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const pack: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const extra = pack.extra(typeKey);
  const formData: Record<string, unknown> = { ...base };
  // The shared base has invented numbers and promises (audit F-002): never carry them over.
  for (const key of ['stats', 'statsTitle', 'plans', 'pricingTitle', 'services', 'servTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'ctaTitle', 'ctaDesc', 'ctaBtn']) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add your story: who you are, what you sell and what makes you different.',
    itemsTitle: pack.itemsTitle,
    items: TYPE_ITEMS[typeKey].map((i) => ({ ...i })),
    ...extra,
  });
  return { activeSections: [...new Set(premium ? pack.premium : pack.starter)], formData };
}
