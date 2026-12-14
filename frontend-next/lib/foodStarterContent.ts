/**
 * foodStarterContent.ts
 *
 * Studio starter content for the 30 Food & Beverage types: the section order
 * real restaurants, cafés, bakeries, caterers, food shops and suppliers use,
 * with a sample menu (in groups, with labels) that fits the type (audit
 * note/2026-11-29-food-beverage-audit, F-001, F-003, F-007, F-008). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "best", "No. 1", health or cure
 *   claims about food, counts or response times. test/businessTemplateClaims.test.ts
 *   checks every type.
 * - No shisha, ever (sales banned under Proclamation 1112/2019; owner decision
 *   29 Nov 2026: the "Shisha Lounge" type is now "Lounge & Café").
 * - Alcohol is listed plainly with the "Alcohol 18+" label and an age note;
 *   alcohol types get no offer section and no discount wording (owner decision).
 * - Prices are samples for the owner to change. Menu prices are plain numbers
 *   ("180 ETB") so dishes can be ordered at that price; "From …" or "Get Quote"
 *   means the business confirms the price.
 * - Starter samples use at most 5 free sections; Premium may add Premium
 *   sections (booking, map, gift cards), never Pro.
 * - Behind the flag food_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { ALCOHOL_TAG } from '@/lib/dishTags';

type Dish = { category: string; name: string; desc: string; price: string; tags?: string[] };
type Line = { name: string; desc: string; price: string; unit?: string; minOrder?: string; repeatable?: boolean; optionsLabel?: string; options?: string; optionPrices?: Record<string, string> };
const D = (category: string, name: string, desc: string, price: string, tags?: string[]): Dish => ({ category, name, desc, price, ...(tags ? { tags } : {}) });
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });
const FAST = 'Fasting (vegan)';
const VEG = 'Vegetarian';
const HOT = 'Spicy';
const GLUTEN = 'Contains gluten';
const DAIRY = 'Contains dairy';
const NUTS = 'Contains nuts';
const EGG = 'Contains egg';
const ALC = ALCOHOL_TAG;

/** Menus for places people order food or drinks from. */
const MENUS: Record<string, Dish[]> = {
  'Ethiopian Restaurant': [D('Mains', 'Special kitfo', 'With ayib and gomen', '420 ETB', [DAIRY]), D('Mains', 'Beef tibs', 'With injera', '380 ETB', [HOT]), D('Fasting', 'Beyaynetu', 'Mixed fasting platter', '250 ETB', [FAST]), D('Fasting', 'Shiro', 'With injera', '180 ETB', [FAST, HOT]), D('Drinks', 'Ethiopian coffee', 'Jebena buna', '60 ETB', [FAST])],
  'Pizza & Italian': [D('Pizza', 'Margherita', 'Tomato, mozzarella, basil', '450 ETB', [VEG, GLUTEN, DAIRY]), D('Pizza', 'Vegetable pizza', 'No cheese on request', '420 ETB', [VEG, GLUTEN]), D('Pasta', 'Spaghetti bolognese', 'Beef sauce', '380 ETB', [GLUTEN]), D('Drinks', 'Soft drink', '330 ml', '50 ETB')],
  'Chinese & Asian': [D('Mains', 'Sweet and sour chicken', 'With rice', '480 ETB'), D('Mains', 'Vegetable fried rice', '', '320 ETB', [FAST, VEG]), D('Noodles', 'Beef noodles', '', '420 ETB', [GLUTEN, HOT]), D('Starters', 'Spring rolls', 'Four pieces', '220 ETB', [VEG, GLUTEN])],
  'Vegan Restaurant': [D('Bowls', 'Lentil bowl', 'Misir, rice and salad', '280 ETB', [FAST]), D('Bowls', 'Chickpea curry', 'With rice', '300 ETB', [FAST, HOT]), D('Salads', 'Avocado salad', '', '220 ETB', [FAST]), D('Drinks', 'Fresh juice', 'Mango or avocado', '120 ETB', [FAST])],
  'Coffee Shop': [D('Coffee', 'Macchiato', '', '45 ETB', [DAIRY]), D('Coffee', 'Cappuccino', '', '70 ETB', [DAIRY]), D('Coffee', 'Black coffee', '', '40 ETB', [FAST]), D('Food', 'Chechebsa', 'With honey', '150 ETB', [GLUTEN]), D('Food', 'Croissant', '', '60 ETB', [GLUTEN, DAIRY])],
  'Lounge & Café': [D('Drinks', 'Fresh juice', 'Seasonal fruit', '120 ETB', [FAST]), D('Drinks', 'Cappuccino', '', '80 ETB', [DAIRY]), D('Food', 'Club sandwich', 'With fries', '320 ETB', [GLUTEN, EGG]), D('Food', 'Fruit salad', '', '180 ETB', [FAST])],
  'Food Truck': [D('Food', 'Beef burger', 'With fries', '350 ETB', [GLUTEN]), D('Food', 'Veggie wrap', '', '250 ETB', [VEG, GLUTEN]), D('Food', 'Sambusa', 'Three pieces', '90 ETB', [FAST]), D('Drinks', 'Soft drink', '', '50 ETB')],
  'Juice Bar': [D('Juices', 'Avocado juice', 'Layered, no sugar added on request', '110 ETB', [FAST]), D('Juices', 'Mango juice', '', '100 ETB', [FAST]), D('Juices', 'Spris', 'Avocado, mango, papaya', '130 ETB', [FAST]), D('Snacks', 'Fruit salad', '', '150 ETB', [FAST])],
  'Smoothie Bar': [D('Smoothies', 'Banana and peanut', '', '150 ETB', [NUTS, DAIRY]), D('Smoothies', 'Berry smoothie', '', '160 ETB', [DAIRY]), D('Smoothies', 'Green smoothie', 'Spinach, apple, ginger', '150 ETB', [FAST]), D('Bowls', 'Smoothie bowl', 'With granola', '220 ETB', [NUTS])],
  'Ice Cream Shop': [D('Ice cream', 'Two scoops', 'Choose your flavours', '120 ETB', [DAIRY]), D('Ice cream', 'Sundae', 'With sauce and nuts', '200 ETB', [DAIRY, NUTS]), D('Ice cream', 'Fruit sorbet', 'Dairy free', '110 ETB', [FAST]), D('Drinks', 'Milkshake', '', '160 ETB', [DAIRY])],
  'Bakery & Pastry': [D('Bread', 'Sourdough loaf', '800 g', '160 ETB', [GLUTEN]), D('Bread', 'Dabo', 'Traditional bread', '120 ETB', [GLUTEN]), D('Pastries', 'Croissant', '', '55 ETB', [GLUTEN, DAIRY]), D('Cakes', 'Birthday cake', 'Order a day ahead', 'From 1,200 ETB', [GLUTEN, DAIRY, EGG])],
  'Craft Brewery': [D('Beer', 'Pale ale', '330 ml bottle', '120 ETB', [ALC, GLUTEN]), D('Beer', 'Amber lager', '330 ml bottle', '110 ETB', [ALC, GLUTEN]), D('Non-alcoholic', 'Ginger soda', 'House-made', '70 ETB', [FAST]), D('Food', 'Beef sliders', 'Three pieces', '320 ETB', [GLUTEN])],
  'Tej & Traditional': [D('Drinks', 'Tej (bottle)', 'Honey wine', '200 ETB', [ALC]), D('Drinks', 'Birz', 'Non-alcoholic honey drink', '90 ETB', [FAST]), D('Food', 'Shiro', 'With injera', '180 ETB', [FAST]), D('Food', 'Tibs', 'With injera', '350 ETB', [HOT])],
  'Food Delivery': [D('Lunch', 'Lunch box', 'Rice, stew and salad', '220 ETB'), D('Lunch', 'Fasting lunch box', '', '190 ETB', [FAST]), D('Lunch', 'Burger and fries', '', '320 ETB', [GLUTEN]), D('Drinks', 'Bottled water', '500 ml', '25 ETB')],
  'Meal Prep Service': [D('Meals', 'High-protein meal', 'Chicken, rice, vegetables', '260 ETB'), D('Meals', 'Fasting meal', 'Lentils, rice, salad', '220 ETB', [FAST]), D('Meals', 'Vegetarian meal', '', '230 ETB', [VEG]), D('Snacks', 'Fruit box', '', '120 ETB', [FAST])],
  'Canteen Service': [D('Today', 'Lunch plate', 'Changes daily', '150 ETB'), D('Today', 'Fasting plate', '', '120 ETB', [FAST]), D('Drinks', 'Tea or coffee', '', '25 ETB', [FAST])],
  'Street Food Aggregator': [D('Street food', 'Sambusa', 'Three pieces', '90 ETB', [FAST]), D('Street food', 'Ertib', 'Egg and tomato roll', '120 ETB', [EGG, GLUTEN]), D('Street food', 'Kolo', 'Roasted barley snack', '50 ETB', [FAST, GLUTEN]), D('Drinks', 'Fresh juice', '', '90 ETB', [FAST])],
};

