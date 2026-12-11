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
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

export type SampleItem = { name: string; desc: string; price: string; unit?: string; minOrder?: string; repeatable?: boolean; optionsLabel?: string; options?: string; options2Label?: string; options2?: string };
export interface CommerceSample { activeSections: string[]; formData: Record<string, unknown> }

/** Three sample items per type: what a real store of that type puts first. */
const TYPE_ITEMS: Record<string, SampleItem[]> = {
  'Fashion & Clothing Store': [
    { name: 'Hand-woven cotton dress', desc: 'Sizes S–XL', price: '2,400 ETB', optionsLabel: 'Size', options: 'S, M, L, XL', options2Label: 'Colour', options2: 'White, Green, Blue' },
    { name: 'Linen shirt', desc: 'Sizes S–XXL', price: '1,900 ETB', optionsLabel: 'Size', options: 'S, M, L, XL, XXL' },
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
    { name: 'Maternity dress', desc: 'Sizes S–XL', price: '1,800 ETB', optionsLabel: 'Size', options: 'S, M, L, XL' },
    { name: 'Baby gift set', desc: 'Gift-wrapped; add what is inside', price: '2,900 ETB' },
  ],
  'Thrift Store': [
    { name: 'Denim jacket (pre-loved)', desc: 'Size M, good condition', price: '900 ETB' },
    { name: 'Leather handbag (pre-loved)', desc: 'Brown, medium', price: '1,200 ETB' },
    { name: 'Clothing bundle', desc: '5 items, choose your size', price: '1,500 ETB' },
  ],
  'Luggage Store': [
    { name: 'Cabin suitcase', desc: '55 cm, four wheels', price: '6,500 ETB', optionsLabel: 'Colour', options: 'Black, Navy, Red' },
    { name: 'Large suitcase', desc: '75 cm, four wheels', price: '8,900 ETB' },
    { name: 'Travel backpack', desc: '35 litres', price: '3,400 ETB' },
  ],
  'Textile & Fabric': [
    { name: 'Cotton fabric', desc: 'Price per metre', price: '350 ETB', unit: 'metre', optionsLabel: 'Colour', options: 'White, Black, Navy, Red' },
    { name: 'Habesha kemis fabric', desc: 'Price per metre, hand-woven', price: '900 ETB', unit: 'metre' },
    { name: 'Bulk fabric order', desc: 'Rolls for tailors and factories', price: 'Get Quote' },
    { name: 'Fabric swatch', desc: 'A small sample, about 10 × 10 cm', price: '50 ETB' },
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
    { name: 'Running shoes', desc: 'Sizes 38–46', price: '4,500 ETB', optionsLabel: 'Size', options: '38, 39, 40, 41, 42, 43, 44, 45, 46' },
    { name: 'Football jersey', desc: 'Sizes S–XL', price: '1,500 ETB', optionsLabel: 'Size', options: 'S, M, L, XL', options2Label: 'Colour', options2: 'Red, Blue, White' },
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
    { name: 'Baptism gift set', desc: 'Neck cross (mateb), candle and prayer book', price: '1,800 ETB' },
    { name: 'Wedding icon', desc: 'Hand-painted, 20 × 30 cm', price: '2,800 ETB' },
    { name: 'Wooden cross for the home', desc: 'Hand-carved', price: '700 ETB' },
    { name: 'Prayer book', desc: 'Ge’ez and Amharic, for every day', price: '450 ETB' },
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
    { name: 'Floor cleaner 5 L', desc: 'Pine scent', price: '650 ETB', repeatable: true },
    { name: 'Laundry soap 3 kg', desc: 'Powder', price: '520 ETB', repeatable: true },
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
    { name: 'Wash kit', desc: 'Shampoo, sponge, cloths and tyre shine', price: '1,600 ETB' },
  ],
  'Chemical Supplies': [
    { name: 'Industrial detergent 20 L', desc: 'For factories', price: 'Get Quote' },
    { name: 'Lab-grade ethanol 1 L', desc: 'Safety sheet available', price: '1,400 ETB' },
    { name: 'Water treatment chemicals', desc: 'Tell us the volume', price: 'Get Quote' },
  ],
  'Wholesale Supplier': [
    { name: 'Rice, 50 kg bag', desc: 'For shops and hotels; price per bag', price: '7,800 ETB', unit: 'bag', minOrder: '5' },
    { name: 'Soft drinks, crate of 24', desc: 'Mixed flavours; price per crate', price: '1,200 ETB', unit: 'crate', minOrder: '10' },
    { name: 'Large orders', desc: 'Send your list for a price', price: 'Get Quote' },
  ],
  'Import/Export': [
    { name: 'Product sourcing', desc: 'Tell us the product, quantity and country', price: 'Get Quote' },
    { name: 'Customs paperwork', desc: 'Add which documents you prepare', price: 'Get Quote' },
    { name: 'Freight coordination', desc: 'Add the routes you handle', price: 'Get Quote' },
  ],
  'Office Supplies': [
    { name: 'A4 paper, box of 5 reams', desc: '80 g', price: '1,900 ETB', repeatable: true },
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


/** A branch placeholder for the Our branches section (reference-sites review, Dec 2026). */
const branches = (title = 'Our branches') => ({
  branchesTitle: title,
  branches: [{ name: 'Add a branch name', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: '' }],
});
/** A quote or request form: what the buyer needs, with optional choices. */
const quote = (title: string, desc: string, services = '') => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });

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
    premium: ['hero', 'items', 'certifications', 'booking', 'delivery', 'branches', 'payment_info', 'hours', 'faq', 'contact', 'social'],
    extra: () => ({
      bookingTitle: 'Book a health check', bookingDesc: 'Tell us the service, such as a blood pressure check, and the day that suits you.', bookingBtn: 'Request a booking',
      ...branches(),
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
    premium: ['hero', 'items', 'services', 'branches', 'hours', 'map', 'payment_info', 'contact'],
    extra: () => ({
      branchesTitle: 'Our stations',
      branches: [{ name: 'Add a station name', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: 'Add the fuels and services, for example Benzine, Diesel, Car wash' }],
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
    starter: ['hero', 'properties', 'team', 'faq', 'contact'],
    premium: ['hero', 'properties', 'team', 'booking', 'certifications', 'faq', 'map', 'contact', 'social'],
    extra: () => ({
      // Listings with sale/rent, size, bedrooms and a viewing enquiry, as the
      // reference agency sites show them (reference-sites review, Dec 2026).
      unitsTitle: 'Featured listings', unitsDesc: 'Ask about a property or book a viewing. Nothing is paid or reserved on the website.',
      units: [
        { name: '3-bedroom apartment, Bole', photo: '', unit_type: 'Apartment for sale', size: '145 m²', bedrooms: '3', floor: '', price: 'Add the price, or Call for price', ready: 'Ready now', payment_plan: '', title_status: 'Add where the title deed is', desc: '2 bathrooms' },
        { name: 'Office space, Kazanchis', photo: '', unit_type: 'Office for rent', size: '120 m²', bedrooms: '', floor: 'Add the floor', price: 'Add the monthly rent', ready: 'Ready now', payment_plan: '', title_status: '', desc: '' },
      ],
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
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'portfolio', 'process', 'faq', 'payment_info', 'contact', 'social'],
    extra: (name) => ({
      ...quote('Ask for a price', 'Tell us what to print, the size, the quantity and when you need it. Attach your design in the chat.', 'Business cards, Flyers, Banners, T-shirts'),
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

/**
 * Types whose reference websites (note/2026-12-10-reference-sites-review,
 * comparison/01-business-commerce.md) sell or serve differently from the
 * rest of their subcategory: each gets its own hero, sections and questions.
 */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Fashion & Clothing Store': {
    premium: ['hero', 'offer', 'items', 'features', 'delivery', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({ ...SUB_PACKS['fashion-lifestyle'].extra(''), ...branches('Our shops') }),
  },
  'Jewelry Shop': {
    hero: { subtitle: 'Rings, necklaces and gifts. Ask us about sizing and engraving.', cta: 'See the collection' },
    itemsTitle: 'Our collection',
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'gift_cards', 'branches', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      ...quote('Repairs, resizing and engraving', 'Tell us the piece and what you need; we reply with the price.', 'Ring resizing, Repair, Engraving, Cleaning'),
      ...faq('Before you buy', [['How do I find my ring size?', 'Add how buyers can measure, or invite them to the shop.'], ['What is it made of?', 'Add the metal and purity of each piece in its description.'], ['Can you engrave it?', 'Add whether you engrave and its price.']]),
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      featTitle: 'Why buy here', features: [{ name: 'Add how you mark the metal', desc: 'For example the purity stamp on gold and silver' }, { name: 'Add your aftercare', desc: 'Cleaning, repairs and resizing' }],
      ...branches('Visit us'), payTitle: 'How to pay',
    }),
  },
  'Cosmetics Store': {
    hero: { subtitle: 'Make-up, skin care and fragrance from the brands we stock.', cta: 'Shop now' },
    itemsTitle: 'Best sellers',
    starter: ['hero', 'items', 'brands', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'brands', 'services', 'booking', 'gift_cards', 'branches', 'faq', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      brandsTitle: 'Brands we stock', brands: [{ name: 'Add a brand' }, { name: 'Add a brand' }],
      servTitle: 'Beauty services', services: [{ name: 'Make-up session', desc: 'Add what is included', price: 'Get Quote' }, { name: 'Skin consultation', desc: 'Add what you check', price: 'Get Quote' }],
      bookingTitle: 'Book a beauty service', bookingDesc: 'Tell us the service, such as a make-up session, and the day that suits you.', bookingBtn: 'Request a booking',
      featTitle: 'Why buy here', features: [{ name: 'Add testers', desc: 'Whether buyers can try a shade in the shop' }, { name: 'Add how you store products', desc: 'For example away from heat and sun' }],
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...faq('Before you buy', [['Which shade or skin type is right for me?', 'Add how buyers can ask, or invite them to try in the shop.'], ['Are your products genuine?', 'Add where you buy your stock.'], ['Can I return an opened product?', 'Add your return rules.']]),
      ...branches(),
    }),
  },
  'Baby & Maternity': {
    hero: { subtitle: 'For mums-to-be, babies and toddlers, from the first days on.', cta: 'Shop by age' },
    itemsTitle: 'Shop by age and stage',
    premium: ['hero', 'offer', 'items', 'features', 'delivery', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      featTitle: 'Why shop with us', features: [{ name: 'Add a reason', desc: 'For example how you choose safe products' }, { name: 'Add a reason', desc: 'For example gift wrapping' }],
      ...faq('Sizes and safety', [['Which size for my baby’s age?', 'Add your size chart by age.'], ['Do your car seats and cots meet a safety standard?', 'Add the safety standard each product meets in its description.'], ['Can I exchange a gift?', 'Add your exchange rules.']]),
      ...delivery('Delivery and pickup'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Thrift Store': {
    hero: { subtitle: 'Pre-loved clothes and finds. New pieces every week.', cta: 'See what’s new' },
    itemsTitle: 'Just in',
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'gift_cards', 'branches', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      featTitle: 'Why buy here', features: [{ name: 'Add how you check each item', desc: 'For example washing and small repairs' }, { name: 'Add when new pieces arrive', desc: 'So buyers know when to come back' }],
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...quote('Bring or sell us your clothes', 'Tell us what you have; we reply whether we take it and what we offer.', 'Donate, Sell to us'),
      ...faq('Pre-loved', [['What condition are the items in?', 'Add how you check and describe condition.'], ['Can I return an item?', 'Add your return rules.']]),
      ...branches('Our shops and drop-off points'), payTitle: 'How to pay',
    }),
  },
  'Luggage Store': {
    hero: { subtitle: 'Suitcases and bags for every trip. Choose your size and colour.', cta: 'Shop luggage' },
    itemsTitle: 'Luggage',
    premium: ['hero', 'offer', 'items', 'features', 'delivery', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      featTitle: 'Why buy here', features: [{ name: 'Add your warranty terms', desc: 'What is covered and for how long' }, { name: 'Add repairs', desc: 'Wheels, handles and zips' }],
      ...faq('Before you buy', [['Which size fits as cabin luggage?', 'Add the sizes and the airlines’ limits you know.'], ['Is there a warranty?', 'Add your warranty and repair terms.']]),
      ...delivery('Delivery and pickup'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Textile & Fabric': {
    hero: { subtitle: 'Fabric by the metre for dresses, suits and the home.', cta: 'See our fabrics' },
    itemsTitle: 'Fabrics',
    premium: ['hero', 'offer', 'items', 'features', 'delivery', 'gift_cards', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      featTitle: 'Why buy here', features: [{ name: 'Add swatches', desc: 'Whether buyers can get a small sample first' }, { name: 'Add cutting', desc: 'The smallest length you cut' }],
      ...faq('Buying fabric', [['How many metres do I need?', 'Add a guide, or invite buyers to message the pattern.'], ['Can I get a swatch first?', 'Add whether you send samples and their price.']]),
      ...delivery('Delivery and pickup'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Electronics & Appliances': {
    hero: { subtitle: 'Phones, TVs and home appliances, with delivery and installation.', cta: 'See best sellers' },
    starter: ['hero', 'items', 'services', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'brands', 'services', 'quote_request', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['home-tech-hobbies'].extra(''),
      servTitle: 'Services', services: [{ name: 'Delivery and installation', desc: 'Add what you install and the areas', price: 'Get Quote' }, { name: 'Repair', desc: 'Add what you repair', price: 'Get Quote' }],
      ...quote('Trade in your old device', 'Tell us the model and its condition; we reply with an offer.'),
      ...branches(),
    }),
  },
  'Furniture & Decor': {
    hero: { subtitle: 'Furniture and decor for every room, delivered and assembled.', cta: 'Shop by room' },
    itemsTitle: 'Shop by room',
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'gallery', 'quote_request', 'delivery', 'branches', 'faq', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'See the offer',
      galleryTitle: 'Our showroom', galleryImages: [],
      ...quote('Made to measure', 'Tell us the piece, the size and the material; we reply with the price and time.', 'Sofa, Bed, Kitchen, Wardrobe'),
      ...faq('Delivery and assembly', [['Do you assemble the furniture?', 'Add whether assembly is included and its price.'], ['Can I see it before buying?', 'Add your showroom address and hours.']]),
      ...delivery('Delivery'), ...branches('Our showrooms'),
    }),
  },
  'Bookshop & Stationery': {
    hero: { subtitle: 'Books, school guides and stationery. Ask us for any title.', cta: 'See our books' },
    itemsTitle: 'New and popular',
    starter: ['hero', 'items', 'quote_request', 'event_schedule', 'contact'],
    premium: ['hero', 'items', 'event_schedule', 'quote_request', 'gift_cards', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      ...quote('Order a book we don’t stock', 'Tell us the title and author; we reply with the price and when it arrives.'),
      featTitle: 'Why buy here', features: [{ name: 'Add special orders', desc: 'The titles you can order in' }, { name: 'Add school lists', desc: 'Whether you prepare a class book list' }],
      eventsTitle: 'Readings and events', events: [{ title: 'Add an event, such as a book signing', date: '', price: 'Free', seats: '' }],
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...faq('Ordering', [['Can you get a book for me?', 'Use the form above with the title and author.'], ['Do you sell to schools?', 'Add how schools can order in bulk.']]),
      ...branches(), payTitle: 'How to pay',
    }),
  },
  'Toys & Children': {
    hero: { subtitle: 'Toys and games for every age. Gift wrapping on request.', cta: 'Shop by age' },
    itemsTitle: 'Shop by age',
    starter: ['hero', 'items', 'faq', 'branches', 'contact'],
    premium: ['hero', 'offer', 'items', 'booking', 'gift_cards', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      featTitle: 'Why buy here', features: [{ name: 'Add how you choose toys', desc: 'For example age labels and materials' }, { name: 'Add gift wrapping', desc: 'Whether you wrap and its price' }],
      bookingTitle: 'Birthday parties and play sessions', bookingDesc: 'Tell us the date, the children’s ages and how many.', bookingBtn: 'Request a booking',
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...faq('Before you buy', [['Which age is this toy for?', 'Add the age on each toy’s description.'], ['Do you wrap gifts?', 'Add whether you wrap and its price.']]),
      ...branches(), payTitle: 'How to pay',
    }),
  },
  'Sports Equipment': {
    hero: { subtitle: 'Gear for football, running, the gym and more.', cta: 'Shop by sport' },
    itemsTitle: 'Shop by sport',
    starter: ['hero', 'items', 'brands', 'services', 'contact'],
    premium: ['hero', 'offer', 'items', 'brands', 'services', 'booking', 'branches', 'payment_info', 'contact'],
    extra: () => ({
      ...SUB_PACKS['home-tech-hobbies'].extra(''),
      servTitle: 'Repairs and fitting', services: [{ name: 'Bike service', desc: 'Add what is checked', price: 'Get Quote' }, { name: 'Racket stringing', desc: 'Add the strings you use', price: 'Get Quote' }],
      bookingTitle: 'Book a repair', bookingDesc: 'Tell us what needs fixing and the day that suits you.', bookingBtn: 'Request a booking',
      ...branches(),
    }),
  },
  'Music Instruments': {
    hero: { subtitle: 'Instruments, sound gear, lessons and repairs.', cta: 'See instruments' },
    itemsTitle: 'Instruments',
    starter: ['hero', 'items', 'brands', 'services', 'contact'],
    premium: ['hero', 'items', 'brands', 'services', 'booking', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['home-tech-hobbies'].extra(''),
      servTitle: 'Lessons and repairs', services: [{ name: 'Guitar or krar lesson', desc: 'Add the length and level', price: 'Get Quote' }, { name: 'Repair and set-up', desc: 'Add the instruments you repair', price: 'Get Quote' }],
      bookingTitle: 'Book a lesson or a repair', bookingDesc: 'Tell us the instrument and the day that suits you.', bookingBtn: 'Request a booking',
      ...branches(),
    }),
  },
  'Pet Shop': {
    hero: { subtitle: 'Food, care and accessories for dogs, cats, birds and fish.', cta: 'Shop by pet' },
    itemsTitle: 'Shop by pet',
    starter: ['hero', 'items', 'services', 'delivery', 'contact'],
    premium: ['hero', 'offer', 'items', 'services', 'booking', 'delivery', 'gift_cards', 'branches', 'payment_info', 'contact'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      servTitle: 'Pet care', services: [{ name: 'Dog grooming', desc: 'Add the size and what is included', price: 'Get Quote' }, { name: 'Nail clipping', desc: 'Add the animals you serve', price: 'Get Quote' }],
      featTitle: 'Why buy here', features: [{ name: 'Add help choosing food', desc: 'Whether staff advise on food for each pet' }, { name: 'Add the animals you groom', desc: 'Dogs, cats and their sizes' }],
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      bookingTitle: 'Book grooming', bookingDesc: 'Tell us the pet, its size and the day that suits you.', bookingBtn: 'Request a booking',
      ...delivery('Delivery'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Gift Shop': {
    hero: { subtitle: 'Gifts for every person and occasion. Ask for a personal message.', cta: 'Find a gift' },
    itemsTitle: 'Gifts by occasion',
    starter: ['hero', 'items', 'delivery', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'gift_cards', 'delivery', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      featTitle: 'Why buy here', features: [{ name: 'Add personalised gifts', desc: 'The names, photos or messages you add' }, { name: 'Add gift wrapping', desc: 'Whether you wrap and its price' }],
      ...faq('Gifts', [['Can you add a name or message?', 'Add which gifts you personalise; write the message in the note when ordering.'], ['Can you deliver on a set day?', 'Add your delivery days; choose the day in the note when ordering.'], ['Do you wrap gifts?', 'Add whether you wrap and its price.']]),
      ...delivery('Delivery'), payTitle: 'How to pay',
    }),
  },
  'Camera Rental': {
    hero: { subtitle: 'Cameras, lenses and lights to hire by the day.', cta: 'See what you can hire' },
    itemsTitle: 'Kits to hire by the day',
    starter: ['hero', 'services', 'faq', 'payment_info', 'contact'],
    premium: ['hero', 'rentals', 'items', 'process', 'faq', 'payment_info', 'contact', 'social'],
    // Hiring replaces the weekly offer and the shop's "why buy here" block.
    drop: ['offer', 'features'],
    extra: () => ({
      rentalsTitle: 'Gear to hire', rentalsDesc: 'Add your cameras, lenses and lights on the Rooms page (Vehicles and machines) with a price per day.', rentalPolicy: 'Add your pick-up time, the deposit and what to bring (for example your ID).',
      servTitle: 'Hire by the day', services: [{ name: 'Camera body', desc: 'Add the model; price per day', price: 'Get Quote' }, { name: 'Lens', desc: 'Add the lenses; price per day', price: 'Get Quote' }, { name: 'Video light kit', desc: 'Add what is in the kit', price: 'Get Quote' }],
      processTitle: 'How hiring works', processSteps: [{ title: 'Choose your dates', desc: 'Pick-up and return days.' }, { title: 'Collect', desc: 'Add the deposit and what to bring.' }, { title: 'Return', desc: 'On the last day, in the same case.' }],
      ...faq('Hiring', [['Is there a deposit?', 'Add your deposit and how it is returned.'], ['Do I need to bring ID?', 'Add which ID you ask for when gear is collected.'], ['What if something breaks?', 'Add your rules for damage.']]),
      payTitle: 'How to pay',
    }),
  },
  'Religious Products': {
    hero: { subtitle: 'Icons, crosses, prayer books and church supplies.', cta: 'See our products' },
    itemsTitle: 'Shop by occasion: baptism, wedding and every day',
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'gift_cards', 'delivery', 'branches', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      featTitle: 'Why buy here', features: [{ name: 'Add who makes your icons and crosses', desc: 'For example the workshop or the painter' }, { name: 'Add orders for churches', desc: 'Bulk orders and items made to order' }],
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...quote('Orders for churches and gifts', 'Tell us what you need and how many; we reply with the price.', 'Church supplies, Baptism gifts, Wedding gifts'),
      ...faq('Ordering', [['Do you make items to order?', 'Add what you make to order and how long it takes.'], ['Can churches order in bulk?', 'Use the form above.']]),
      ...delivery('Delivery'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Supermarket & Grocery': {
    premium: ['hero', 'offer', 'items', 'delivery', 'branches', 'payment_info', 'hours', 'faq', 'contact'],
    extra: () => ({ ...SUB_PACKS['daily-essentials'].extra(''), deliveryNote: 'Add your delivery days and times and any minimum order.', ...branches() }),
  },
  'Cleaning Supplies': {
    hero: { subtitle: 'Cleaning products for homes and offices. Order again every week or month.', cta: 'Start shopping' },
    premium: ['hero', 'offer', 'items', 'quote_request', 'delivery', 'payment_info', 'faq', 'contact', 'social'],
    extra: () => ({
      ...SUB_PACKS['daily-essentials'].extra(''),
      ...quote('Supplies for your office or building', 'Tell us what you use each month; we reply with a price.'),
      ...faq('Ordering', [['Can I order the same every week?', 'Add which products can be ordered again and how.'], ['Which areas do you deliver to?', 'Add your delivery areas above.']]),
    }),
  },
  'Auto Parts & Garage': {
    hero: { subtitle: 'Parts and servicing for your car. Tell us the make, model and year.', cta: 'Find your part' },
    starter: ['hero', 'items', 'services', 'quote_request', 'contact'],
    premium: ['hero', 'items', 'services', 'booking', 'quote_request', 'brands', 'gift_cards', 'branches', 'payment_info', 'contact'],
    extra: () => ({
      ...SUB_PACKS['auto-hardware'].extra(''),
      services: [{ name: 'Car service', desc: 'Add what is checked and changed', price: 'Get Quote' }, { name: 'Brake check', desc: 'Add what is included', price: 'Get Quote' }, { name: 'Fitting parts you buy here', desc: 'Add the parts you fit', price: 'Get Quote' }],
      bookingTitle: 'Book a service', bookingDesc: 'Tell us the make, model, year and the day that suits you.', bookingBtn: 'Request a booking',
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      ...quote('Find a part for my car', 'Tell us the make, model, year and the part (a photo of the old part helps in the chat).'),
      ...branches(),
    }),
  },
  'Hardware Store': {
    hero: { subtitle: 'Tools, building materials and paint. Send us your list.', cta: 'Send your list' },
    starter: ['hero', 'items', 'quote_request', 'delivery', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'rentals', 'delivery', 'brands', 'branches', 'payment_info', 'contact'],
    extra: () => ({
      ...SUB_PACKS['auto-hardware'].extra(''),
      bookingDesc: 'Tell us your project, such as cutting timber or mixing paint, and the day that suits you.',
      ...quote('Send your materials list', 'Tell us the items and quantities; we reply with the price and delivery.'),
      rentalsTitle: 'Tools to hire', rentalsDesc: 'Add the tools you hire on the Rooms page (Vehicles and machines) with a price per day.', rentalPolicy: 'Add the deposit and what to bring.',
      ...delivery('Delivery to your site'), ...branches(),
    }),
  },
  'Car Care Products': {
    hero: { subtitle: 'Shampoos, polishes and kits to keep your car clean.', cta: 'Shop kits' },
    itemsTitle: 'Kits and best sellers',
    starter: ['hero', 'items', 'faq', 'delivery', 'contact'],
    premium: ['hero', 'offer', 'items', 'video', 'delivery', 'branches', 'payment_info', 'faq', 'contact'],
    // A products shop: no fitting service or car booking from the subcategory.
    drop: ['services', 'booking'],
    extra: () => ({
      offerTitle: 'Add this week’s offer', offerBtn: 'Shop now',
      vidTitle: 'How to use our products', vidUrl: '', vidDesc: 'Add a short video showing a wash or a polish.',
      ...faq('Using our products', [['Which product for my paint?', 'Add a short guide.'], ['Do you sell to car washes?', 'Add your prices for larger orders.']]),
      ...delivery('Delivery'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Chemical Supplies': {
    hero: { subtitle: 'Industrial, laboratory and water-treatment chemicals. Ask for a price.', cta: 'Ask for a price' },
    itemsTitle: 'Our range',
    starter: ['hero', 'items', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'certifications', 'delivery', 'faq', 'branches', 'payment_info', 'contact'],
    // No fitting service or car booking from the subcategory.
    drop: ['booking'],
    extra: () => ({
      servTitle: 'Services', services: [{ name: 'Safety data sheets', desc: 'Sent on request for each product', price: '' }, { name: 'Delivery to your site', desc: 'Add the areas and the vehicles you use', price: 'Get Quote' }],
      ...quote('Ask for a price', 'Tell us the product, grade, quantity and where to deliver.'),
      certsTitle: 'Licences', certs: [{ name: 'Add your import or trade licence', issuer: 'Add who issued it', year: '' }],
      ...faq('Ordering', [['Do you send safety data sheets?', 'Add how buyers get the safety data sheet for each product.'], ['Is there a minimum order?', 'Add your minimum order.']]),
      ...delivery('Delivery'), ...branches(), payTitle: 'How to pay',
    }),
  },
  'Wholesale Supplier': {
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'about', 'process', 'faq', 'branches', 'payment_info', 'contact'],
    extra: (name) => ({ ...SUB_PACKS['trade-b2b-property'].extra(name), ...quote('Ask for our price list', 'Tell us what you buy and how much; we send our prices.'), ...branches('Our warehouses') }),
  },
  'Import/Export': {
    hero: { subtitle: 'We source, move and clear goods for businesses. Ask for a quote.', cta: 'Get a quote' },
    itemsTitle: 'What we handle',
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'process', 'certifications', 'faq', 'payment_info', 'contact', 'social'],
    extra: (name) => ({
      ...SUB_PACKS['trade-b2b-property'].extra(name),
      aboutDesc: 'Add the goods you import or export, the countries and ports you work with and the licences you hold.',
      featTitle: 'Who we work with', features: [{ name: 'Add a kind of client', desc: 'For example importers, exporters or factories' }, { name: 'Add a kind of client', desc: 'And how you help them' }],
      ...faq('Freight and customs', [['Which Incoterms do you quote?', 'Add the terms you work with, for example FOB, CIF or DAP.'], ['Do you handle customs clearance?', 'Add which documents you prepare and where you clear goods.']]),
      ...quote('Get a quote', 'Tell us the goods, the quantity, the origin, the destination and the Incoterm (for example FOB or CIF).', 'Sourcing, Freight, Customs paperwork'),
      processSteps: [{ title: 'Tell us the goods', desc: 'What, how much, from where and to where.' }, { title: 'Get a quote', desc: 'We reply with the price and the steps.' }, { title: 'We move and clear the goods', desc: 'Add how you keep buyers informed.' }],
      certsTitle: 'Licences', certs: [{ name: 'Add your import/export licence', issuer: 'Add who issued it', year: '' }],
    }),
  },
  'Office Supplies': {
    starter: ['hero', 'items', 'quote_request', 'delivery', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'delivery', 'about', 'faq', 'payment_info', 'contact', 'social'],
    extra: (name) => ({
      ...SUB_PACKS['trade-b2b-property'].extra(name),
      ...quote('Send your office list', 'Tell us the items and quantities you need each month; we reply with a price.'),
      ...delivery('Delivery to your office'),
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
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, ...TYPE_PACKS[typeKey] };
  // A reference pack adds what the reference websites do; it keeps the sections the type had
  // unless it drops them by name, and the subcategory's sample text fills any section it restores.
  pack.premium = TYPE_PACKS[typeKey]?.premium ?? mergePremium(own.premium, ref);
  const extra = ref?.extra ? { ...own.extra(typeKey), ...ref.extra(typeKey) } : own.extra(typeKey);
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
