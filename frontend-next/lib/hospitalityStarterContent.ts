/**
 * hospitalityStarterContent.ts
 *
 * Studio starter content for the 30 Hospitality & Tourism types: the section
 * order real hotels, tour operators, activity providers, venues and travel
 * services use (audit note/2026-12-04-hospitality-tourism-audit, F-001,
 * F-006, owner decisions 4 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "best", no star grades (the Ministry
 *   of Tourism grades hotels), no counts, years or guarantees.
 *   test/businessTemplateClaims.test.ts checks every type.
 * - Prices are in birr and are samples for the owner to change.
 * - Starter samples use at most 5 free sections; Premium may add Premium
 *   sections (rooms, tours, rentals, booking, map), never Pro.
 * - Stays carry a check-in, check-out and cancellation sample (F-006); tours
 *   and rentals carry their rules for the owner to fill in.
 * - Behind the flag hospitality_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });

/** What each type lists in its starter (services, or products for the shop). */
const LINES: Record<string, Line[]> = {
  'Hotel & Guesthouse': [L('Single room', 'Breakfast included', 'From 1,800 ETB / night'), L('Double room', 'Breakfast included', 'From 2,400 ETB / night'), L('Family room', 'Up to 4 guests', 'From 3,800 ETB / night')],
  'Resort & Spa': [L('Garden room', 'Breakfast and pool', 'From 6,500 ETB / night'), L('Lake-view room', 'Breakfast and pool', 'From 8,000 ETB / night'), L('Spa day', 'Massage and pool access', '2,500 ETB per person')],
  'Eco-Lodge': [L('Tukul', 'Traditional round house', 'From 3,200 ETB / night'), L('Family tukul', 'Up to 4 guests', 'From 4,800 ETB / night'), L('Guided nature walk', '2 hours', '600 ETB per person')],
  'Bed & Breakfast': [L('Double room', 'Home-cooked breakfast', 'From 1,900 ETB / night'), L('Twin room', 'Two beds', 'From 1,900 ETB / night'), L('Airport pickup', 'On request', 'Get Quote')],
  'Hostel': [L('Bed in a shared room', '6 beds, lockers', 'From 450 ETB / night'), L('Private room', 'Shared bathroom', 'From 1,200 ETB / night'), L('Laundry', 'Washed and folded', '150 ETB per load')],
  'Campground': [L('Tent pitch', 'Bring your own tent', 'From 300 ETB / night'), L('Tent with bedding', 'Ready when you arrive', 'From 900 ETB / night'), L('Campfire and dinner', 'For groups', 'Get Quote')],
  'Safari Lodge': [L('Lodge room', 'All meals included', 'From 7,500 ETB / night'), L('Game drive', 'With a ranger', '2,200 ETB per person'), L('Walking safari', 'Morning, with a scout', '1,500 ETB per person')],
  'Desert Camp': [L('Camp bed', 'Under the stars', 'From 1,500 ETB / night'), L('Hut with bedding', 'Shared facilities', 'From 2,500 ETB / night'), L('Sunrise walk', 'With a local guide', '800 ETB per person')],
  'Wedding Venue': [L('Garden and hall', 'Add how many guests fit', 'Get Quote'), L('Engagement party', 'Smaller events', 'Get Quote'), L('Decoration and lighting', 'Add what is included', 'Get Quote')],
  'Hotel Restaurant': [L('Breakfast buffet', 'Every morning', '450 ETB'), L('Lunch set menu', 'Changes daily', '380 ETB'), L('Fasting platter', 'Beyaynetu', '280 ETB')],
  'Tour Operator': [L('4-day Simien trek', 'Camps, scout, cook and mules', '18,000 ETB per person'), L('Lalibela day trip', 'With a licensed guide', '3,500 ETB per person'), L('Private tour', 'Your dates and route', 'Get Quote')],
  'Cultural Guide': [L('City walk', '3 hours with a licensed guide', '900 ETB per person'), L('Coffee ceremony visit', 'With a local family', '600 ETB per person'), L('Private guiding', 'Full day', 'Get Quote')],
  'Historical Tour': [L('Gondar castles', 'Half day with a guide', '1,200 ETB per person'), L('Northern circuit', '7 days, Bahir Dar to Lalibela', '42,000 ETB per person'), L('Private tour', 'Your dates and route', 'Get Quote')],
  'Coffee Tour': [L('Coffee farm morning', '3 hours, ceremony included', '1,500 ETB per person'), L('Roasting class', '2 hours', '900 ETB per person'), L('Private group visit', 'For groups', 'Get Quote')],
  'Photo Tour': [L('Sunrise photo walk', '3 hours with a photographer', '1,400 ETB per person'), L('Market photo tour', 'Half day', '1,600 ETB per person'), L('Multi-day photo trip', 'Your dates', 'Get Quote')],
  'Bird Watching': [L('Morning birding', '4 hours with a birding guide', '1,800 ETB per person'), L('Lake birding', 'By boat', '2,200 ETB per person'), L('Endemics trip', 'Several days', 'Get Quote')],
  'Pilgrimage Tour': [L('Lalibela pilgrimage', '3 days, for the holiday', '9,500 ETB per person'), L('Axum pilgrimage', '4 days', '12,000 ETB per person'), L('Group pilgrimage', 'For parishes and groups', 'Get Quote')],
  'Balloon Tour': [L('Sunrise flight', 'About 1 hour in the air', '9,000 ETB per person'), L('Private basket', 'For two', 'Get Quote'), L('Photo package', 'Photos of your flight', '1,500 ETB per booking')],
  'Horse Riding': [L('One-hour ride', 'With a guide', '700 ETB per person'), L('Half-day ride', 'To the viewpoint', '1,600 ETB per person'), L('Riding lesson', 'One hour, for beginners', '900 ETB per person')],
  'Bike Tour': [L('City bike tour', '3 hours, bike and helmet', '1,100 ETB per person'), L('Hill ride', 'Half day', '1,700 ETB per person'), L('Bike hire', 'Per day', '800 ETB')],
  'Lake Cruise': [L('Island monasteries trip', 'Half day by boat', '1,800 ETB per person'), L('Sunset cruise', '2 hours', '1,200 ETB per person'), L('Private boat', 'For groups', 'Get Quote')],
  'Rafting': [L('Half-day rafting', 'Guide and safety gear', '2,500 ETB per person'), L('Full-day rafting', 'Lunch included', '4,200 ETB per person'), L('Group trip', 'For groups', 'Get Quote')],
  'Helicopter Tour': [L('Scenic flight', 'Add the length of the flight', 'Get Quote'), L('Charter', 'Your route and date', 'Get Quote'), L('Photo flight', 'Doors-off on request', 'Get Quote')],
  'Mountain Climb': [L('Ras Dashen climb', '5 days with a scout and cook', '24,000 ETB per person'), L('Day hike', 'With a guide', '1,500 ETB per person'), L('Private expedition', 'Your dates', 'Get Quote')],
  'Tourist Info': [L('Trip planning', 'Ask us about routes and prices', 'Free'), L('Guide booking', 'We find a licensed guide', 'Get Quote'), L('City map', 'Printed map', '50 ETB')],
  'Tourist Car Rental': [L('Land Cruiser with driver', 'Fuel extra', '6,500 ETB per day'), L('Minibus with driver', 'Up to 11 people', '8,000 ETB per day'), L('Airport transfer', 'One way', '1,200 ETB')],
  'Travel Insurance': [L('Trip cover', 'Add what it covers', 'Get Quote'), L('Medical cover', 'Add what it covers', 'Get Quote'), L('Group cover', 'For tour groups', 'Get Quote')],
  'Visa Service': [L('e-Visa help', 'We fill in the form with you', '1,000 ETB'), L('Visa extension help', 'Add what you do', 'Get Quote'), L('Document check', 'Before you apply', '500 ETB')],
  'Airport Greet': [L('Meet and greet', 'At arrivals with your name', '1,500 ETB'), L('Transfer to your hotel', 'In Addis Ababa', '1,200 ETB'), L('Fast-track help', 'Add what you offer', 'Get Quote')],
  'Souvenir Shop': [L('Handwoven scarf', 'Cotton', '850 ETB'), L('Coffee pot (jebena)', 'Clay', '450 ETB'), L('Wooden cross', 'Hand carved', '600 ETB')],
};

