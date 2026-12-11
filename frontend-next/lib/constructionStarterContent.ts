/**
 * constructionStarterContent.ts
 *
 * Studio starter content for the 30 Construction & Trade types: what real
 * builder, developer, architect, plumber, tile, solar, equipment-hire,
 * cleaning and security sites show (audit note/2026-12-10-construction-trade-audit,
 * F-001, F-006, F-013; owner decisions 10 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "lifetime warranty", "100% waterproof",
 *   "never pay electricity bills", "permit in N days", "title guaranteed", no
 *   project counts, years or "500+". test/businessTemplateClaims.test.ts and
 *   the content rules check every type.
 * - Prices are in birr and are samples for the owner to change; each says what
 *   it is for (per m², per day, per visit, per month) or asks for a quote.
 * - Starter samples use at most 5 free sections. Builders start with a project
 *   quote (site, size, drawings, a site visit) and their licence with a grade
 *   and "valid until"; developers with "Properties"; trades and emergency
 *   services get a "Call now" button on the hero and "Areas we serve"; tile and
 *   paint shops list items (tiles with m² per box); solar and security start
 *   with their own quote. Premium adds booking, "Our work", machines for hire
 *   and a map, never Pro.
 * - Behind the flag construction_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string; boxCoverage?: string; optionsLabel?: string; options?: string; options2Label?: string; options2?: string; optionPrices?: Record<string, string> };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });
const Q = 'Get Quote';

/** What each type lists in its starter. */
const LINES: Record<string, Line[]> = {
  // Builders & Contractors
  'Construction Company': [L('House construction', 'From the foundation to the finishing; tell us the size and floors', Q), L('Commercial and apartment buildings', 'Add the building types you take on', Q), L('Renovation and extensions', 'Add the kind of work you do', Q)],
  'Real Estate Developer': [L('Apartments for sale', 'See the units below and ask about one', 'Ask us'), L('Site visits', 'Visit the show flat or the site with our sales team', 'Free'), L('Payment plans', 'Ask about the payment plan for each unit', 'Ask us')],
  'Roofing Contractor': [L('New roof', 'Tin, tile or concrete; priced per m² after a site visit', 'From 1,200 ETB per m²'), L('Roof repair and leaks', 'We find and fix the leak', Q), L('Gutters and downpipes', 'Add the materials you use', 'From 450 ETB per metre')],
  'Prefab Buildings': [L('Prefab site office', 'Add the sizes you build', Q), L('Prefab house', 'Add the sizes and the finishing', Q), L('Delivery and assembly', 'Price depends on the distance', Q)],
  'Pool Construction': [L('New swimming pool', 'Priced after a site visit and the design', Q), L('Pool repair and tiling', 'Add the work you do', Q), L('Pumps and filters', 'Supply and fitting', Q)],
  'Demolition': [L('Building demolition', 'With the permit the site owner holds; priced after a site visit', Q), L('Interior strip-out', 'Walls, floors and fittings', Q), L('Rubble removal', 'Per truck load', 'From 3,500 ETB per load')],
  'Scaffolding': [L('Scaffolding hire', 'Priced per m² and per week', 'From 120 ETB per m² per week'), L('Erection and removal', 'By our trained crew', Q), L('Safety nets and boards', 'Add what you supply', Q)],
  'Concrete Cutting': [L('Wall and slab cutting', 'Openings for doors, windows and stairs', 'From 1,800 ETB per metre'), L('Core drilling', 'For pipes and cables', 'From 900 ETB per hole'), L('Floor sawing', 'Add the depths you cut', Q)],
  // Design & Inspection
  'Architect & Interior': [L('House design and drawings', 'Plans for your permit application; the city issues the permit', Q), L('Interior design', 'Layout, finishes and furniture', 'From 600 ETB per m²'), L('Site supervision', 'Visits during construction', Q)],
  'Surveying': [L('Plot survey', 'Boundaries and coordinates', 'From 6,000 ETB per plot'), L('Topographic survey', 'For design and earthworks', Q), L('Setting out on site', 'Marking the building lines', Q)],
  'Building Inspection': [L('Inspection before you buy', 'A written report on what we find', 'From 5,000 ETB per visit'), L('Stage inspection during building', 'Foundation, frame and finishing', Q), L('Crack and damp check', 'With photos and advice', '3,500 ETB per visit')],
  // Specialist Trades
  'Plumbing & Electrical': [L('Emergency plumber', 'Leaks, burst pipes and blocked drains', 'From 800 ETB per visit'), L('Wiring and sockets', 'New points, faults and repairs', 'From 600 ETB per visit'), L('Bathroom and kitchen fitting', 'Priced after we see the room', Q)],
  'Glass & Aluminum': [L('Aluminium windows and doors', 'Measured on site', 'From 4,500 ETB per m²'), L('Shower screens', 'Add the glass types you use', Q), L('Broken glass replacement', 'Urgent repairs', 'From 900 ETB per visit')],
  'Tile & Flooring': [{ ...L('Porcelain tile 60×60', 'Add the brand and finish', '1,150 ETB per m²'), boxCoverage: '1.44' }, { ...L('Ceramic wall tile 30×60', 'Add the colours you stock', '780 ETB per m²'), boxCoverage: '1.62' }, L('Tile sample', 'One tile to see at home before you order', '150 ETB'), L('Tile fitting', 'By our fitters; priced per m²', 'From 350 ETB per m²')],
  'Flooring Install': [L('Tile laying', 'Floors and walls', 'From 350 ETB per m²'), L('Wooden and vinyl floors', 'Supply and fitting', Q), L('Floor levelling', 'Before new flooring', 'From 220 ETB per m²')],
  'Metal Fabrication': [L('Gates and doors', 'Made to measure', Q), L('Steel structures', 'Roof trusses, mezzanines and stairs', Q), L('Window grills and railings', 'Add the designs you make', 'From 2,800 ETB per m²')],
  'Insulation': [L('Roof insulation', 'Add the materials you use', 'From 450 ETB per m²'), L('Wall insulation', 'For heat and noise', Q), L('Site check', 'We look and send a price', 'Free')],
  'Waterproofing': [L('Roof and terrace waterproofing', 'Priced per m² after a site visit', 'From 650 ETB per m²'), L('Basement and water tank', 'Add the systems you use', Q), L('Leak inspection', 'We find where the water comes in', '1,500 ETB per visit')],
  'Paint Shop': [{ ...L('Interior emulsion', 'Add the brand', 'From 1,100 ETB'), optionsLabel: 'Size', options: '4 L, 20 L', optionPrices: { '4 L': '1,100 ETB', '20 L': '4,800 ETB' }, options2Label: 'Colour', options2: 'White, Cream, Light grey' }, { ...L('Exterior paint', 'Add the brand', 'From 1,400 ETB'), optionsLabel: 'Size', options: '4 L, 20 L', optionPrices: { '4 L': '1,400 ETB', '20 L': '6,200 ETB' }, options2Label: 'Colour', options2: 'White, Cream, Terracotta, Light grey' }, L('Painting service', 'Our painters; priced per m²', 'From 120 ETB per m²')],
  'Landscaping': [L('Garden design and planting', 'Add the plants you supply', Q), L('Lawn and garden care', 'Monthly visits', 'From 2,500 ETB per month'), L('Paving and walkways', 'Priced per m²', 'From 900 ETB per m²')],
  // Energy, Equipment & Safety
  'Solar Energy': [L('Home solar system', 'Panels, battery and inverter; sized after a site visit', Q), L('Solar water pump', 'For farms and compounds', Q), L('Solar water heater', 'Add the sizes you fit', Q)],
  'Generator Supply': [L('Generator sale', 'Add the sizes and brands you sell', Q), L('Generator service', 'Oil, filters and a check', 'From 2,500 ETB per visit'), L('Emergency generator repair', 'When the power is out', 'From 1,500 ETB per visit')],
  'Elevator Services': [L('Lift maintenance contract', 'Monthly visits and checks', Q), L('Emergency lift call-out', 'When a lift stops', Q), L('New lift installation', 'Add the brands you install', Q)],
  'Heavy Equipment': [L('Excavator hire', 'With or without an operator; add the minimum days', '28,000 ETB per day'), L('Loader hire', 'With or without an operator', '18,000 ETB per day'), L('Dump truck hire', 'Per day, fuel not included', '9,000 ETB per day')],
  'Event Equipment': [L('Tent hire', 'Add the sizes', 'From 3,500 ETB per day'), L('Chairs and tables', 'Per piece', 'From 25 ETB per day'), L('Sound and lights', 'With a technician', Q)],
  'Fire Safety': [L('Fire extinguisher (6 kg)', 'Add the type and brand', '3,200 ETB'), L('Extinguisher refill and check', 'Per extinguisher', '650 ETB'), L('Fire alarm installation', 'For homes, offices and shops', Q)],
  // Property Services
  'Cleaning Services': [L('Home deep clean', 'Tell us the rooms', 'From 1,800 ETB per visit'), L('Office cleaning', 'Daily, weekly or monthly', Q), L('Move-in or move-out clean', 'Empty homes and offices', 'From 2,500 ETB per visit')],
  'Security Services': [L('Guards for homes and offices', 'Day, night or both; tell us the site', Q), L('Guards for building sites', 'Add your shift times', Q), L('Event security', 'Add how many guards you can provide', Q)],
  'Water & Sanitation': [L('Emergency septic emptying', 'Vacuum truck', 'From 3,000 ETB per trip'), L('Water tank cleaning', 'Add the tank sizes', 'From 1,500 ETB per tank'), L('Borehole and pump service', 'Add what you service', Q)],
  'Waste Management': [L('Household waste collection', 'Weekly collection', 'From 300 ETB per month'), L('Construction waste removal', 'Per truck load', 'From 3,500 ETB per load'), L('Business collection contract', 'For shops, offices and hotels', Q)],
};

