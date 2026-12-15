/**
 * agricultureStarterContent.ts
 *
 * Studio starter content for the 30 Agriculture & Farming types: what real
 * farm, exporter, livestock, vet, input-shop, machinery and advisory sites
 * show (audit note/2026-12-10-agriculture-farming-audit, F-001, F-007,
 * F-012, F-014; owner decisions 10 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no counts ("500+"), years, yields,
 *   "organic" or "no chemicals", "lays every day" or "cures all diseases".
 *   test/businessTemplateClaims.test.ts and the content rules check every type.
 * - Products are sold by a unit (kg, quintal, tray, litre, head, bag…) with a
 *   minimum where farms set one; prices are samples in birr for the owner to
 *   change. Eggs, milk and vegetables can be ordered every day or week.
 * - Exporters list lots (origin, process, grade) with "Request a sample" and
 *   "Ask for an offer", and an export quote; livestock farms list animals with
 *   a question or a viewing; pesticides and vet medicines show their
 *   registration number and are sold after "Ask before buying".
 * - Vets get a "Call now" button on the hero; machinery and irrigation start
 *   with a quote that asks the hectares; licences and certificates have a
 *   number and "valid until" to fill in.
 * - Starter samples use at most 5 free sections; Premium never uses Pro.
 * - Behind the flag agriculture_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import type { FarmItem } from '@/lib/agriculture';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = FarmItem & { name: string; desc: string; price: string; service?: boolean };
/** A product sold by a unit. */
const P = (name: string, desc: string, price: string, unit: string, more: Partial<Line> = {}): Line => ({ name, desc, price, unit, availability: 'now', ...more });
/** A service (per visit, per hectare, per test…). */
const S = (name: string, desc: string, price: string): Line => ({ name, desc, price, service: true });
/** An export lot: a sample or an offer instead of Buy. */
const LOT = (name: string, desc: string, facts: Partial<Line>): Line => ({ name, desc, price: 'Ask for an offer', exportLot: true, origin: 'Add the region and woreda', process: '', grade: 'Add the grade', harvest: 'Add the harvest year', bags: 'Add how many', ...facts });
const Q = 'Get Quote';
const REG = 'Add the registration number';
const WEEKLY = { repeatable: true };