/** Types whose starter is a tour with departure dates (several days). */
const MULTI_DAY = new Set(['Tour Operator', 'Historical Tour', 'Pilgrimage Tour', 'Mountain Climb']);
/** Day activities that leave at fixed times (booking with fixed start times, F-003). */
const DAY_TRIPS = new Set(['Cultural Guide', 'Coffee Tour', 'Photo Tour', 'Bird Watching', 'Balloon Tour', 'Horse Riding', 'Bike Tour', 'Lake Cruise', 'Rafting', 'Helicopter Tour']);

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const stayRules = () => ({
  roomsTitle: 'Our rooms', roomsDesc: 'Add what every room has, for example breakfast and Wi-Fi.',
  checkInTime: '14:00', checkOutTime: '11:00', stayPolicy: 'Add your cancellation rule and how guests pay, for example "Free cancellation up to 3 days before arrival. Pay at check-in."',
});
const stayFaq = () => faq('Before you stay', [
  ['When can I check in?', 'Add your check-in and check-out times.'],
  ['Can I cancel?', 'Add your cancellation rule.'],
  ['Do prices include VAT and service charge?', 'Add whether your prices include VAT and the service charge.'],
]);
const tourFaq = () => faq('Before you book', [
  ['What is included?', 'Add what the price includes and what it does not.'],
  ['Can I cancel?', 'Add your cancellation rule.'],
  ['Is the guide licensed?', 'Add your tour operator or guide licence number.'],
]);