interface Pack {
  hero: { subtitle: string; cta: string; call?: boolean };
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: (type: string) => Record<string, unknown>;
}

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
/** A licence with a grade and a "valid until" to fill in (F-004). */
const licence = (what: string, grade = true, issuer = 'Add who issued it') => ({
  certsTitle: 'Licences & certificates',
  certs: [{ name: what, issuer, ...(grade ? { grade: 'Add the category and grade' } : {}), number: 'Add the licence or registration number', validUntil: 'Add the date it is valid until (year-month-day)', year: '' }],
});
const booking = (title: string, desc: string) => ({ bookingTitle: title, bookingDesc: desc, bookingBtn: title });
const branches = (title = 'Our branches') => ({ branchesTitle: title, branches: [{ name: 'Add a branch or office', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: 'Add the areas it serves' }] });
const offer = (title = 'Add a current offer, if you have one') => ({ offerTitle: title, offerBtn: 'Get a price' });
const quote = (title: string, desc: string, services: string) => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const map = { mapTitle: 'Find us', address: 'Add your office, yard or showroom address' };
const areas = { areas: 'Add the areas and sub-cities you serve' };
/** "Our work" with project facts to fill in, and a privacy hint in the editor (F-003). */
const work = (title = 'Our work', kind = 'Add the type, for example Residential G+2', size = 'Add the size in m²') => ({
  portTitle: title,
  portfolio: [{ title: 'Add a finished project', desc: 'What you did, in a sentence', image: '', client: '', kind, location: 'Add the area (not the exact address)', size, year: 'Add the year', value: '', status: 'Finished' }],
});
const names = (type: string) => LINES[type].filter((l) => l.price === Q || /ETB/.test(l.price)).map((l) => l.name).join(', ');