/** What each type lists in its starter. */
const LINES: Record<string, Line[]> = {
  // Crops & Plantations
  'Farm Producer': [P('Tomatoes', 'Picked the day before; add the variety', '45 ETB', 'kg', { minOrder: '5', ...WEEKLY }), P('Onions', 'Add the variety and size', '60 ETB', 'kg', { minOrder: '10' }), P('Mixed vegetable box', 'What is in season this week', '650 ETB', 'box', WEEKLY)],
  'Coffee Farm': [LOT('Washed coffee lot', 'Add the varieties and the washing station', { process: 'Washed', altitude: 'Add the altitude in metres' }), LOT('Natural (sun-dried) coffee lot', 'Add how and where it was dried', { process: 'Natural', altitude: 'Add the altitude in metres' }), P('Roasted coffee for local buyers', 'Add the roast and the bag size', '950 ETB', 'kg', { minOrder: '1' })],
  'Flower Export': [LOT('Roses (50 cm stems)', 'Add the varieties and colours', { process: 'Cut flowers', grade: 'Add the stem length', bags: 'Add how many boxes a week' }), LOT('Summer flowers mix', 'Add what you grow', { process: 'Cut flowers', bags: 'Add how many boxes a week' }), P('Bouquets for local buyers', 'Add the sizes', '450 ETB', 'bunch')],
  'Spice Farm': [LOT('Dried ginger', 'Add the cut and the moisture', { process: 'Sun-dried' }), LOT('Turmeric', 'Whole or sliced; add the drying method', { process: 'Sun-dried' }), P('Korarima (Ethiopian cardamom)', 'Add the grade', '1,100 ETB', 'kg', { minOrder: '1' })],
  'Fruit Orchard': [P('Mangoes', 'Add the variety; season: add the months', '80 ETB', 'kg', { minOrder: '10' }), P('Avocados', 'Add the variety and size', '70 ETB', 'kg', { minOrder: '10' }), P('Seedlings', 'Grafted; add the varieties', '120 ETB', 'piece')],
  'Vegetable Farm': [P('Cabbage', 'Add the size', '35 ETB', 'piece', { minOrder: '10', ...WEEKLY }), P('Potatoes', 'Add the variety', '40 ETB', 'kg', { minOrder: '25', ...WEEKLY }), P('Green peppers', 'Add the variety', '90 ETB', 'kg', { minOrder: '5', ...WEEKLY })],
  'Teff Farming': [P('White teff (magna)', 'Cleaned; add where it was grown', '12,500 ETB', 'quintal', { minOrder: '1' }), P('Mixed teff (sergegna)', 'Cleaned', '10,800 ETB', 'quintal', { minOrder: '1' }), P('Teff by the kg', 'For households', '130 ETB', 'kg', { minOrder: '5' })],
  'Oilseed Farming': [LOT('Sesame', 'Add the type (Humera, Wollega) and the purity', { process: 'Cleaned', grade: 'Add the grade' }), LOT('Niger seed (noug)', 'Add the purity', { process: 'Cleaned' }), P('Sesame for local buyers', 'Cleaned', '14,000 ETB', 'quintal', { minOrder: '1' })],
  'Cereal Farming': [P('Wheat', 'Add the variety and where it was grown', '6,800 ETB', 'quintal', { minOrder: '1' }), P('Maize', 'Add the colour and moisture', '4,200 ETB', 'quintal', { minOrder: '1' }), P('Barley', 'Malt or food; add which', '5,600 ETB', 'quintal', { minOrder: '1' })],
  'Horticulture': [P('Seedlings tray', 'Vegetable seedlings; add the types', '350 ETB', 'tray'), P('Potted plants', 'Add the plants you grow', '250 ETB', 'piece'), S('Garden setup', 'Planting and advice at your place', Q)],
  // Livestock & Animal Health
  'Poultry Farm': [P('Eggs', 'Add the size; tray of 30', '360 ETB', 'tray', { minOrder: '1', ...WEEKLY }), P('Day-old chicks', 'Add the breed and the vaccination given', '95 ETB', 'piece', { minOrder: '50', availability: 'now' }), P('Broilers', 'Live or dressed; add the weight', '480 ETB', 'piece', { minOrder: '5' })],
  'Fish Farm': [P('Tilapia, whole', 'Fresh; add the size', '320 ETB', 'kg', { minOrder: '2', ...WEEKLY }), P('Tilapia fillet', 'Add how it is packed', '650 ETB', 'kg', { minOrder: '1' }), P('Fingerlings', 'For ponds; add the size', '6 ETB', 'piece', { minOrder: '500' })],
  'Goat & Sheep': [P('Sheep for holidays', 'See the animals listed above, or ask us', '15,000 ETB', 'head'), P('Goats', 'Add the breed and age', '9,000 ETB', 'head'), S('Delivery to your home', 'Add the areas', Q)],
  'Cattle Ranch': [P('Fattened cattle', 'Sold live by weight', '520 ETB', 'kg', { minOrder: '250' }), P('Heifers', 'Add the breed and age', '85,000 ETB', 'head'), S('Fattening on contract', 'We feed your animals; add the price per month', Q)],
  'Beekeeping': [P('White honey', 'Add the flowers and the region', '1,100 ETB', 'kg', { minOrder: '1' }), P('Beeswax', 'Add the grade', '600 ETB', 'kg', { minOrder: '5' }), P('Modern beehive', 'Add the type and what comes with it', '4,500 ETB', 'piece')],
  'Dairy Processing': [P('Fresh milk', 'Pasteurised; add the pack size', '75 ETB', 'litre', { minOrder: '1', ...WEEKLY }), P('Yoghurt (ergo)', 'Add the pack size', '90 ETB', 'litre', WEEKLY), P('Butter (kibe)', 'Add the type', '950 ETB', 'kg', { minOrder: '1' })],
  'Veterinary Services': [S('Emergency farm visit', 'When an animal is down or bleeding; call us', 'From 1,500 ETB per visit'), S('Farm visit and check-up', 'Tell us the animals and the problem', 'From 800 ETB per visit'), S('Vaccination day', 'For a herd or a flock; priced per animal', 'From 50 ETB per animal')],
  'Vet Pharmacy': [P('Dewormer', 'Ask us first: we check the animal and the dose', '350 ETB', 'piece', { askFirst: true, registrationNo: REG }), P('Vitamins for poultry', 'Add the brand and the pack size', '250 ETB', 'piece', { registrationNo: REG }), P('Wound spray', 'Add the brand', '420 ETB', 'piece', { askFirst: true, registrationNo: REG })],
  // Inputs & Equipment
  'Agri Supplies': [P('Fertiliser (NPS)', 'Add the brand', '4,200 ETB', 'bag', { minOrder: '1' }), P('Hand sprayer, 16 L', 'Add the brand', '2,800 ETB', 'piece'), P('Shade net', 'Add the width and shade %; cut to the length you need', '95 ETB', 'metre', { minOrder: '5' })],
  'Farm Machinery': [S('Ploughing', 'With our tractor and driver; tell us the hectares and the area', 'From 4,500 ETB per hectare'), S('Combine harvesting', 'Wheat, barley and teff; tell us the hectares', 'From 6,000 ETB per hectare'), S('Tractor hire by the day', 'With a driver; fuel rules in the FAQ', '14,000 ETB per day')],
  'Irrigation': [S('Drip irrigation setup', 'Tell us the hectares, the crop and the water source', Q), S('Water pump installation', 'Diesel, electric or solar; add the sizes', Q), P('Drip line (16 mm)', 'A 500 m roll; add the dripper spacing', '1,900 ETB per roll', 'piece')],
  'Seed Multiplication': [P('Wheat seed', 'Certified seed; add the variety and the class', '9,500 ETB', 'quintal', { minOrder: '0.5', registrationNo: REG }), P('Maize seed', 'Add the variety', '650 ETB', 'kg', { minOrder: '12.5', registrationNo: REG }), P('Teff seed', 'Add the variety', '180 ETB', 'kg', { minOrder: '5', registrationNo: REG })],
  'Agrochemical': [P('Herbicide, 1 L', 'Ask us first: tell us the crop and the weeds', '900 ETB', 'litre', { askFirst: true, registrationNo: REG }), P('Insecticide, 1 L', 'Ask us first: tell us the crop and the pest', '1,200 ETB', 'litre', { askFirst: true, registrationNo: REG }), P('Fungicide, 1 kg', 'Ask us first: tell us the crop and the disease', '1,050 ETB', 'kg', { askFirst: true, registrationNo: REG })],
  'Feed Mill': [P('Layer feed', 'Add the brand and the protein', '3,600 ETB', 'bag', { minOrder: '1', ...WEEKLY }), P('Broiler feed', 'Starter or finisher; add which', '3,900 ETB', 'bag', { minOrder: '1', ...WEEKLY }), P('Dairy concentrate', 'Add what is in it', '2,900 ETB', 'bag', { minOrder: '1' })],
  // Processing & Services
  'Agro-Processing': [P('Packed teff flour', 'Add the pack sizes', '145 ETB', 'kg', { minOrder: '5' }), P('Edible oil', 'Add the seed and the pack size', '320 ETB', 'litre'), S('Milling for you', 'Bring your grain; priced per quintal', 'From 350 ETB per quintal')],
  'Organic Certification': [S('Farm inspection', 'For organic certification; tell us the crop and the hectares', Q), S('Group certification for cooperatives', 'Add how it works', Q), S('Help with the paperwork', 'What records you need to keep', Q)],
  'Soil Testing': [S('Soil test with advice', 'Tell us the crop; we tell you what the soil needs', 'From 1,200 ETB per sample'), S('Water test for irrigation', 'Add what you test', 'From 900 ETB per sample'), S('Sampling at your farm', 'We come and take the samples', Q)],
  'Farm Software': [S('Farm records app', 'Add what it tracks', Q), S('Setup and training', 'For farms and cooperatives', Q), S('Free demo', 'Book a time', 'Free')],
  'Cooperative': [LOT('Washed coffee from our members', 'Add the washing stations', { process: 'Washed', altitude: 'Add the altitude in metres' }), P('Honey from our members', 'Add the region', '1,050 ETB', 'kg', { minOrder: '5' }), P('Grain for buyers', 'Add the crops', '6,500 ETB', 'quintal', { minOrder: '10' })],
  'Extension Services': [S('Farm visit and advice', 'Tell us the crop and the problem', 'From 800 ETB per visit'), S('Training for farmer groups', 'Add the topics you teach', Q), S('Business plan for your farm', 'For loans and grants', Q)],
};