/** Products for shops and suppliers (bought through the checkout or by request). */
const PRODUCTS: Record<string, Line[]> = {
  'Butcher Shop': [{ ...L('Beef', 'Cut to order; price per kg', '950 ETB'), unit: 'kg', minOrder: '0.5', optionsLabel: 'Cut', options: 'Steak, Stew pieces, Ribs' }, L('Minced beef (1 kg)', '', '1,000 ETB'), L('Lamb (1 kg)', '', '1,100 ETB')],
  'Fish Market': [{ ...L('Tilapia', 'Price per kg', '520 ETB'), unit: 'kg', optionsLabel: 'Prepared as', options: 'Whole, Cleaned, Fillet' }, L('Nile perch fillet (1 kg)', '', '780 ETB'), L('Fish for gulash (1 kg)', '', '600 ETB')],
  'Honey & Organic': [{ ...L('White honey', 'Ask for the origin', 'From 240 ETB'), optionsLabel: 'Size', options: '250 g, 500 g, 1 kg', optionPrices: { '250 g': '240 ETB', '500 g': '450 ETB', '1 kg': '880 ETB' } }, L('Forest honey (500 g)', '', '380 ETB'), L('Teff flour (5 kg)', '', '950 ETB')],
  'Spice Shop': [{ ...L('Berbere', 'Hot', 'From 170 ETB'), optionsLabel: 'Size', options: '250 g, 500 g, 1 kg', optionPrices: { '250 g': '170 ETB', '500 g': '320 ETB', '1 kg': '620 ETB' } }, L('Mitmita (250 g)', '', '220 ETB'), L('Shiro powder (1 kg)', '', '280 ETB')],
  'Snacks Brand': [L('Kolo (250 g)', 'Roasted barley', '90 ETB'), L('Peanut snack (200 g)', 'Contains nuts', '80 ETB'), L('Snack box (12 packs)', 'For shops', 'Get Quote')],
  'Beverage Distributor': [L('Soft drinks (crate of 24)', 'For shops and hotels', 'Get Quote'), L('Bottled water (pack of 12)', '', 'Get Quote'), L('Juice (case of 12)', '', 'Get Quote')],
  'Coffee Export': [L('Green coffee, washed Yirgacheffe', 'Per 60 kg bag, sample on request', 'Get Quote'), L('Green coffee, natural Sidama', 'Per 60 kg bag', 'Get Quote'), L('Roasted coffee (1 kg)', 'For local buyers', '1,200 ETB')],
  'Oil Distributor': [L('Cooking oil (20 L)', 'For restaurants and shops', 'Get Quote'), L('Cooking oil (5 L)', '', '950 ETB'), L('Bulk order', 'Delivered weekly', 'Get Quote')],
  'Bottled Water': [L('Water 500 ml (pack of 12)', '', '180 ETB'), { ...L('Water 20 L', 'Refill and delivery', '120 ETB'), repeatable: true }, L('Office supply', 'Weekly delivery', 'Get Quote')],
  'Ice Supply': [L('Ice cubes (10 kg bag)', '', '200 ETB'), L('Block ice', 'For events and fish', 'Get Quote'), L('Event supply', 'Delivered on the day', 'Get Quote')],
  'Restaurant Supply': [L('Chef knives set', '', '2,400 ETB'), L('Takeaway boxes (100)', '', '650 ETB'), L('Kitchen equipment', 'Ask for the model', 'Get Quote')],
};