/** A question that fits the type better than the subcategory's own. */
const DESIGN_FAQ: Record<string, [string, string]> = {
  'Surveying': ['Will the land office accept your survey?', 'Add which offices accept your surveys. The land office decides on registration.'],
  'Building Inspection': ['What does your report cover?', 'Add what you check and what the written report includes.'],
};
const PROPERTY_FAQ: Record<string, [string, string]> = {
  'Security Services': ['What training do your guards have?', 'Add the training and background checks your guards have.'],
  'Water & Sanitation': ['Can your truck reach my tank?', 'Add how close the vacuum truck needs to park and the hose length you carry.'],
  'Waste Management': ['Which days do you collect?', 'Add your collection days for each area.'],
};
/** A builder-pack type that does not build: its own hero, list title and quote. */
const WORKS = (subtitle: string, listTitle: string, quoteDesc: string): Partial<Pack> => ({
  hero: { subtitle, cta: 'Get a price' },
  listTitle,
  extra: (type) => ({ ...SUB_PACKS['builders-contractors'].extra(type), ...quote('Get a price', quoteDesc, names(type)) }),
});

const SUB_PACKS: Record<string, Pack> = {
  'builders-contractors': {
    hero: { subtitle: 'Tell us about your project: where, how big, and whether you have drawings. We visit the site and send a price.', cta: 'Get a price' },
    listTitle: 'What we build',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'quote_request', 'services', 'portfolio', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us where the site is, the size, the floors and whether you have drawings or a permit. Ask for a site visit if you like.', names(type)),
      ...licence('Add your contractor licence'),
      ...work('Projects we finished'),
      ...faq('Questions', [
        ['Do you visit the site before giving a price?', 'Add how site visits work and whether you charge for them.'],
        ['Who gets the building permit?', 'Add who applies for the permit. The city issues it; no one can promise a date.'],
        ['How do payments work?', 'Add how you take payments: for example in stages, with a written contract.'],
      ]),
      ...map, ...areas,
    }),
  },
  'design-inspection': {
    hero: { subtitle: 'Designs, surveys and inspections. Tell us about your plot or building for a price.', cta: 'Get a price' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'portfolio', 'booking', 'certifications', 'branches', 'faq', 'contact'],
    extra: (type) => ({
      ...branches('Our offices'),
      ...quote('Get a price', 'Tell us where the plot or building is, its size and what you need.', names(type)),
      ...booking('Book a site visit', 'Choose a time. Tell us the area and what you need on the next step.'),
      ...licence('Add your professional registration'),
      ...work(),
      ...faq('Questions', [
        DESIGN_FAQ[type] ?? ['Do your drawings get the permit?', 'Add what your drawings include. The city decides on the permit.'],
        ['How long does a report take?', 'Add your usual time.'],
      ]),
      ...areas,
    }),
  },
  'specialist-trades': {
    hero: { subtitle: 'Call us or book a visit. Tell us the area and what needs doing.', cta: 'See our services', call: true },
    listTitle: 'Services and prices',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    // Local branches and offers: Mr. Rooter, Mr. Electric, Penhall, Basement Systems (reference-sites review, Dec 2026).
    premium: ['hero', 'booking', 'offer', 'services', 'quote_request', 'portfolio', 'certifications', 'branches', 'faq', 'contact'],
    extra: (type) => ({
      ...offer(), ...branches(),
      ...booking('Book a visit', 'Choose a time. Tell us the area, a landmark and what needs doing on the next step.'),
      ...quote('Get a price', 'Tell us the job, the area and the size. Photos help: send them on WhatsApp.', names(type)),
      ...licence('Add your trade licence', false),
      ...work(),
      ...faq('Questions', [
        ['Do you charge for coming out?', 'Add your call-out fee, if any.'],
        ['Do you give a warranty on your work?', 'Add what your warranty covers and for how long, in writing.'],
        ['Which areas do you cover?', 'Add the areas you reach.'],
      ]),
      ...areas,
    }),
  },
  'energy-equipment-safety': {
    hero: { subtitle: 'Tell us what you need and where. We reply with a price.', cta: 'Get a price' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'booking', 'portfolio', 'certifications', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us what you need, where and when.', names(type)),
      ...booking('Book a visit', 'Choose a time. Tell us the area and what needs doing on the next step.'),
      ...licence('Add your business licence', false),
      ...work(),
      ...faq('Questions', [['Which areas do you cover?', 'Add the areas you reach.'], ['How do I pay?', 'Add how customers pay.']]),
      ...areas,
    }),
  },
  'property-services': {
    hero: { subtitle: 'Tell us the place and what you need. We reply with a price or a time.', cta: 'Get a price', call: true },
    listTitle: 'Services and prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    // Find your local team: Molly Maid, WM (reference-sites review, Dec 2026).
    premium: ['hero', 'booking', 'services', 'quote_request', 'certifications', 'branches', 'faq', 'contact'],
    extra: (type) => ({
      ...branches(),
      ...quote('Get a price', 'Tell us the area, the kind of place and what you need.', names(type)),
      ...booking('Book a visit', 'Choose a time. Tell us the area, a landmark and what needs doing on the next step.'),
      ...licence('Add your business licence', false),
      ...faq('Questions', [
        ['Which areas do you cover?', 'Add the areas you reach.'],
        PROPERTY_FAQ[type] ?? ['Do you bring your own materials?', 'Add what you bring and what the customer provides.'],
        ['How do I pay?', 'Add how customers pay.'],
      ]),
      ...areas,
    }),
  },
};