interface Pack {
  hero: { subtitle: string; cta: string; call?: boolean };
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: (type: string) => Record<string, unknown>;
}

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
/** A licence or certificate with a number and a "valid until" to fill in (F-009, F-013). */
const licence = (...what: string[]) => ({
  certsTitle: 'Licences & certificates',
  certs: what.map((name) => ({ name, issuer: 'Add who issued it', number: 'Add the licence or certificate number', validUntil: 'Add the date it is valid until (year-month-day)', year: '' })),
});
const booking = (title: string, desc: string) => ({ bookingTitle: title, bookingDesc: desc, bookingBtn: title });
const quote = (title: string, desc: string, services: string) => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const delivery = { deliveryTitle: 'Pick-up and delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the delivery days' }], deliveryNote: 'Add where buyers pick up and your delivery days.' };
const map = { mapTitle: 'Find us', address: 'Add your farm, shop or office address' };
const names = (type: string) => LINES[type].map((l) => l.name).join(', ');
/** "Can I order every week?" only where an item can be repeated; else a question about regular buyers. */
const repeatFaq = (type: string): [string, string] => (LINES[type].some((l) => l.repeatable)
  ? ['Can I order every week?', 'Yes, for products marked so: choose every day or every week when you order.']
  : ['Do you supply regular buyers?', 'Add whether shops, hotels or traders can order from you regularly, and how to arrange it.']);