/** Catering packages: priced by request. */
const PACKAGES: Record<string, Line[]> = {
  'Catering Business': [L('Wedding buffet', 'Per guest, fasting dishes available', 'Get Quote'), L('Office lunch', 'Per box', '250 ETB'), L('Coffee ceremony for events', 'With snacks', 'Get Quote')],
  // Classes are sold as services, not as dishes on a menu.
  'Cooking Classes': [L('Ethiopian cooking class', '3 hours, ingredients included', '1,800 ETB'), L('Baking class', '3 hours, ingredients included', '1,500 ETB'), L('Private class', 'For groups', 'Get Quote')],
};

const ALCOHOL_TYPES = new Set(['Craft Brewery', 'Tej & Traditional', 'Beverage Distributor']);
const AGE_NOTE = 'Alcohol is sold to adults 18 and over only.';

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const delivery = () => ({ deliveryTitle: 'Pickup and delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the time' }] });
const table = () => ({ bookingTitle: 'Book a table', bookingDesc: 'Choose a day, a time and how many people.', bookingBtn: 'Book a table' });
const catering = (title = 'Ask for a quote') => ({ cateringTitle: title, cateringDesc: 'Tell us the date, the number of guests and what you would like.' });
const giftCards = () => ({ giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.' });
const branches = (title = 'Our branches') => ({ branchesTitle: title, branches: [{ name: 'Add a branch name', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: '' }] });
const quote = (title: string, desc: string, services = '') => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const orderFaq = () => faq('Ordering', [
  ['How do I pay?', 'Add how customers pay you: when they collect, on delivery, or by transfer.'],
  ['How long does an order take?', 'Add how long you usually need to prepare an order.'],
]);

interface Pack {
  hero: { subtitle: string; cta: string };
  kind: 'menu' | 'products' | 'packages';
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: () => Record<string, unknown>;
}

const SUB_PACKS: Record<string, Pack> = {
  'restaurants-cafes': {
    hero: { subtitle: 'Order for pickup or delivery, or book a table.', cta: 'Order now' },
    kind: 'menu', listTitle: 'Menu',
    starter: ['hero', 'menu', 'gallery', 'hours', 'contact'],
    // Gift cards, private dining and every branch: on most reference restaurant sites (reference-sites review, Dec 2026).
    premium: ['hero', 'menu', 'booking', 'delivery', 'event_request', 'gift_cards', 'gallery', 'branches', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...gallery('Our food'), ...table(), ...delivery(), ...orderFaq(), hoursTitle: 'Opening hours', mapTitle: 'Find us',
      eventTitle: 'Private dining and groups', eventDesc: 'Tell us the date, the occasion and how many guests.',
      ...giftCards(), ...branches(),
    }),
  },
  'drinks-desserts': {
    hero: { subtitle: 'Order ahead and collect, or have it delivered.', cta: 'See the menu' },
    kind: 'menu', listTitle: 'Menu',
    starter: ['hero', 'menu', 'gallery', 'hours', 'contact'],
    premium: ['hero', 'menu', 'offer', 'delivery', 'catering', 'gift_cards', 'gallery', 'branches', 'hours', 'contact'],
    extra: () => ({
      ...gallery('Our shop'), ...delivery(), offerTitle: 'Add your current offer', offerBtn: 'Order now', hoursTitle: 'Opening hours', mapTitle: 'Find us',
      ...catering('Order for a party or an office'), ...giftCards(), ...branches('Our shops'),
    }),
  },
  'catering-delivery-classes': {
    hero: { subtitle: 'Order online or ask for a quote for your event.', cta: 'Order now' },
    kind: 'menu', listTitle: 'Menu',
    starter: ['hero', 'menu', 'delivery', 'hours', 'contact'],
    premium: ['hero', 'menu', 'delivery', 'catering', 'pricing', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...delivery(), ...catering(), ...orderFaq(), hoursTitle: 'Opening hours',
      pricingTitle: 'Plans', plans: [{ name: 'Weekly', price: 'Add your price', period: '/week', features: 'Add what is included' }],
    }),
  },
  'food-shops': {
    hero: { subtitle: 'Order online for pickup or delivery.', cta: 'Shop now' },
    kind: 'products', listTitle: 'Products',
    starter: ['hero', 'items', 'delivery', 'hours', 'contact'],
    premium: ['hero', 'items', 'offer', 'delivery', 'gift_cards', 'branches', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...delivery(), offerTitle: 'Add your current offer', offerBtn: 'Shop now', hoursTitle: 'Opening hours', mapTitle: 'Find us',
      ...giftCards(), ...branches('Our shops'),
      ...faq('Questions', [['Where does it come from?', 'Add where your products come from.'], ['Can I order for a date?', 'Add whether customers can order ahead.']]),
    }),
  },
  'wholesale-supply': {
    hero: { subtitle: 'Supply for shops, hotels and restaurants. Ask for a quote.', cta: 'Ask for a quote' },
    kind: 'products', listTitle: 'Products',
    starter: ['hero', 'items', 'quote_request', 'delivery', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'delivery', 'certifications', 'faq', 'branches', 'contact'],
    extra: () => ({
      ...delivery(), mapTitle: 'Our warehouse',
      ...quote('Ask for a price list', 'Tell us your business, what you need and how often; we reply with prices and delivery days.'),
      ...branches('Our depots'),
      certsTitle: 'Licences', certs: [{ name: 'Add your licence', issuer: 'Add who issued it', year: 'Add the year' }],
      ...faq('Questions', [['Is there a minimum order?', 'Add your minimum order.'], ['Which areas do you deliver to?', 'Add the areas you deliver to.']]),
    }),
  },
};

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Lounge & Café': { hero: { subtitle: 'Coffee, juice and food in a calm place to sit.', cta: 'See the menu' } },
  'Catering Business': {
    hero: { subtitle: 'Food for weddings, meetings and holidays. Ask for a quote.', cta: 'Ask for a quote' },
    kind: 'packages', listTitle: 'Packages',
    starter: ['hero', 'services', 'catering', 'gallery', 'contact'],
    premium: ['hero', 'services', 'catering', 'gallery', 'process', 'faq', 'contact'],
    extra: () => ({
      ...catering(), ...gallery('Past events'),
      processTitle: 'How it works', processSteps: [{ title: 'Send a request', desc: 'Tell us the date and guests.' }, { title: 'Get a quote', desc: 'Add how you agree the menu and price.' }, { title: 'We cater', desc: 'Add what happens on the day.' }],
      ...faq('Questions', [['Do you offer fasting dishes?', 'Add which fasting dishes you offer.'], ['Do you ask for a deposit?', 'Add your deposit rule.']]),
    }),
  },
  'Food Truck': {
    hero: { subtitle: 'Find out where we are this week, or book us for your event.', cta: 'Where we are' },
    starter: ['hero', 'menu', 'event_schedule', 'catering', 'contact'],
    premium: ['hero', 'menu', 'event_schedule', 'catering', 'gallery', 'faq', 'contact'],
    extra: () => ({
      eventsTitle: 'Where we are this week', events: [{ title: 'Add a place', date: 'Add the day and hours', price: '' }],
      ...catering('Book us for your event'), ...gallery('Our truck'),
      ...faq('Questions', [['How do I know where you are today?', 'Check the list above; add where you post changes.'], ['Do you come to private events?', 'Use the form above with the date and guests.']]),
    }),
  },
  'Bakery & Pastry': {
    premium: ['hero', 'menu', 'offer', 'delivery', 'catering', 'event_schedule', 'gallery', 'gift_cards', 'branches', 'hours', 'contact'],
    extra: () => ({
      ...SUB_PACKS['drinks-desserts'].extra(),
      cateringTitle: 'Order a celebration cake', cateringDesc: 'Tell us the date, how many people and the cake you would like.',
      eventsTitle: 'Baking classes', events: [{ title: 'Add a class', date: 'Add the date and time', price: 'Add the price', seats: 'Add seats left' }],
    }),
  },
  'Ice Cream Shop': {
    extra: () => ({ ...SUB_PACKS['drinks-desserts'].extra(), cateringTitle: 'Ice cream cakes and events', cateringDesc: 'Tell us the date, how many people and the flavours you would like.' }),
  },
  'Craft Brewery': {
    premium: ['hero', 'menu', 'event_schedule', 'booking', 'delivery', 'gallery', 'branches', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['drinks-desserts'].extra(),
      eventsTitle: 'What’s on', events: [{ title: 'Add an event, such as a tasting', date: 'Add the date and time', price: 'Add the price', seats: '' }],
      bookingTitle: 'Book a brewery tour or a table', bookingDesc: 'Choose a day, a time and how many people.', bookingBtn: 'Book',
    }),
  },
  'Tej & Traditional': {
    premium: ['hero', 'menu', 'booking', 'delivery', 'gallery', 'process', 'hours', 'map', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['drinks-desserts'].extra(),
      bookingTitle: 'Visit us', bookingDesc: 'Choose a day, a time and how many people.', bookingBtn: 'Book a visit',
      processTitle: 'How we make it', processSteps: [{ title: 'Honey and gesho', desc: 'Add where your honey comes from.' }, { title: 'Fermenting', desc: 'Add how long you ferment.' }, { title: 'Serving', desc: 'Add how you serve it.' }],
    }),
  },
  'Meal Prep Service': {
    premium: ['hero', 'menu', 'pricing', 'process', 'delivery', 'catering', 'gift_cards', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['catering-delivery-classes'].extra(),
      processTitle: 'How it works', processSteps: [{ title: 'Choose a plan', desc: 'How many meals a week.' }, { title: 'Pick your meals', desc: 'Add the day you take orders.' }, { title: 'Get them delivered', desc: 'Add your delivery days.' }],
      ...giftCards(),
    }),
  },
  'Canteen Service': {
    hero: { subtitle: 'Meals for offices, factories and schools. Ask for a quote.', cta: 'Ask for a quote' },
    premium: ['hero', 'menu', 'quote_request', 'pricing', 'delivery', 'catering', 'certifications', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['catering-delivery-classes'].extra(),
      ...quote('Food service for your organisation', 'Tell us how many people, which meals and the days; we reply with a proposal.'),
      certsTitle: 'Licences', certs: [{ name: 'Add your food-handling licence', issuer: 'Add who issued it', year: 'Add the year' }],
    }),
  },
  'Street Food Aggregator': {
    hero: { subtitle: 'Street food markets with many cooks. See where and when.', cta: 'See the markets' },
    starter: ['hero', 'event_schedule', 'menu', 'quote_request', 'contact'],
    premium: ['hero', 'event_schedule', 'menu', 'branches', 'quote_request', 'catering', 'gallery', 'faq', 'contact'],
    extra: () => ({
      eventsTitle: 'Upcoming markets', events: [{ title: 'Add a market', date: 'Add the date and hours', price: 'Free entry' }],
      ...branches('Our markets'),
      ...quote('Trade with us', 'Tell us what you cook and the markets you want; we reply with the next steps.'),
      ...catering('Street food for your event'), ...gallery('Our markets'),
      ...faq('Questions', [['How do I get a stall?', 'Use the "Trade with us" form.']]),
    }),
  },
  'Snacks Brand': {
    // Sold through shops: no opening hours of its own.
    starter: ['hero', 'items', 'delivery', 'quote_request', 'contact'],
    premium: ['hero', 'items', 'offer', 'delivery', 'quote_request', 'branches', 'faq', 'contact'],
    extra: () => ({ ...SUB_PACKS['food-shops'].extra(), ...quote('Stock our snacks', 'Shops and cafés: tell us your shop and how much you need.'), ...branches('Where to buy') }),
  },
  'Beverage Distributor': {
    premium: ['hero', 'items', 'quote_request', 'brands', 'delivery', 'certifications', 'faq', 'branches', 'contact'],
    extra: () => ({ ...SUB_PACKS['wholesale-supply'].extra(), ...quote('Open a trade account', 'Tell us your business and what you stock; we reply with prices and delivery days.'), brandsTitle: 'Brands we distribute', brands: [{ name: 'Add a brand' }] }),
  },
  'Restaurant Supply': {
    premium: ['hero', 'items', 'quote_request', 'brands', 'delivery', 'certifications', 'faq', 'branches', 'contact'],
    extra: () => ({ ...SUB_PACKS['wholesale-supply'].extra(), ...quote('Equip your kitchen', 'Send your list or tell us about your kitchen; we reply with a price.'), brandsTitle: 'Brands we sell', brands: [{ name: 'Add a brand' }] }),
  },
  'Coffee Export': {
    // Ships by the bag to buyers abroad: no local delivery areas.
    starter: ['hero', 'items', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'about', 'gallery', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({
      ...SUB_PACKS['wholesale-supply'].extra(),
      ...quote('Request a quote or a sample', 'Tell us the coffee, the grade, how many bags and the port.'),
      ...gallery('Our washing stations'),
      aboutDesc: 'Add who you are, the regions and washing stations you buy from, and the export licence you hold.',
      ...faq('Questions buyers ask', [
        ['Is there a minimum order?', 'Add your minimum, for example a number of 60 kg bags or a full container.'],
        ['Can I get a sample before I order?', 'Add how buyers ask for a sample and who pays for sending it.'],
        ['Which port do you ship from?', 'Add the port, for example Djibouti, and the sale terms you offer, for example FOB.'],
      ]),
    }),
  },
  'Ice Supply': {
    extra: () => ({ ...SUB_PACKS['wholesale-supply'].extra(), ...quote('Ice for an event or a business', 'Tell us the date, the place and how much ice you need.') }),
  },
  'Cooking Classes': {
    hero: { subtitle: 'Learn to cook with us. See the next classes.', cta: 'See classes' },
    kind: 'packages', listTitle: 'Classes',
    starter: ['hero', 'menu', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'menu', 'event_schedule', 'quote_request', 'gift_cards', 'gallery', 'faq', 'contact'],
    extra: () => ({
      ...quote('Private classes and team events', 'Tell us the date, how many people and the kind of class.'), ...giftCards(),
      eventsTitle: 'Next classes', events: [{ title: 'Add a class', date: 'Add the date and time', price: 'Add the price', seats: 'Add seats left' }],
      ...gallery('Our kitchen'), ...faq('Questions', [['What should I bring?', 'Add what students should bring.']]),
    }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Food & Beverage')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Food & Beverage types, each with its own starter content. */
export const FOOD_STARTER_TYPES: readonly string[] = [...Object.keys(MENUS), ...Object.keys(PRODUCTS), ...Object.keys(PACKAGES)];

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  // Older links still say "Shisha Lounge": open the renamed type.
  if (/^shisha lounge$/i.test(templateName.trim())) return 'Lounge & Café';
  return FOOD_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasFoodStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

export function isAlcoholType(type: string): boolean {
  return ALCOHOL_TYPES.has(type);
}

/** Keys of the shared sample that hold invented claims or generic shop wording; never carried into food samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta'];

export function foodSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const pack: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const kind = MENUS[typeKey] ? 'menu' : PRODUCTS[typeKey] ? 'products' : 'packages';
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  const alcohol = ALCOHOL_TYPES.has(typeKey);
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: alcohol ? `Add who you are and what you serve. ${AGE_NOTE}` : 'Add who you are, what you serve and where to find you.',
    ...pack.extra(),
    ...(kind === 'menu' ? { menuTitle: pack.listTitle, dishes: MENUS[typeKey].map((d) => ({ ...d, tags: d.tags ? [...d.tags] : [] })) } : {}),
    ...(kind === 'products' ? { itemsTitle: pack.listTitle, items: PRODUCTS[typeKey].map((l) => ({ ...l })) } : {}),
    ...(kind === 'packages' ? { servTitle: pack.listTitle, services: PACKAGES[typeKey].map((l) => ({ ...l })) } : {}),
  });
  let sections = premium ? pack.premium : pack.starter;
  // Swap the list section to match what this type sells.
  const list = kind === 'menu' ? 'menu' : kind === 'products' ? 'items' : 'services';
  sections = sections.map((s) => (['menu', 'items', 'services'].includes(s) ? list : s));
  // No offers or discounts next to alcohol (owner decision 29 Nov 2026).
  if (alcohol) {
    sections = sections.filter((s) => s !== 'offer');
    delete formData.offerTitle; delete formData.offerBtn;
  }
  if (alcohol && kind === 'menu') {
    formData.faqTitle = 'Questions';
    formData.faqs = [{ question: 'Who can order alcohol?', answer: AGE_NOTE }];
    if (!sections.includes('faq')) sections = [...sections.slice(0, -1), ...(premium ? ['faq'] : []), sections[sections.length - 1]];
  }
  return { activeSections: [...new Set(sections)], formData };
}