const SHOP = (subtitle: string, itemsTitle: string, extra: (type: string) => Record<string, unknown> = () => ({})): Partial<Pack> => ({
  hero: { subtitle, cta: 'See prices' },
  listTitle: 'Services',
  starter: ['hero', 'items', 'services', 'quote_request', 'contact'],
  premium: ['hero', 'items', 'services', 'quote_request', 'delivery', 'hours', 'map', 'contact'],
  extra: (type) => ({
    itemsTitle,
    ...quote('Get a price', 'Tell us what you need and how much. We reply with a price.', names(type)),
    deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add how long it takes' }], deliveryNote: 'Add your delivery rules.',
    hoursTitle: 'When we are open', ...map,
    ...extra(type),
  }),
});

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Real Estate Developer': {
    hero: { subtitle: 'See our homes, ask about a unit or book a site visit.', cta: 'See the homes' },
    listTitle: 'How we help',
    starter: ['hero', 'properties', 'services', 'certifications', 'contact'],
    premium: ['hero', 'properties', 'services', 'portfolio', 'gallery', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({
      unitsTitle: 'Homes for sale', unitsDesc: 'Ask about a unit or book a site visit. Nothing is paid or reserved on the website.',
      units: [{ name: 'Add a unit, for example Block B, 3-bedroom', photo: '', unit_type: 'Apartment', size: 'Add the size in m²', bedrooms: 'Add the bedrooms', floor: '', price: 'Add the price, or Call for price', ready: 'Add the ready date, or Ready now', payment_plan: 'Add the payment plan', title_status: 'Add where the title deed is', desc: '' }],
      ...licence('Add your developer licence', true),
      ...work('Projects we finished'), ...gallery('Show flat and site'),
      ...faq('Questions buyers ask', [
        ['When will my unit be ready?', 'Add the expected date for each block and what happens if it is late, as written in the contract.'],
        ['When do I get the title deed?', 'Add where the title is today and the steps to transfer it.'],
        ['Is my payment protected?', 'Add how payments are held and what the contract says if the project stops.'],
      ]),
      ...map,
    }),
  },
  'Pool Construction': {
    extra: (type) => ({ ...SUB_PACKS['builders-contractors'].extra(type), ...quote('Get a price', 'Tell us where the site is, the pool size and depth you have in mind and whether you have a design. Ask for a site visit if you like.', names(type)) }),
  },
  'Demolition': WORKS('Demolition, strip-outs and rubble removal. Tell us where the site is and what needs to come down; we visit and send a price.', 'Services',
    'Tell us where the site is, what needs to come down and whether the site owner has the demolition permit. Ask for a site visit if you like.'),
  'Scaffolding': WORKS('Scaffolding for hire, put up and taken down by our crew. Tell us the height of the building and how many weeks you need it.', 'Hire and services',
    'Tell us where the site is, the height and length of the wall and how many weeks you need the scaffolding.'),
  'Concrete Cutting': WORKS('Wall and slab cutting, core drilling and floor sawing. Tell us what needs cutting and how thick it is.', 'Services and prices',
    'Tell us where the site is, what needs cutting or drilling, the thickness and how many openings or holes.'),
  'Architect & Interior': { hero: { subtitle: 'House designs, interiors and site supervision. Tell us about your plot or building for a price.', cta: 'Get a price' } },
  'Surveying': { hero: { subtitle: 'Plot, topographic and setting-out surveys. Tell us where your plot is for a price.', cta: 'Get a price' } },
  'Building Inspection': { hero: { subtitle: 'Inspections before you buy and while you build. Tell us about the building for a price.', cta: 'Get a price' } },
  'Tile & Flooring': SHOP('Tiles and flooring by the m², with fitting. Tell us your floor area: we work out the boxes.', 'Tiles in stock',
    // A tile sample has a fixed price: bought, not quoted.
    (type) => ({ quoteServices: LINES[type].filter((l) => l.name !== 'Tile sample' && (l.price === Q || /ETB/.test(l.price))).map((l) => l.name).join(', ') })),
  'Paint Shop': SHOP('Paint, colours and painters.', 'Paint in stock'),
  'Generator Supply': {
    hero: { subtitle: 'Generators for sale, service and repairs. Call us when the power is out.', cta: 'Get a price', call: true },
    extra: (type) => ({ ...SUB_PACKS['energy-equipment-safety'].extra(type), ...work('Our work', 'Add the kind of site, for example a hotel or a factory', 'Add the generator size in kVA') }),
  },
  'Elevator Services': {
    hero: { subtitle: 'Lift maintenance, repairs and installation. Call us if a lift has stopped.', cta: 'Get a price', call: true },
    extra: (type) => ({ ...SUB_PACKS['energy-equipment-safety'].extra(type), ...work('Our work', 'Add the building, for example an office block G+8', 'Add the lift capacity, for example 8 persons') }),
  },
  'Fire Safety': {
    ...SHOP('Fire extinguishers, refills and alarms.', 'Equipment in stock'),
    hero: { subtitle: 'Fire extinguishers, refills and alarms. Call us for an urgent refill.', cta: 'See prices', call: true },
    starter: ['hero', 'items', 'services', 'certifications', 'contact'],
    premium: ['hero', 'items', 'services', 'quote_request', 'certifications', 'delivery', 'map', 'contact'],
    extra: (type) => ({ ...SHOP('', 'Equipment in stock').extra!(type), ...licence('Add your fire safety licence', false) }),
  },
  'Heavy Equipment': {
    hero: { subtitle: 'Machines by the day, with or without an operator, delivered to your site.', cta: 'Get a price', call: true },
    listTitle: 'Machines and prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'rentals', 'services', 'quote_request', 'gallery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      rentalsTitle: 'Machines for hire', rentalsDesc: 'Choose your dates, with or without an operator.',
      rentalPolicy: 'Add your rules: the deposit, fuel, the shortest hire and the delivery price to the site.',
      ...quote('Get a price', 'Tell us the machine, the dates and where the site is.', names(type)),
      ...gallery('Our machines'),
      ...faq('Questions', [
        ['Can I hire without your operator?', 'Add whether you allow it and what licence the operator needs.'],
        ['Is fuel included?', 'Add your fuel rule.'],
        ['Do you deliver to the site?', 'Add the areas and the delivery price.'],
      ]),
      ...map, ...areas,
    }),
  },
  'Event Equipment': {
    hero: { subtitle: 'Tents, chairs, tables, sound and lights for your event.', cta: 'Get a price' },
    listTitle: 'What we hire out',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'gallery', 'delivery', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us the date, the place and how many guests.', names(type)),
      ...gallery('Events we set up'),
      deliveryTitle: 'Delivery and setup', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the setup time' }], deliveryNote: '',
      ...faq('Questions', [['Do you set up and take down?', 'Add what is included.'], ['Is there a deposit?', 'Add your deposit and when it is returned.']]),
    }),
  },
  'Solar Energy': {
    hero: { subtitle: 'Tell us what you want to power. We size the system after a site visit.', cta: 'Get a price' },
    extra: (type) => ({
      ...SUB_PACKS['energy-equipment-safety'].extra(type),
      ...quote('Get a solar price', 'Tell us where, what you want to power and your monthly bill. We show a rough size; the installer confirms it after a site visit.', names(type)),
      ...faq('Questions', [
        ['How much will I save?', 'It depends on your use and the sun at your site. Add how you work out savings after the visit.'],
        ['What warranty do the panels and battery have?', 'Add the manufacturer warranty and your own, in writing.'],
      ]),
    }),
  },
  'Cleaning Services': {
    hero: { subtitle: 'Homes and offices cleaned. Tell us the rooms for a price.', cta: 'Get a price', call: false },
  },
  'Security Services': {
    hero: { subtitle: 'Guards for homes, offices, sites and events. Tell us the site and the shifts.', cta: 'Get a price', call: false },
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['property-services'].extra(type),
      ...quote('Get a price for guards', 'Tell us where, the kind of site, how many guards and which shifts.', names(type)),
      ...licence('Add your security company licence', false),
      ...booking('Book a site visit', 'Choose a time. Tell us the site, a landmark and the shifts you need on the next step.'),
    }),
  },
  'Waste Management': {
    hero: { subtitle: 'Waste collection for homes, businesses and building sites.', cta: 'Get a price', call: false },
  },
};