/** Livestock products whose care question is not about vaccinating animals. */
const CARE_FAQ: Record<string, [string, string]> = {
  'Beekeeping': ['Where do your bees forage?', 'Add the region, the flowers in season and the hives you use.'],
  'Dairy Processing': ['Where does your milk come from?', 'Add the farms you buy from, how the milk is tested and how it is pasteurised.'],
};

const SUB_PACKS: Record<string, Pack> = {
  'crops-plantations': {
    hero: { subtitle: 'Fresh from our farm. Order by the kg or the quintal, for pick-up or delivery.', cta: 'See what we sell' },
    listTitle: 'Services',
    starter: ['hero', 'items', 'about', 'certifications', 'contact'],
    premium: ['hero', 'items', 'about', 'certifications', 'gallery', 'delivery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      itemsTitle: 'What we sell',
      ...licence('Add your trade licence or producer registration'),
      ...gallery('Our farm'), ...delivery,
      ...faq('Questions', [
        repeatFaq(type),
        ['Is there a minimum order?', 'The minimum is shown under each product.'],
        ['How do you grow your crops?', 'Add how you farm: the seed, the fertiliser and what you spray, and any certificate you hold.'],
      ]),
      ...map,
    }),
  },
  'livestock-animal-health': {
    hero: { subtitle: 'Order eggs, milk, honey or fish by the unit, for pick-up or delivery.', cta: 'See what we sell' },
    listTitle: 'Services',
    starter: ['hero', 'items', 'about', 'certifications', 'contact'],
    premium: ['hero', 'items', 'about', 'certifications', 'gallery', 'delivery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      itemsTitle: 'What we sell',
      ...licence('Add your trade licence', 'Add your health or veterinary certificate'),
      ...gallery('Our farm'), ...delivery,
      ...faq('Questions', [
        repeatFaq(type),
        CARE_FAQ[type] ?? ['How are the animals kept and vaccinated?', 'Add how you keep and vaccinate your animals, and who your vet is.'],
      ]),
      ...map,
    }),
  },
  'inputs-equipment': {
    hero: { subtitle: 'Seed, fertiliser, feed and tools. Order by the bag, kg or litre.', cta: 'See prices' },
    listTitle: 'Services',
    starter: ['hero', 'items', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'items', 'certifications', 'delivery', 'faq', 'map', 'contact'],
    extra: () => ({
      itemsTitle: 'What we sell',
      ...licence('Add your input supplier licence'),
      ...delivery,
      ...faq('Questions', [
        ['Are your products registered?', 'Add the registration number of each pesticide, seed or vet medicine; it shows on the product.'],
        ['Can you advise me before I buy?', 'Add how you help buyers choose. Always follow the label.'],
      ]),
      ...map,
    }),
  },
  'processing-services': {
    hero: { subtitle: 'Tell us about your farm or your crop. We reply with a price or a time.', cta: 'See our services' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'about', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'about', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...booking('Book a visit', 'Choose a time. Tell us the crop, the field size and where on the next step.'),
      ...licence('Add your business licence'),
      ...faq('Questions', [['Which areas do you cover?', 'Add the zones and woredas you reach.'], ['How do I pay?', 'Add how customers pay.']]),
      ...quote('Get a price', 'Tell us what you need and where.', names(type)),
      ...map,
    }),
  },
};