interface Pack {
  hero: { subtitle: string; cta: string };
  list: 'services' | 'items' | 'menu';
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: () => Record<string, unknown>;
}

const SUB_PACKS: Record<string, Pack> = {
  'stays-venues': {
    hero: { subtitle: 'Book a room directly with us.', cta: 'Book a room' },
    list: 'services', listTitle: 'Rooms and prices',
    starter: ['hero', 'services', 'gallery', 'faq', 'contact'],
    premium: ['hero', 'rooms', 'gallery', 'features', 'map', 'faq', 'contact'],
    extra: () => ({
      ...stayRules(), ...gallery('Our place'), ...stayFaq(), mapTitle: 'How to find us',
      featTitle: 'Facilities', features: [{ title: 'Wi-Fi', desc: 'Add where it works and whether it is free' }, { title: 'Parking', desc: 'Add where guests park and whether it is guarded' }],
    }),
  },
  'guided-cultural-tours': {
    hero: { subtitle: 'Tours with a licensed guide. Choose a date and book your seats.', cta: 'See our tours' },
    list: 'services', listTitle: 'Tours',
    starter: ['hero', 'services', 'gallery', 'faq', 'contact'],
    premium: ['hero', 'tours', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({
      toursTitle: 'Tours and dates', toursDesc: 'Small groups with a licensed guide.', tourPolicy: 'Add how travellers pay and cancel, for example "Pay 30% to confirm; the rest on the first day."',
      ...gallery('On the road'), ...tourFaq(), mapTitle: 'Where we start',
    }),
  },
  'adventure-outdoor': {
    hero: { subtitle: 'Book your place for the next start time.', cta: 'Book now' },
    list: 'services', listTitle: 'Activities',
    starter: ['hero', 'services', 'gallery', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({
      bookingTitle: 'Book an activity', bookingDesc: 'Choose a day, a start time and how many people.', bookingBtn: 'Book now',
      ...gallery('Out there'), ...faq('Before you book', [
        ['Can beginners take part?', 'Add who can take part and the safety gear you provide.'],
        ['What if the weather is bad?', 'Add what happens when you cancel for weather.'],
        ['What should I bring?', 'Add what to wear and bring.'],
      ]), mapTitle: 'Where we meet',
    }),
  },
  'travel-services': {
    hero: { subtitle: 'Help for your trip. Tell us what you need.', cta: 'Contact us' },
    list: 'services', listTitle: 'Services',
    starter: ['hero', 'services', 'faq', 'about', 'contact'],
    premium: ['hero', 'services', 'process', 'faq', 'about', 'map', 'contact'],
    extra: () => ({
      processTitle: 'How it works', processSteps: [{ title: 'Tell us what you need', desc: 'Send a request or message us.' }, { title: 'Get a price', desc: 'Add how you confirm the price.' }, { title: 'We help you', desc: 'Add what happens next.' }],
      ...faq('Questions', [['How do I pay?', 'Add how customers pay you.'], ['Do prices include VAT?', 'Add whether your prices include VAT.']]),
      mapTitle: 'Find our office',
    }),
  },
};

/** Stays that are not hotels: their own words for rooms and facilities. */
const stayWording = (subtitle: string, cta: string, listTitle: string, roomsTitle: string, roomsDesc: string, features: Array<{ title: string; desc: string }>): Partial<Pack> => ({
  hero: { subtitle, cta }, listTitle,
  extra: () => ({ ...SUB_PACKS['stays-venues'].extra(), roomsTitle, roomsDesc, features }),
});

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Eco-Lodge': stayWording('Stay in a tukul close to nature. Book directly with us.', 'Book your stay', 'Tukuls and walks', 'Our tukuls',
    'Add what every tukul has, for example meals and hot water.',
    [{ title: 'Restaurant', desc: 'Add the meals you serve and when' }, { title: 'Hot water', desc: 'Add how water is heated and when it is available' }]),
  'Campground': stayWording('Pitch your own tent or stay in one of ours. Book directly with us.', 'Book a pitch', 'Pitches and tents', 'Pitches and tents',
    'Add what every pitch has, for example water, toilets and a fire place.',
    [{ title: 'Showers and toilets', desc: 'Add where they are and the hot water hours' }, { title: 'Fire places', desc: 'Add where fires are allowed and whether you sell firewood' }]),
  'Safari Lodge': stayWording('Stay at the lodge and join a game drive. Book directly with us.', 'Book your stay', 'Rooms and safaris', 'Our rooms',
    'Add what every room has, for example all meals and hot water.',
    [{ title: 'Restaurant and bar', desc: 'Add the meals you serve and when' }, { title: 'Viewing deck', desc: 'Add what guests can see from the lodge' }]),
  'Desert Camp': stayWording('Sleep under the desert sky. Book your bed directly with us.', 'Book your stay', 'Beds, huts and walks', 'Beds and huts',
    'Add what every bed and hut has, for example bedding, meals and drinking water.',
    [{ title: 'Drinking water', desc: 'Add how much water guests get and whether it is included' }, { title: 'Shade and meals', desc: 'Add where guests rest in the heat and the meals you serve' }]),
  'Wedding Venue': {
    hero: { subtitle: 'Weddings and celebrations. Ask about your date.', cta: 'Check a date' },
    listTitle: 'Packages',
    starter: ['hero', 'services', 'event_request', 'gallery', 'contact'],
    premium: ['hero', 'services', 'event_request', 'gallery', 'map', 'faq', 'contact'],
    extra: () => ({
      eventTitle: 'Check a date', eventDesc: 'Tell us the date, the kind of event and how many guests.',
      ...gallery('Past events'), mapTitle: 'How to find us',
      ...faq('Questions', [['How many guests fit?', 'Add how many guests fit in each space.'], ['Do you ask for a deposit?', 'Add your deposit and cancellation rule.']]),
    }),
  },
  'Hotel Restaurant': {
    hero: { subtitle: 'Breakfast, lunch and dinner. Guests and visitors welcome.', cta: 'See the menu' },
    list: 'menu', listTitle: 'Menu',
    starter: ['hero', 'menu', 'gallery', 'hours', 'contact'],
    premium: ['hero', 'menu', 'booking', 'gallery', 'hours', 'map', 'contact'],
    extra: () => ({
      bookingTitle: 'Book a table', bookingDesc: 'Choose a day, a time and how many people.', bookingBtn: 'Book a table',
      ...gallery('Our restaurant'), hoursTitle: 'Opening hours', mapTitle: 'Find us',
    }),
  },
  'Tourist Car Rental': {
    hero: { subtitle: 'Cars with a driver for your trip. Choose your dates.', cta: 'Rent a car' },
    listTitle: 'Cars and prices',
    starter: ['hero', 'services', 'faq', 'gallery', 'contact'],
    premium: ['hero', 'rentals', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({
      rentalsTitle: 'Our cars', rentalsDesc: 'Add what every rental includes, for example a driver.',
      rentalPolicy: 'Add your pick-up time, what is included and your cancellation rule.',
      ...gallery('Our cars'), mapTitle: 'Where to pick up',
      ...faq('Before you rent', [['Is a driver included?', 'Add whether cars come with a driver.'], ['Who pays for fuel?', 'Add who pays for fuel.'], ['Can I cancel?', 'Add your cancellation rule.']]),
    }),
  },
  'Souvenir Shop': {
    hero: { subtitle: 'Handmade gifts to take home.', cta: 'Shop now' },
    list: 'items', listTitle: 'Products',
    starter: ['hero', 'items', 'gallery', 'hours', 'contact'],
    premium: ['hero', 'items', 'delivery', 'gallery', 'hours', 'map', 'contact'],
    extra: () => ({
      ...gallery('Our shop'), hoursTitle: 'Opening hours', mapTitle: 'Find us',
      deliveryTitle: 'Pickup and delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the time' }],
    }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Hospitality & Tourism')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Hospitality & Tourism types, each with its own starter content. */
export const HOSPITALITY_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return HOSPITALITY_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasHospitalityStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic shop wording; never carried into these samples. */
/** What the reference websites add (note/2026-12-10-reference-sites-review/comparison/09-hospitality-tourism.md). */
const places = (title: string, services: string) => ({
  branchesTitle: title,
  branches: [{ name: 'Add the place name', address: 'Add the address', hours: 'Add the opening hours', phone: '', services }],
});
const offer = (title: string, desc: string, btn: string) => ({ offerTitle: title, offerDesc: desc, offerBtn: btn });
const giftCards = (desc: string) => ({ giftTitle: 'Gift vouchers', giftDesc: desc });
const STAY_OFFER = offer('Special offers', 'Add a stay offer, for example: stay three nights, pay for two (add the dates it applies).', 'See the offer');
const STAY_GIFT = giftCards('Give a night away. Add how gift vouchers are bought and used.');
const meetings = { eventTitle: 'Meetings, weddings and groups', eventDesc: 'Tell us the date, the kind of event and how many guests.' };
const stay = (more: string[]) => ['hero', 'rooms', 'offer', 'gallery', 'features', ...more, 'map', 'faq', 'contact'];

const TOUR_GIFT = giftCards('Give a trip as a gift. Add how gift vouchers are bought and used.');
const privateTrip = (title: string, desc: string, services: string) => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const PRIVATE = privateTrip('Plan a private trip', 'Tell us your dates, how many people and what you would like to see, and we send you a price.', 'Private tour, Group trip, Other');
/** Multi-day tours: deals and a tailor-made trip request (G Adventures, Intrepid, Naturetrek, Andante). */
const MULTI_DAY_REF: Partial<Pack> = {
  premium: ['hero', 'tours', 'offer', 'quote_request', 'gift_cards', 'gallery', 'faq', 'map', 'contact'],
  extra: () => ({ ...offer('Deals', 'Add a deal, for example: early booking price on next season\'s departures.', 'See the deal'), ...PRIVATE, ...TOUR_GIFT }),
};
/** Day trips: gift vouchers (Backroads, Withlocals, balloon and rafting sites). */
const DAY_TRIP_REF: Partial<Pack> = {
  premium: ['hero', 'services', 'booking', 'gift_cards', 'gallery', 'faq', 'map', 'contact'],
  extra: () => TOUR_GIFT,
};
/** Birding, riding and cycling trips: also tailor-made trips (Rockjumper, Unicorn Trails, Backroads). */
const DAY_TRIP_PRIVATE_REF: Partial<Pack> = {
  premium: ['hero', 'services', 'booking', 'quote_request', 'gift_cards', 'gallery', 'faq', 'map', 'contact'],
  extra: () => ({ ...TOUR_GIFT, ...PRIVATE }),
};

/** Sections and content the reference websites show, added over the sub and type packs. */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Hotel & Guesthouse': {
    premium: stay(['event_request', 'gift_cards', 'branches']),
    extra: () => ({ ...STAY_OFFER, ...STAY_GIFT, ...meetings, ...places('Our hotels', 'Add the rooms and services at this hotel') }),
  },
  'Resort & Spa': {
    premium: stay(['event_request', 'gift_cards', 'branches']),
    extra: () => ({ ...STAY_OFFER, ...STAY_GIFT, ...meetings, ...places('Our resorts', 'Add the rooms, spa and activities here') }),
  },
  'Eco-Lodge': { premium: stay([]), extra: () => offer('Packages', 'Add a package, for example: three nights with meals and guided walks.', 'See packages') },
  'Bed & Breakfast': { premium: stay(['gift_cards']), extra: () => ({ ...STAY_OFFER, ...STAY_GIFT }) },
  'Hostel': {
    premium: stay(['event_request', 'branches']),
    extra: () => ({ ...STAY_OFFER, eventTitle: 'Group bookings', eventDesc: 'Travelling as a group? Tell us the dates and how many people.', ...places('Our hostels', 'Add the rooms and beds at this hostel') }),
  },
  'Campground': { premium: stay(['branches']), extra: () => ({ ...STAY_OFFER, ...places('Our campgrounds', 'Add the pitches, cabins and facilities here') }) },
  'Safari Lodge': {
    premium: stay(['gift_cards', 'branches']),
    extra: () => ({ ...STAY_OFFER, ...giftCards('Give a safari as a gift. Add how travel vouchers are bought and used.'), ...places('Our lodges and camps', 'Add the rooms and activities at this lodge') }),
  },
  'Wedding Venue': {
    premium: ['hero', 'services', 'pricing', 'event_request', 'booking', 'gallery', 'map', 'faq', 'contact'],
    extra: () => ({
      pricingTitle: 'Pricing and packages', plans: [
        { name: 'Weekday wedding', price: 'Get Quote', period: '', features: 'Garden and hall, Tables and chairs' },
        { name: 'Weekend wedding', price: 'Get Quote', period: '', features: 'Garden and hall, Decoration and lighting, Coordinator on the day' },
      ],
      bookingTitle: 'Book a tour of the venue', bookingDesc: 'Choose a day and time to come and see the venue.', bookingBtn: 'Book a tour',
    }),
  },
  ...Object.fromEntries(['Tour Operator', 'Historical Tour', 'Pilgrimage Tour', 'Mountain Climb'].map((t) => [t, MULTI_DAY_REF])),
  ...Object.fromEntries(['Cultural Guide', 'Coffee Tour', 'Photo Tour', 'Balloon Tour', 'Rafting'].map((t) => [t, DAY_TRIP_REF])),
  ...Object.fromEntries(['Bird Watching', 'Horse Riding', 'Bike Tour'].map((t) => [t, DAY_TRIP_PRIVATE_REF])),
  'Helicopter Tour': {
    premium: ['hero', 'services', 'booking', 'quote_request', 'gift_cards', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({ ...TOUR_GIFT, ...privateTrip('Charters', 'Tell us your route, date and how many passengers, and we send you a price.', 'Charter, Photo flight, Transfer') }),
  },
  'Lake Cruise': {
    premium: ['hero', 'services', 'event_schedule', 'booking', 'event_request', 'gift_cards', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({
      eventsTitle: 'Timetable', events: [{ title: 'Add a cruise', date: 'Add the days and departure times', price: 'Add the fare', seats: '' }],
      eventTitle: 'Private hire and groups', eventDesc: 'Tell us the date, the occasion and how many people.', ...TOUR_GIFT,
    }),
  },
  'Tourist Info': {
    premium: ['hero', 'services', 'event_schedule', 'process', 'faq', 'map', 'contact'],
    extra: () => ({ eventsTitle: 'Events and festivals', events: [{ title: 'Add an event', date: 'Add the date and place', price: 'Add the price, or Free', seats: '' }] }),
  },
  ...Object.fromEntries(([
    ['Travel Insurance', 'Get a quote', 'Tell us where you are going, your dates and how many travellers.', 'Trip cover, Medical cover, Group cover'],
    ['Visa Service', 'Start your application', 'Tell us your nationality, where you are going and when. Do not send passport copies yet.', 'e-Visa help, Visa extension help, Document check'],
    ['Airport Greet', 'Request a quote', 'Tell us the airport, your flight date and how many travellers.', 'Meet and greet, Transfer, Fast-track help'],
  ] as const).map(([t, title, desc, services]) => [t, {
    premium: ['hero', 'services', 'quote_request', 'process', 'faq', 'map', 'contact'],
    extra: () => privateTrip(title, desc, services),
  }])),
  'Souvenir Shop': {
    premium: ['hero', 'items', 'delivery', 'gift_cards', 'gallery', 'hours', 'map', 'contact'],
    extra: () => ({ giftTitle: 'Gift cards', giftDesc: 'Add how gift cards are bought and used.' }),
  },
  'Hotel Restaurant': {
    premium: ['hero', 'menu', 'booking', 'gallery', 'hours', 'gift_cards', 'branches', 'map', 'contact'],
    extra: () => ({ ...giftCards('Give a meal as a gift. Add how gift vouchers are bought and used.'), ...places('Our restaurants', 'Add what this restaurant serves, for example a breakfast buffet and fasting dishes') }),
  },
};

/** Stays whose Starter lists activities or extras next to the rooms; Premium keeps them under the rooms. */
const STAY_EXTRAS = new Set(['Resort & Spa', 'Eco-Lodge', 'Bed & Breakfast', 'Hostel', 'Campground', 'Safari Lodge', 'Desert Camp']);
/** Day trips where "Can beginners take part?" does not fit: their own first question. */
const DAY_TRIP_FIRST_FAQ: Record<string, [string, string]> = {
  'Cultural Guide': ['Can children come along?', 'Add any age limit and whether children pay less.'],
  'Coffee Tour': ['Can children come along?', 'Add any age limit and whether children pay less.'],
  'Photo Tour': ['Do I need a professional camera?', 'Add which cameras or phones work for the tour.'],
  'Balloon Tour': ['Who can fly?', 'Add any age, height or health limits for passengers.'],
  'Lake Cruise': ['Are life jackets provided?', 'Add the safety gear on board and any age limit.'],
  'Helicopter Tour': ['Who can fly?', 'Add any age, weight or health limits for passengers.'],
};

const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta'];

export function hospitalitySample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const subKey = SUBCATEGORY_OF[typeKey] ?? '';
  let sub = SUB_PACKS[subKey];
  if (!sub) return null;
  // A multi-day tour in Adventure, or a day trip in Guided tours, works like the other subcategory.
  if (MULTI_DAY.has(typeKey)) sub = SUB_PACKS['guided-cultural-tours'];
  else if (DAY_TRIPS.has(typeKey)) sub = { ...SUB_PACKS['adventure-outdoor'], hero: { subtitle: 'Choose a day and a start time, and book your places.', cta: 'Book a tour' } };
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: () => ({ ...own.extra(), ...(ref?.extra ? ref.extra() : {}) }) };
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  const lines = LINES[typeKey].map((l) => ({ ...l }));
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add who you are, what you offer and where to find you. Add your licence number if you have one.',
    ...pack.extra(),
    ...(pack.list === 'services' ? { servTitle: pack.listTitle, services: lines } : {}),
    ...(pack.list === 'items' ? { itemsTitle: pack.listTitle, items: lines } : {}),
    ...(pack.list === 'menu' ? { menuTitle: pack.listTitle, dishes: lines.map((l) => ({ category: 'Menu', name: l.name, desc: l.desc, price: l.price, tags: [] })) } : {}),
  });
  if (DAY_TRIPS.has(typeKey)) Object.assign(formData, { bookingTitle: 'Book a tour', bookingBtn: 'Book a tour' });
  const firstFaq = DAY_TRIP_FIRST_FAQ[typeKey];
  if (firstFaq && Array.isArray(formData.faqs)) {
    formData.faqs = [{ question: firstFaq[0], answer: firstFaq[1] }, ...(formData.faqs as unknown[]).slice(1)];
  }
  let sections = premium ? pack.premium : pack.starter;
  if (premium && STAY_EXTRAS.has(typeKey)) {
    // Rooms replace the nightly lines; the activities and extras stay.
    const at = sections.indexOf('rooms') + 1;
    sections = [...sections.slice(0, at), 'services', ...sections.slice(at)];
    Object.assign(formData, { servTitle: 'Activities and extras', services: lines.filter((l) => !/\/\s*night/.test(l.price)) });
  }
  return { activeSections: [...new Set(sections)], formData };
}