/**
 * What the two reference websites of a type add on top of its pack
 * (note/2026-12-10-reference-sites-review, comparison/04-construction-trade.md).
 */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Pool Construction': {
    premium: ['hero', 'quote_request', 'booking', 'services', 'portfolio', 'gallery', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => ({
      ...booking('Book a design visit', 'Tell us the address and the day that suits you; we come to measure and plan your pool.'),
      ...gallery('Pools we built'), ...branches(),
    }),
  },
  'Prefab Buildings': {
    premium: ['hero', 'quote_request', 'pricing', 'services', 'portfolio', 'video', 'gallery', 'certifications', 'faq', 'contact'],
    extra: () => ({
      pricingTitle: 'Models and prices', plans: [{ name: 'Add a model', price: 'Add the price, or From …', period: '', features: 'Add the size, rooms and what is included' }],
      vidTitle: 'See a model', vidUrl: '', vidDesc: 'Add a short video of a finished building.',
      ...gallery('Model homes'),
    }),
  },
  'Building Inspection': {
    premium: ['hero', 'services', 'pricing', 'quote_request', 'portfolio', 'booking', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => ({ pricingTitle: 'Inspection packages', plans: [{ name: 'Add a package', price: 'Add the price', period: '', features: 'Add what is checked and what the report includes' }] }),
  },
  'Paint Shop': {
    premium: ['hero', 'items', 'services', 'quote_request', 'delivery', 'branches', 'hours', 'contact'],
    extra: () => branches('Our shops'),
  },
  'Tile & Flooring': {
    premium: ['hero', 'items', 'services', 'quote_request', 'delivery', 'gallery', 'branches', 'hours', 'contact'],
    extra: () => ({ ...gallery('Floors we fitted'), ...branches('Our showrooms') }),
  },
  'Solar Energy': {
    premium: ['hero', 'services', 'quote_request', 'booking', 'portfolio', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => branches('Our shops and installers'),
  },
  'Generator Supply': {
    premium: ['hero', 'services', 'quote_request', 'rentals', 'booking', 'portfolio', 'certifications', 'faq', 'contact'],
    extra: () => ({ rentalsTitle: 'Generators for hire', rentalsDesc: 'Choose your dates and the generator size.', rentalPolicy: 'Add the deposit, fuel and delivery rules.' }),
  },
  'Event Equipment': {
    premium: ['hero', 'rentals', 'services', 'quote_request', 'gallery', 'delivery', 'faq', 'contact'],
    extra: () => ({ rentalsTitle: 'Hire by the day', rentalsDesc: 'Choose your dates for tents, chairs, tables and sound.', rentalPolicy: 'Add the deposit, setup and return rules.' }),
  },
  'Cleaning Services': {
    premium: ['hero', 'booking', 'services', 'quote_request', 'gift_cards', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => ({ giftTitle: 'Gift a clean', giftDesc: 'Add the amounts you offer.' }),
  },
  'Waste Management': {
    extra: () => branches('Our depots and drop-off points'),
  },
  // Penhall: local branches and offers (comparison/04-construction-trade.md).
  'Concrete Cutting': {
    premium: ['hero', 'offer', 'quote_request', 'services', 'portfolio', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => ({ ...offer(), ...branches() }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Construction & Trade')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Construction & Trade types, each with its own starter content. */
export const CONSTRUCTION_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return CONSTRUCTION_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasConstructionStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic wording (F-001); never carried into these samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta', 'events', 'eventsTitle', 'beforeAfterTitle', 'beforeAfter'];

export function constructionSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: (t) => ({ ...own.extra(t), ...(ref?.extra ? ref.extra(t) : {}) }) };
  const sections = premium ? pack.premium : pack.starter;
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    ...(pack.hero.call ? { heroCall: true, heroWhatsApp: true } : {}),
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add who you are, the areas you serve and the kind of work you take on. Add your licence number and grade if your work needs one.',
    ...pack.extra(typeKey),
  });
  if (sections.includes('items')) {
    const sold = LINES[typeKey].filter((l) => !/service|fitting|refill|install/i.test(l.name));
    const done = LINES[typeKey].filter((l) => /service|fitting|refill|install/i.test(l.name));
    Object.assign(formData, { items: sold.map((l) => ({ ...l })), servTitle: pack.listTitle, services: (done.length ? done : [L('Fitting', 'We fit what you buy', 'Ask us')]).map((l) => ({ ...l })) });
  } else {
    Object.assign(formData, { servTitle: pack.listTitle, services: LINES[typeKey].map(({ boxCoverage: _b, ...l }) => ({ ...l })) });
  }
  return { activeSections: [...new Set(sections)], formData };
}