/** An exporter: lots with a sample or an offer, an export quote and the export licence (F-006). */
interface ExportFacts { gallery: string; minimum: string; origin: [string, string] }
const COFFEE_EXPORT: ExportFacts = {
  gallery: 'Our farm and washing station',
  minimum: 'Add your minimum, for example one container or a number of bags.',
  origin: ['Can you show where each lot was grown?', 'Buyers in the EU ask for the farm locations (EUDR). Add how you share them.'],
};
const EXPORTER = (licenceName: string, extraCert: string, facts: ExportFacts = COFFEE_EXPORT): Partial<Pack> => ({
  hero: { subtitle: 'Lots for export with their origin, process and grade. Ask for a sample or an offer.', cta: 'See our lots' },
  starter: ['hero', 'items', 'quote_request', 'certifications', 'contact'],
  premium: ['hero', 'items', 'quote_request', 'certifications', 'gallery', 'faq', 'map', 'contact'],
  extra: (type) => ({
    itemsTitle: 'Lots available',
    ...quote('Ask for an offer', 'Tell us the quantity, the country and port it goes to, and the terms (FOB, CIF…).', names(type)),
    ...licence(licenceName, extraCert),
    ...gallery(facts.gallery),
    ...faq('Questions buyers ask', [
      ['Can I get a sample first?', 'Yes: tap "Request a sample" on a lot. Add how samples are sent and who pays the courier.'],
      ['What is your minimum order?', facts.minimum],
      facts.origin,
    ]),
    ...map,
  }),
});

/** Livestock sold as animals: question or viewing, never a shop order (F-008). */
const HERD: Partial<Pack> = {
  hero: { subtitle: 'Healthy animals with their age, weight and vaccinations. Ask about one or book a viewing.', cta: 'See the animals' },
  starter: ['hero', 'animals', 'items', 'certifications', 'contact'],
  premium: ['hero', 'animals', 'items', 'gallery', 'certifications', 'faq', 'map', 'contact'],
  extra: (type) => ({
    animalsTitle: 'Animals for sale', animalsDesc: 'Ask about an animal or book a viewing. Nothing is paid on the website.',
    animals: [{ name: type === 'Goat & Sheep' ? 'Add an animal, for example Menz ram' : 'Add an animal, for example Borana bull', photo: '', breed: 'Add the breed', age: 'Add the age', sex: 'Add male or female', weight: 'Add the weight (about)', vaccinated: 'Add the vaccinations and when', price: 'Add the price, or Call for price', desc: '' }],
    itemsTitle: 'Also from our farm',
    ...licence('Add your trade licence', 'Add your veterinary health certificate'),
    ...gallery('Our farm'),
    ...faq('Questions', [
      ['Can I see the animal before I pay?', 'Yes: book a viewing. Add your viewing days.'],
      ['Do you deliver animals?', 'Add the areas and the price.'],
    ]),
    ...map,
  }),
};

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Coffee Farm': EXPORTER('Add your coffee export licence (ECTA)', 'Add other certificates you hold, with their number and valid until date'),
  'Flower Export': EXPORTER('Add your export licence', 'Add your flower farm certificates, with their number and valid until date', {
    gallery: 'Our greenhouses and pack house',
    minimum: 'Add your minimum, for example a number of boxes a week.',
    origin: ['How are the flowers kept cold?', 'Add how the flowers are cooled, packed and flown out, and on which days.'],
  }),
  'Spice Farm': EXPORTER('Add your export licence', 'Add other certificates you hold, with their number and valid until date', {
    gallery: 'Our farm and drying area',
    minimum: 'Add your minimum, for example a number of bags or tonnes.',
    origin: ['How are the spices dried and stored?', 'Add how you dry, clean and store each lot, and how moisture is checked.'],
  }),
  'Oilseed Farming': EXPORTER('Add your export licence', 'Add other certificates you hold, with their number and valid until date', {
    gallery: 'Our farm and cleaning store',
    minimum: 'Add your minimum, for example one container or a number of tonnes.',
    origin: ['How is the seed cleaned?', 'Add how each lot is cleaned and how the purity is checked.'],
  }),
  'Cooperative': {
    ...EXPORTER('Add your cooperative registration', 'Add your export licence, if you export'),
    hero: { subtitle: 'Produce from our members. Ask for a sample, an offer or a bulk price.', cta: 'See what we sell' },
  },
  'Horticulture': {
    hero: { subtitle: 'Seedlings and potted plants from our nursery, by the tray or the piece.', cta: 'See what we sell' },
  },
  'Poultry Farm': {
    hero: { subtitle: 'Eggs by the tray, day-old chicks and broilers, for pick-up or delivery.', cta: 'See what we sell' },
  },
  'Fish Farm': {
    hero: { subtitle: 'Tilapia by the kg, and fingerlings for your pond, for pick-up or delivery.', cta: 'See what we sell' },
  },
  'Beekeeping': {
    hero: { subtitle: 'Honey and beeswax by the kg, and beehives, for pick-up or delivery.', cta: 'See what we sell' },
  },
  'Dairy Processing': {
    hero: { subtitle: 'Milk and ergo by the litre, and butter by the kg, for pick-up or delivery.', cta: 'See what we sell' },
  },
  'Seed Multiplication': {
    hero: { subtitle: 'Certified seed by the quintal or the kg, with the variety and class. Order before planting.', cta: 'See prices' },
  },
  'Feed Mill': {
    hero: { subtitle: 'Poultry and dairy feed by the bag. Order once or every week.', cta: 'See prices' },
    extra: (type) => ({
      ...SUB_PACKS['inputs-equipment'].extra(type),
      ...faq('Questions', [
        ['What is in your feed?', 'Add the ingredients and the protein, as printed on each bag.'],
        repeatFaq(type),
      ]),
    }),
  },
  'Goat & Sheep': HERD,
  'Cattle Ranch': HERD,
  'Veterinary Services': {
    hero: { subtitle: 'Farm visits for cattle, sheep, goats and poultry. Call us in an emergency.', cta: 'See our services', call: true },
    listTitle: 'Services and prices',
    starter: ['hero', 'services', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'booking', 'services', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({
      ...booking('Book a farm visit', 'Choose a time. Tell us the animals, how many, what is wrong and where on the next step.'),
      ...licence('Add your veterinary practice licence'),
      ...faq('Questions', [
        ['Do you come to the farm?', 'Add the areas you reach and your call-out fee.'],
        ['What do I do in an emergency?', 'Call us. Add what the farmer should do until you arrive.'],
      ]),
      ...map,
    }),
  },
  'Vet Pharmacy': {
    hero: { subtitle: 'Registered vet medicines and supplies. Ask us before you buy: we check the animal and the dose.', cta: 'See what we sell' },
    starter: ['hero', 'items', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'items', 'certifications', 'delivery', 'faq', 'map', 'contact'],
    extra: () => ({
      itemsTitle: 'Medicines and supplies',
      ...licence('Add your vet pharmacy licence'),
      ...delivery,
      ...faq('Questions', [
        ['Why do I have to ask first?', 'Some medicines need the right animal, dose and withdrawal time. We check before selling.'],
        ['Are your medicines registered?', 'Each one shows its registration number. Always follow the label.'],
      ]),
      ...map,
    }),
  },
  'Agrochemical': {
    hero: { subtitle: 'Registered pesticides. Tell us the crop and the pest, and we help you choose. Always follow the label.', cta: 'See what we sell' },
  },
  'Farm Machinery': {
    hero: { subtitle: 'Ploughing, harvesting and tractor hire. Tell us the hectares and where your farm is.', cta: 'Get a price' },
    listTitle: 'Machines and prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'rentals', 'services', 'quote_request', 'gallery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      rentalsTitle: 'Machines for hire', rentalsDesc: 'Choose your dates, with a driver.',
      rentalPolicy: 'Add your rules: the deposit, fuel, the shortest hire and the price to bring the machine to your farm.',
      ...quote('Get a price', 'Tell us the hectares, the crop and where the farm is.', names(type)),
      ...gallery('Our machines'),
      ...faq('Questions', [['Is fuel included?', 'Add your fuel rule.'], ['How far do you travel?', 'Add the zones and woredas you reach.']]),
      ...map,
    }),
  },
  'Irrigation': {
    hero: { subtitle: 'Drip, sprinkler and pumps. Tell us the hectares, the crop and the water source.', cta: 'Get a price' },
    listTitle: 'Services and prices',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'booking', 'gallery', 'certifications', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us the hectares, the crop, the area and where the water comes from.', names(type)),
      ...booking('Book a field visit', 'Choose a time. Tell us the crop and the field size on the next step.'),
      ...licence('Add your business licence'),
      ...gallery('Systems we installed'),
      ...faq('Questions', [['Do you visit the farm first?', 'Add how field visits work.'], ['How long does the system last?', 'Add the manufacturer warranty and your own, in writing.']]),
    }),
  },
  'Agro-Processing': {
    hero: { subtitle: 'Packed food from local crops. Order by the kg or litre, or bring your grain for milling.', cta: 'See what we sell' },
    starter: ['hero', 'items', 'services', 'certifications', 'contact'],
    premium: ['hero', 'items', 'services', 'about', 'certifications', 'delivery', 'faq', 'contact'],
    extra: () => ({
      itemsTitle: 'Our products',
      ...licence('Add your food safety or quality certificate'),
      ...delivery,
      ...faq('Questions', [['Do you sell in bulk?', 'Add your bulk prices and minimum.'], ['What is in your products?', 'Add the ingredients as on the pack.']]),
    }),
  },
  'Organic Certification': {
    hero: { subtitle: 'Inspection and help for farms and cooperatives that want a certificate. Tell us the crop and the hectares.', cta: 'Get a price' },
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'booking', 'certifications', 'faq', 'about', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['processing-services'].extra(type),
      ...licence('Add your accreditation and who issued it'),
      ...faq('Questions', [['How long does certification take?', 'Add your usual steps and time. The certificate depends on the inspection.'], ['Who pays for the inspection?', 'Add how you charge.']]),
    }),
  },
  'Soil Testing': {
    hero: { subtitle: 'Soil and water tests with advice for your crop. Book a sampling visit.', cta: 'See our tests' },
    starter: ['hero', 'services', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'booking', 'services', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({ ...SUB_PACKS['processing-services'].extra(type), ...licence('Add your laboratory licence or accreditation'),
      ...faq('Questions', [['How do I take a soil sample?', 'Add your steps, or book a visit and we take it.'], ['When do I get the results?', 'Add your usual time.']]) }),
  },
  'Farm Software': {
    hero: { subtitle: 'Records for your farm or cooperative. Book a free demo.', cta: 'See what it does' },
    starter: ['hero', 'services', 'about', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'about', 'faq', 'contact'],
    extra: () => ({
      ...booking('Book a demo', 'Choose a time for a short demo.'),
      ...faq('Questions', [['Does it work without internet?', 'Add how it works offline, if it does.'], ['Who sees my farm data?', 'Add who can see the data and where it is kept.']]),
    }),
  },
  'Extension Services': {
    hero: { subtitle: 'Advice and training for farmers and farmer groups. Tell us the crop and the problem.', cta: 'See our services' },
  },
};

/** What the reference websites add (note/2026-12-10-reference-sites-review/comparison/08-agriculture-farming.md). */
const places = (title: string, services: string, name = 'Add the shop, market or depot') => ({
  branchesTitle: title,
  branches: [{ name, address: 'Add the address', hours: 'Add the days and hours', phone: '', services }],
});
const WHERE_TO_BUY = places('Where to buy', 'Add what is sold here');
const PRODUCER_PREMIUM = ['hero', 'items', 'about', 'gallery', 'delivery', 'branches', 'faq', 'map', 'contact'];
const farmVisit = booking('Book a farm visit', 'Choose a day to visit the farm. Add what a visit includes and how long it lasts.');

/** Sections and content the reference websites show, added over the sub and type packs. */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Farm Producer': { premium: PRODUCER_PREMIUM, extra: () => WHERE_TO_BUY },
  'Vegetable Farm': { premium: PRODUCER_PREMIUM, extra: () => WHERE_TO_BUY },
  'Poultry Farm': { premium: [...PRODUCER_PREMIUM.slice(0, -2), 'booking', 'map', 'contact'], extra: () => ({ ...WHERE_TO_BUY, ...farmVisit }) },
  'Fruit Orchard': {
    premium: ['hero', 'items', 'about', 'gallery', 'delivery', 'gift_cards', 'branches', 'faq', 'map', 'contact'],
    extra: () => ({ ...WHERE_TO_BUY, giftTitle: 'Fruit as a gift', giftDesc: 'Send a fruit box or a gift card. Add how gift orders are delivered.' }),
  },
  'Teff Farming': { premium: PRODUCER_PREMIUM, extra: () => WHERE_TO_BUY },
  'Cereal Farming': { premium: PRODUCER_PREMIUM, extra: () => WHERE_TO_BUY },
  'Coffee Farm': {
    premium: ['hero', 'items', 'quote_request', 'certifications', 'gallery', 'booking', 'faq', 'map', 'contact'],
    extra: () => farmVisit,
  },
  'Cattle Ranch': {
    premium: ['hero', 'animals', 'items', 'services', 'gallery', 'certifications', 'booking', 'faq', 'map', 'contact'],
    extra: () => farmVisit,
  },
  'Veterinary Services': {
    premium: ['hero', 'booking', 'services', 'team', 'certifications', 'branches', 'faq', 'map', 'contact'],
    extra: () => ({
      teamTitle: 'Our vets', members: [{ name: 'Add a name', role: 'Add their role and licence', bio: 'Add the animals they work with.' }],
      ...places('Our practices', 'Add the animals seen here and the emergency number', 'Add the practice name'),
    }),
  },
  'Agri Supplies': {
    premium: ['hero', 'items', 'certifications', 'delivery', 'gift_cards', 'branches', 'faq', 'map', 'contact'],
    extra: () => ({ ...places('Our stores', 'Add what each store stocks'), giftTitle: 'Gift cards', giftDesc: 'Add how gift cards are bought and used.' }),
  },
  'Farm Machinery': {
    premium: ['hero', 'rentals', 'services', 'quote_request', 'gallery', 'branches', 'faq', 'map', 'contact'],
    extra: () => places('Our dealers and workshops', 'Add sales, hire, spare parts or repairs', 'Add the dealer or workshop name'),
  },
  'Feed Mill': {
    premium: ['hero', 'items', 'certifications', 'delivery', 'branches', 'faq', 'map', 'contact'],
    extra: () => places('Where to buy', 'Add the agents and shops that stock your feed'),
  },
  'Cooperative': {
    premium: ['hero', 'items', 'quote_request', 'certifications', 'gallery', 'branches', 'faq', 'map', 'contact'],
    extra: () => places('Where to buy', 'Add the shops, markets or member stores'),
  },
  'Soil Testing': {
    premium: ['hero', 'booking', 'services', 'process', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({
      processTitle: 'How to send a sample',
      processSteps: [
        { title: 'Take the sample', desc: 'Add how deep and from how many spots in the field.' },
        { title: 'Bring or send it', desc: 'Add where samples are dropped off, or book a sampling visit.' },
        { title: 'Get your report', desc: 'Add how long the results take and how you send them.' },
      ],
    }),
  },
  'Farm Software': {
    premium: ['hero', 'services', 'pricing', 'booking', 'about', 'faq', 'contact'],
    extra: () => ({
      pricingTitle: 'Plans',
      plans: [
        { name: 'Small farm', price: '500 ETB', period: '/month', features: 'One farm, Records and reminders' },
        { name: 'Cooperative', price: 'Get Quote', period: '', features: 'Many farms, Member records, Training' },
      ],
    }),
  },
  'Extension Services': {
    premium: ['hero', 'services', 'event_schedule', 'booking', 'about', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({ eventsTitle: 'Field days and trainings', events: [{ title: 'Add a field day or training', date: 'Add the date and place', price: 'Add the price, or Free', seats: '' }] }),
  },
};

/** About text for types that are not a farm or a shop. */
const ABOUT: Record<string, string> = {
  'Agro-Processing': 'Add who you are, where you process, what you make and from which crops. Add your food safety certificate with its number.',
  'Organic Certification': 'Add who you are, the standards you certify to and the areas you cover. Add your accreditation with its number.',
  'Farm Software': 'Add who you are, what your software does and which farms and cooperatives use it.',
  'Extension Services': 'Add who you are, the crops and areas you advise on and the farmer groups you train.',
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Agriculture & Farming')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Agriculture & Farming types, each with its own starter content. */
export const AGRICULTURE_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return AGRICULTURE_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasAgricultureStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic wording (F-001); never carried into these samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta', 'events', 'eventsTitle', 'beforeAfterTitle', 'beforeAfter'];

const strip = ({ service: _s, ...l }: Line) => {
  const out: Record<string, unknown> = { ...l };
  for (const [k, v] of Object.entries(out)) if (v === '' || v === undefined) delete out[k];
  return out;
};

export function agricultureSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: (t) => ({ ...own.extra(t), ...(ref?.extra ? ref.extra(t) : {}) }) };
  const lines = LINES[typeKey];
  const products = lines.filter((l) => !l.service);
  const services = lines.filter((l) => l.service);
  const sections = [...(premium ? pack.premium : pack.starter)];
  // A shop or farm that also offers a service (delivery, milling, fattening) shows it on Premium.
  if (premium && services.length && sections.includes('items') && !sections.includes('services')) sections.splice(sections.indexOf('items') + 1, 0, 'services');
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    ...(pack.hero.call ? { heroCall: true, heroWhatsApp: true } : {}),
    aboutTitle: `About ${typeKey}`,
    aboutDesc: ABOUT[typeKey] ?? 'Add who you are, where your farm or shop is and what you grow, raise or sell. Add any licence or certificate with its number.',
    ...pack.extra(typeKey),
  });
  if (sections.includes('items')) {
    formData.items = products.map(strip);
    if (services.length) Object.assign(formData, { servTitle: pack.listTitle, services: services.map(strip) });
  } else {
    // A service-led site lists everything as services (no unit rules apply there).
    Object.assign(formData, { servTitle: pack.listTitle, services: lines.map(({ name, desc, price }) => ({ name, desc, price })) });
  }
  return { activeSections: [...new Set(sections)], formData };
}
