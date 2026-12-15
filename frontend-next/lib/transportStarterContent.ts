/**
 * transportStarterContent.ts
 *
 * Studio starter content for the 30 Transport & Logistics types: what real
 * taxi, shuttle, courier, moving, car rental, car import, repair, tyre, wash
 * and roadside sites show (audit note/2026-12-09-transport-logistics-audit,
 * F-001, F-007, F-010; owner decisions 10 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "cheapest", "fastest", "never late",
 *   no "duty-free", no "licence without a test", no counts or years.
 *   test/businessTemplateClaims.test.ts and the content rules check every type.
 * - Prices are in birr and are samples for the owner to change; each says
 *   what it is for (per trip, per day, per kg, per wash).
 * - Starter samples use at most 5 free sections. Rides and roadside help get
 *   a "Call now" button on the hero; couriers start with a quote and a
 *   tracking-number box; car importers with "Vehicles for sale"; tyre shops
 *   list tyres with their size (the size filter appears). Premium adds
 *   booking, rentals by the day and a map, never Pro.
 * - Licensed types (taxis, school buses, fuel and livestock carriers,
 *   driving-licence help) start with "Licences & certificates" and a number
 *   to fill in.
 * - Behind the flag transport_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string; optionsLabel?: string; options?: string; options2Label?: string; options2?: string };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });

/** What each type lists in its starter. */
const LINES: Record<string, Line[]> = {
  // Passenger Transport
  'Taxi Service': [L('Ride in the city', 'Price for a trip inside the city; tell us your pick-up and drop-off', 'From 250 ETB'), L('Airport pick-up', 'We wait at arrivals with your name', '800 ETB per trip'), L('Car with driver by the hour', 'For errands and meetings', '600 ETB per hour')],
  'Bajaj Service': [L('Short trip', 'Inside your area', 'From 60 ETB'), L('Market run', 'We wait while you shop', '200 ETB'), L('Small parcel delivery', 'Inside your area', '100 ETB')],
  'School Bus': [L('Morning and afternoon trips', 'Add the areas and schools you cover', '3,000 ETB per month'), L('Morning trip only', 'Add the pick-up times', '1,800 ETB per month'), L('School trips and events', 'A bus for a day out', 'Get Quote')],
  'Airport Shuttle': [L('Airport to hotel', 'Shared shuttle, add your hotels', '500 ETB per person'), L('Private airport transfer', 'Up to 4 passengers with bags', '1,200 ETB per trip'), L('Hotel to airport', 'Tell us your flight time', '500 ETB per person')],
  'Tour Charter': [L('Minibus with driver (full day)', 'Up to 12 passengers, fuel included in the city', '9,000 ETB per day'), L('Bus for a group trip', 'Add the seats and where you go', 'Get Quote'), L('Wedding cars', 'Decorated car with driver', 'Get Quote')],
  'Car Rental': [L('Small car (self-drive)', 'Per day, fuel not included', '3,000 ETB per day'), L('SUV with driver', 'Per day, driver included', '6,500 ETB per day'), L('Car for a week', 'Ask for a weekly price', 'Get Quote')],
  'Travel Agency': [L('Flight tickets', 'Tell us where and when', 'Get Quote'), L('Visa document help', 'What to prepare and where to apply', '1,500 ETB'), L('Holiday packages', 'Flights, hotel and transfers together', 'Get Quote')],
  // Cargo & Delivery
  'Courier Service': [L('City delivery', 'Documents and small parcels; add how fast you deliver', 'From 150 ETB per parcel'), L('Delivery to other cities', 'Add the cities you reach and how long it takes', 'From 350 ETB per parcel'), L('Business pick-ups', 'Regular collections from your shop or office', 'Get Quote')],
  'Courier Franchise': [L('Send a parcel', 'Drop it at our office', 'From 200 ETB per parcel'), L('International documents', 'Add the countries and the partner you send with', 'Get Quote'), L('Collect a parcel', 'Bring the tracking number and your ID', 'Free')],
  'Moving Service': [L('Home move in the city', 'Truck, crew and loading; price depends on the rooms and floors', 'Get Quote'), L('Office move', 'Evenings and weekends possible', 'Get Quote'), L('Packing materials', 'Boxes, tape and wrap', 'From 50 ETB per box')],
  'Air Cargo': [L('Air freight', 'Add the airports and airlines you work with', 'Get Quote'), L('Small packages by air', 'Price per kg', 'From 180 ETB per kg'), L('Customs papers', 'We help you prepare the documents', 'Get Quote')],
  'Boat Transport': [L('Passenger crossing', 'Add the route and the times', '150 ETB per person'), L('Goods by boat', 'Price per load', 'Get Quote'), L('Boat hire for groups', 'Add the seats', 'Get Quote')],
  'Fuel Transport': [L('Fuel delivery by tanker', 'Add the tanker sizes and the areas you serve', 'Get Quote'), L('Regular supply contract', 'For stations, sites and generators', 'Get Quote'), L('Tanker hire', 'Add the minimum days', 'Get Quote')],
  'Livestock Transport': [L('Cattle truck to market', 'Add the routes', 'Get Quote'), L('Small animals', 'Sheep and goats, price per trip', 'From 2,500 ETB per trip'), L('Long-distance transport', 'With stops for water and rest', 'Get Quote')],
  'Refrigerated Transport': [L('Cold truck hire', 'For meat, dairy, fruit and flowers', 'Get Quote'), L('Regular cold deliveries', 'Daily or weekly runs', 'Get Quote'), L('Cold storage on arrival', 'Add how long you can keep goods', 'Get Quote')],
  'Port Handling': [L('Container clearing and forwarding', 'Add the ports you work with', 'Get Quote'), L('Inland transport from the port', 'Price per container', 'Get Quote'), L('Warehouse storage', 'Price per day', 'Get Quote')],
  'Container Sales': [{ ...L('20-foot container', 'Add where it is. The price shown is for a used one; ask for the price of a new one', '280,000 ETB'), optionsLabel: 'Condition', options: 'Used, New' }, { ...L('40-foot container', 'Add where it is. The price shown is for a used standard one; ask for the price of a new or high cube one', '420,000 ETB'), optionsLabel: 'Condition', options: 'Used, New', options2Label: 'Type', options2: 'Standard, High cube' }, L('Container delivery', 'Price depends on the distance', 'Get Quote')],
  // Vehicle Sales & Leasing
  'Vehicle Import': [L('Import on order', 'Tell us the model and budget; we explain the steps, duty and timing', 'Get Quote'), L('Customs and registration help', 'Papers, plates and road permit', 'Get Quote'), L('Pre-purchase inspection', 'A mechanic checks the car before you buy', '2,500 ETB')],
  'Vehicle Leasing': [L('Company car lease', 'Monthly, with service included', 'Get Quote'), L('Pick-up lease', 'For projects and field work', 'Get Quote'), L('Lease with driver', 'Monthly driver and car', 'Get Quote')],
  'Bicycle Shop': [L('City bicycle', 'Add the sizes you have', '14,000 ETB'), L('Children’s bicycle', 'Ages 5 to 10', '7,500 ETB'), L('Bicycle service', 'Brakes, gears and tyres checked', '600 ETB')],
  // Repair & Parts
  'Auto Body Repair': [L('Dent and scratch repair', 'Send a photo for a price', 'Get Quote'), L('Full respray', 'Price depends on the car and colour', 'Get Quote'), L('Accident repair estimate', 'We look at the car and give a written estimate', 'Free')],
  'Tire Shop': [L('Car tyre 175/70 R13', 'Add the brand', '5,800 ETB'), L('Car tyre 185/65 R14', 'Add the brand', '6,400 ETB'), L('Car tyre 195/65 R15', 'Add the brand', '7,200 ETB')],
  'Car Wash': [L('Outside wash', 'Small car', '250 ETB per wash'), L('Full wash (inside and out)', 'Small car', '450 ETB per wash'), L('Engine wash', 'Add the car sizes', '300 ETB per wash')],
  'Motorcycle Parts': [L('Brake pads', 'Add the models they fit', '650 ETB'), L('Chain and sprocket set', 'Add the models they fit', '2,200 ETB'), L('Fitting', 'We fit the parts you buy', 'From 200 ETB')],
  'Car Battery': [L('Car battery 45 Ah', 'Add the brand', '6,500 ETB'), L('Car battery 70 Ah', 'Add the brand', '9,800 ETB'), L('Battery test and fitting', 'At our shop', 'Free with a new battery')],
  'Auto Glass': [L('Windscreen replacement', 'Price depends on the car', 'Get Quote'), L('Chip repair', 'Small chips before they spread', '800 ETB'), L('Side window replacement', 'Add the cars you work on', 'Get Quote')],
  // Driver & Road Services
  'License Assistance': [L('Licence renewal help', 'We prepare the forms and tell you what to bring', '500 ETB'), L('Driver document check', 'Before you go to the transport office', '300 ETB'), L('Licence class upgrade advice', 'The steps and the tests you need', '400 ETB')],
  'Roadside Help': [L('Towing', 'Price depends on the distance', 'From 1,500 ETB'), L('Battery jump start', 'Inside the city', '500 ETB'), L('Flat tyre change', 'Inside the city', '400 ETB')],
  'Vehicle Tracking': [L('GPS tracker with installation', 'Add the device you fit', '7,500 ETB'), L('Monthly tracking service', 'See your vehicles on your phone', '400 ETB per month'), L('Fleet setup', 'For 5 or more vehicles', 'Get Quote')],
  'Truck Stop': [L('Parking for trucks', 'Per night, add if guarded', '300 ETB per night'), L('Meals for drivers', 'Add your menu and hours', 'From 120 ETB'), L('Shower and rest room', 'Per visit', '80 ETB')],
};

interface Pack {
  hero: { subtitle: string; cta: string; call?: boolean };
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: (type: string) => Record<string, unknown>;
}

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const licence = (what: string, issuer = 'Add who issued it') => ({ certsTitle: 'Licences & certificates', certs: [{ name: what, issuer, number: 'Add the licence or permit number', year: 'Add the year' }] });
const booking = (title: string, desc: string) => ({ bookingTitle: title, bookingDesc: desc, bookingBtn: title });
const branches = (title = 'Our branches') => ({ branchesTitle: title, branches: [{ name: 'Add a branch name', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: '' }] });
const giftCards = () => ({ giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.' });
const quote = (title: string, desc: string, services: string) => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const tracking = { trackTitle: 'Track your delivery', trackDesc: 'Type the 10-letter number on your receipt.' };
const gallery = (title: string) => ({ galleryTitle: title, galleryImages: [] });
const map = { mapTitle: 'Find us', address: 'Add your address or a landmark' };
const names = (type: string) => LINES[type].filter((l) => l.price === 'Get Quote' || !/^Free/.test(l.price)).map((l) => l.name).join(', ');

const SUB_PACKS: Record<string, Pack> = {
  'passenger-transport': {
    hero: { subtitle: 'Call or book a ride. Tell us where from and where to.', cta: 'Book a ride', call: true },
    listTitle: 'Rides and prices',
    starter: ['hero', 'services', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'booking', 'services', 'certifications', 'faq', 'map', 'contact'],
    extra: () => ({
      ...booking('Book a ride', 'Choose the time, then tell us the pick-up and drop-off places. You pay the driver.'),
      ...licence('Add your transport licence', 'Add who issued it, for example the city transport bureau'),
      ...faq('Questions', [
        ['How do I pay?', 'Add how riders pay: cash to the driver, mobile money or a bank transfer.'],
        ['Can I book for someone else?', 'Yes: give their name and phone number in the note.'],
        ['What if my flight is late?', 'Add how long the driver waits and whether waiting costs extra.'],
      ]),
      ...map,
    }),
  },
  'cargo-delivery': {
    hero: { subtitle: 'Tell us what to send, from where to where. We reply with a price.', cta: 'Get a price' },
    listTitle: 'What we carry',
    starter: ['hero', 'services', 'quote_request', 'parcel_tracking', 'contact'],
    premium: ['hero', 'quote_request', 'services', 'parcel_tracking', 'delivery', 'certifications', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us from where to where, the weight and the size. We reply with a price.', names(type)),
      ...tracking,
      deliveryTitle: 'Where we deliver', deliveryZones: [{ zone: 'Add an area or city', fee: 'Add the fee', time: 'Add how long it takes' }], deliveryNote: 'Add your collection hours.',
      ...licence('Add your transport or freight licence'),
      ...faq('Questions', [
        ['What can I not send?', 'Add what you do not carry, for example cash, fuel or medicines.'],
        ['What if a parcel is lost or damaged?', 'Add what you do and whether the parcel is insured.'],
        ['How do I follow my parcel?', 'Use the tracking number on your receipt in the "Track your delivery" box.'],
      ]),
    }),
  },
  'vehicle-sales-leasing': {
    hero: { subtitle: 'See the vehicles we have, ask about one or book a viewing.', cta: 'See the vehicles' },
    listTitle: 'Services',
    starter: ['hero', 'vehicles_for_sale', 'services', 'faq', 'contact'],
    premium: ['hero', 'vehicles_for_sale', 'services', 'certifications', 'gallery', 'faq', 'map', 'contact'],
    extra: () => ({
      vehiclesTitle: 'Vehicles for sale', vehiclesDesc: 'Ask about a vehicle or book a viewing. Nothing is paid on the website.',
      vehicles: [{ name: 'Add the make and model', price: 'Add the price, or Call for price', year: 'Add the year', mileage: 'Add the mileage', fuel: 'Add the fuel', gearbox: 'Add the gearbox', duty: 'Add the duty and plate status', desc: '' }],
      ...licence('Add your trade licence'), ...gallery('Our showroom'),
      ...faq('Questions', [
        ['Has duty been paid on the vehicles?', 'Add the duty and plate status of each vehicle in its listing.'],
        ['Can I have the vehicle checked?', 'Add whether a buyer may bring their own mechanic.'],
        ['How is payment made?', 'Add how buyers pay and when the vehicle is handed over.'],
      ]),
      ...map,
    }),
  },
  'repair-parts': {
    hero: { subtitle: 'Book a time or send a photo for a price.', cta: 'Book a time' },
    listTitle: 'Services and prices',
    starter: ['hero', 'services', 'quote_request', 'hours', 'contact'],
    premium: ['hero', 'booking', 'services', 'quote_request', 'gallery', 'hours', 'map', 'contact'],
    extra: (type) => ({
      ...booking('Book a time', 'Choose a time. You can add the vehicle type and plate on the next step.'),
      ...quote('Get a price', 'Tell us what is wrong and the vehicle. We reply with a price.', names(type)),
      hoursTitle: 'When we are open', ...gallery('Our work'), ...map,
    }),
  },
  'driver-road-services': {
    hero: { subtitle: 'Call us and tell us where you are.', cta: 'See our services', call: true },
    listTitle: 'Services',
    starter: ['hero', 'services', 'hours', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'hours', 'faq', 'map', 'contact'],
    extra: () => ({
      ...booking('Book a time', 'Choose a time that suits you.'),
      hoursTitle: 'When we are open',
      ...faq('Questions', [['Which areas do you cover?', 'Add the areas you reach.'], ['How do I pay?', 'Add how customers pay.']]),
      ...map,
    }),
  },
};

const SHOP = (subtitle: string, fit: string): Partial<Pack> => ({
  hero: { subtitle, cta: 'See prices' },
  listTitle: 'Fitting and service',
  starter: ['hero', 'items', 'services', 'hours', 'contact'],
  premium: ['hero', 'items', 'booking', 'services', 'delivery', 'hours', 'map', 'contact'],
  extra: () => ({
    ...booking(fit, 'Choose a time. You can add the vehicle type and plate on the next step.'),
    deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add how long it takes' }], deliveryNote: '',
    hoursTitle: 'When we are open', ...map,
  }),
});

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Bajaj Service': {
    extra: (type) => ({
      ...SUB_PACKS['passenger-transport'].extra(type),
      ...faq('Questions', [
        ['How do I pay?', 'Add how riders pay: cash to the driver or mobile money.'],
        ['Can I book for someone else?', 'Yes: give their name and phone number in the note.'],
        ['Which areas do you go to?', 'Add the areas you cover and any roads you do not use.'],
      ]),
    }),
  },
  'School Bus': {
    hero: { subtitle: 'Safe trips to school. Ask about your area.', cta: 'Ask about a route', call: true },
    listTitle: 'Routes and fees',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'certifications', 'team', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Ask about a route', 'Tell us where you live, the school and your child’s start and finish times.', names(type)),
      ...licence('Add your school transport permit', 'Add who issued it, for example the city transport bureau'),
      teamTitle: 'Our drivers and assistants', members: [{ name: 'Add a name', role: 'Driver', bio: 'Add their licence class and experience in a sentence.' }],
      ...faq('Questions parents ask', [
        ['Is there an assistant on the bus?', 'Add who looks after the children on the bus.'],
        ['What happens if the bus is late?', 'Add how you tell parents.'],
      ]),
    }),
  },
  'Tour Charter': {
    hero: { subtitle: 'Minibuses and buses with drivers for groups and events.', cta: 'Get a price' },
    listTitle: 'Vehicles and prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'quote_request', 'booking', 'services', 'gallery', 'faq', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['passenger-transport'].extra(type),
      ...booking('Book a vehicle', 'Choose the date and start time, then tell us where you go and how many people travel.'),
      ...quote('Get a price', 'Tell us the date, where you go and how many people.', names(type)),
      ...faq('Questions', [
        ['How do I pay?', 'Add how groups pay, for example a deposit to book and the rest before the trip.'],
        ['What does the price include?', 'Add what is included: fuel, the driver, and the driver’s meals and room on trips outside the city.'],
        ['Can we change the date?', 'Add your rule for changes and cancellations.'],
      ]),
      ...gallery('Our vehicles'),
    }),
  },
  'Car Rental': {
    hero: { subtitle: 'Cars by the day, self-drive or with a driver.', cta: 'See our cars', call: true },
    listTitle: 'Prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'rentals', 'services', 'faq', 'map', 'contact'],
    extra: (type) => ({
      rentalsTitle: 'Our cars', rentalsDesc: 'Choose your dates. Self-drive or with a driver.',
      rentalPolicy: 'Add your rules: the deposit, fuel, the distance included, and what you check at pick-up.',
      ...quote('Ask for a price', 'Tell us the dates and the kind of car.', names(type)),
      ...faq('Questions', [
        ['What do I need to rent a car?', 'A valid driving licence, shown at pick-up, for self-drive. Add any other document you ask for.'],
        ['Is there a deposit?', 'Add the deposit and when it is returned.'],
        ['Is fuel included?', 'Add your fuel rule.'],
      ]),
      ...map,
    }),
  },
  'Travel Agency': {
    hero: { subtitle: 'Tickets, visas and holidays. Tell us your plans and we reply with a price.', cta: 'Get a price' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us where, when and how many people travel.', names(type)),
      ...licence('Add your travel agency licence'),
      ...faq('Questions', [['Can you help with visas?', 'Add which visas you help with. The embassy decides.'], ['How do I pay for tickets?', 'Add how customers pay.']]),
      ...map,
    }),
  },
  'Moving Service': {
    hero: { subtitle: 'Home and office moves. Tell us your rooms and floors for a price.', cta: 'Get a price', call: true },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'quote_request', 'services', 'gallery', 'faq', 'contact'],
    extra: (type) => ({
      ...quote('Get a moving price', 'Tell us from where to where, the size of your home and the floors.', names(type)),
      ...gallery('Our moves'),
      ...faq('Questions', [
        ['Do you pack for us?', 'Add whether you pack and what it costs.'],
        ['What if something breaks?', 'Add what you do and whether goods are insured.'],
        ['Do you move on weekends?', 'Add the days you work.'],
      ]),
    }),
  },
  'Fuel Transport': {
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['cargo-delivery'].extra(type), ...licence('Add your fuel transport permit', 'Add who issued it'),
      ...faq('Questions', [
        ['Which fuels do you carry?', 'Add the fuels you carry, for example diesel and benzine, and the tanker sizes.'],
        ['Who receives the delivery?', 'Add who must be on site to check the meter reading and sign for the fuel.'],
        ['How do I follow my delivery?', 'Use the number on your receipt in the "Track your delivery" box.'],
      ]),
    }),
  },
  'Livestock Transport': {
    hero: { subtitle: 'Tell us the animals, how many, and from where to where. We reply with a price.', cta: 'Get a price' },
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'quote_request', 'services', 'delivery', 'certifications', 'faq', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['cargo-delivery'].extra(type), ...licence('Add your animal transport permit', 'Add who issued it'),
      ...quote('Get a price', 'Tell us the animals, how many, and from where to where.', names(type)),
      deliveryTitle: 'Routes we cover', deliveryZones: [{ zone: 'Add a route or market', fee: 'Add the price per trip', time: 'Add how long it takes' }], deliveryNote: 'Add the days you load animals.',
      ...faq('Questions', [
        ['Which animals do you carry?', 'Add the animals you take, for example cattle, sheep and goats, and how many fit on a truck.'],
        ['Do the animals get water and rest?', 'Add how often you stop on long trips.'],
        ['What papers do the animals need?', 'Add the health or movement papers the owner must bring.'],
      ]),
    }),
  },
  'Boat Transport': {
    hero: { subtitle: 'Boat crossings for passengers and goods. See the prices or ask for a price.', cta: 'Get a price' },
    listTitle: 'Crossings and prices',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'certifications', 'gallery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...quote('Get a price', 'Tell us the date, how many people or what goods, and from where to where.', names(type)),
      ...licence('Add your boat operating licence'), ...gallery('Our boats'),
      ...faq('Questions', [
        ['When do the boats leave?', 'Add the crossing times and the days you run.'],
        ['Are there life jackets?', 'Add whether every passenger gets a life jacket.'],
        ['What goods can you carry?', 'Add the goods you take and the largest load.'],
        ['What if the weather is bad?', 'Add what happens to crossings in bad weather.'],
      ]),
      mapTitle: 'Where we leave from', address: 'Add the landing place or a landmark',
    }),
  },
  'Container Sales': {
    hero: { subtitle: 'Containers for sale, used and new, with delivery.', cta: 'Get a price' },
    starter: ['hero', 'items', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'gallery', 'delivery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['cargo-delivery'].extra(type),
      ...quote('Get a price', 'Tell us the size you need and where to deliver it.', names(type)),
      deliveryNote: 'Add how the container is unloaded at your site, for example by crane or tilt truck.',
      ...gallery('Containers in stock'), ...map,
      ...faq('Questions', [['Can I see a container before buying?', 'Add where and when buyers can look.'], ['Do you deliver?', 'Add the areas and the fee.']]),
    }),
  },
  'Vehicle Leasing': {
    hero: { subtitle: 'Cars and pick-ups by the month for companies and projects.', cta: 'Get a price' },
    listTitle: 'Leases',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'rentals', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...quote('Get a lease price', 'Tell us the vehicles, how many and for how long.', names(type)),
      rentalsTitle: 'Vehicles by the day', rentalsDesc: 'Short rentals before a lease.', rentalPolicy: 'Add your rules: deposit, fuel and distance.',
      ...faq('Questions', [['What is included?', 'Add what the monthly price covers: service, insurance, a driver.'], ['How long is the shortest lease?', 'Add the minimum.']]),
      ...map,
    }),
  },
  'Bicycle Shop': {
    ...SHOP('Bicycles, parts and repairs.', 'Book a service'),
    listTitle: 'Repairs',
    extra: (type) => ({
      ...SHOP('', 'Book a service').extra!(type),
      ...booking('Book a service', 'Choose a time. You can add the bicycle type and what needs fixing on the next step.'),
    }),
  },
  'Tire Shop': SHOP('Tyres listed by size, with fitting.', 'Book a fitting'),
  'Motorcycle Parts': SHOP('Parts for your motorcycle, and fitting.', 'Book a fitting'),
  'Car Battery': SHOP('Car batteries, tested and fitted.', 'Book a fitting'),
  'Car Wash': {
    hero: { subtitle: 'Book a wash and skip the queue.', cta: 'Book a wash' },
    starter: ['hero', 'services', 'hours', 'faq', 'contact'],
    premium: ['hero', 'booking', 'services', 'hours', 'map', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['repair-parts'].extra(type),
      ...booking('Book a wash', 'Choose a time. You can add the car type and plate on the next step.'),
      ...faq('Questions', [['How long does a wash take?', 'Add how long each wash takes.'], ['Do you wash trucks and buses?', 'Add the vehicle sizes you take.']]),
    }),
  },
  'License Assistance': {
    hero: { subtitle: 'Help with licence forms and documents. The transport office sets the tests.', cta: 'See our services' },
    starter: ['hero', 'services', 'certifications', 'faq', 'contact'],
    premium: ['hero', 'services', 'booking', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['driver-road-services'].extra(type),
      ...licence('Add your business licence'),
      ...faq('Questions', [
        ['Can you get me a licence?', 'No: the transport office issues licences after its tests. We help with the forms and documents.'],
        ['What should I bring?', 'Add the documents customers bring.'],
      ]),
    }),
  },
  'Roadside Help': {
    hero: { subtitle: 'Stuck on the road? Call us and tell us where you are.', cta: 'See our services', call: true },
    starter: ['hero', 'services', 'hours', 'faq', 'contact'],
    premium: ['hero', 'services', 'hours', 'certifications', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['driver-road-services'].extra(type),
      ...licence('Add your towing licence'),
      ...faq('Questions', [
        ['How do I tell you where I am?', 'Call us, or send your location on WhatsApp.'],
        ['Which areas do you cover?', 'Add the areas and roads you reach.'],
        ['How is the price set?', 'Add how you charge: per trip, per km or a fixed fee.'],
      ]),
    }),
  },
  'Vehicle Tracking': {
    hero: { subtitle: 'GPS trackers fitted to your vehicles; see them on your phone.', cta: 'Get a price', call: false },
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'booking', 'faq', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['driver-road-services'].extra(type),
      ...quote('Get a price', 'Tell us how many vehicles and what kind.', names(type)),
      ...booking('Book an installation', 'Choose a time. You can add the vehicle type and plate on the next step.'),
      ...faq('Questions', [['Who can see where my vehicles are?', 'Add who can see the location and how long you keep it.'], ['Is there a monthly fee?', 'Add your monthly fee.']]),
    }),
  },
  'Truck Stop': {
    hero: { subtitle: 'Parking, meals and rest for drivers.', cta: 'See prices', call: true },
    premium: ['hero', 'services', 'hours', 'gallery', 'faq', 'map', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['driver-road-services'].extra(type), ...gallery('Our place'),
      ...faq('Questions', [['Is parking guarded at night?', 'Add how parking is watched.'], ['Can I book a space?', 'Call us to ask.']]),
    }),
  },
};


/**
 * What the two reference websites of a type add on top of its pack
 * (note/2026-12-10-reference-sites-review, comparison/05-transport-logistics.md).
 */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Courier Franchise': { premium: ['hero', 'quote_request', 'services', 'parcel_tracking', 'delivery', 'branches', 'certifications', 'faq', 'contact'], extra: () => branches('Find a shop') },
  'Auto Body Repair': { premium: ['hero', 'booking', 'services', 'quote_request', 'gallery', 'branches', 'hours', 'contact'], extra: () => branches() },
  'Auto Glass': { premium: ['hero', 'booking', 'services', 'quote_request', 'gallery', 'branches', 'hours', 'contact'], extra: () => branches() },
  'Tire Shop': { premium: ['hero', 'items', 'booking', 'services', 'delivery', 'branches', 'hours', 'contact'], extra: () => branches() },
  'Bicycle Shop': { premium: ['hero', 'items', 'booking', 'services', 'delivery', 'gift_cards', 'branches', 'hours', 'contact'], extra: () => ({ ...giftCards(), ...branches() }) },
  'Motorcycle Parts': { premium: ['hero', 'items', 'booking', 'services', 'delivery', 'gift_cards', 'hours', 'contact'], extra: () => giftCards() },
  'Car Wash': {
    starter: ['hero', 'services', 'pricing', 'hours', 'contact'],
    premium: ['hero', 'booking', 'services', 'pricing', 'gift_cards', 'branches', 'hours', 'contact'],
    extra: () => ({ pricingTitle: 'Monthly wash plans', plans: [{ name: 'Add a plan', price: 'Add the price', period: '/month', features: 'Add the washes included' }], ...giftCards(), ...branches() }),
  },
  'Roadside Help': {
    drop: ['map'], // help comes to the driver; there is no place to visit
    premium: ['hero', 'services', 'pricing', 'hours', 'certifications', 'faq', 'contact'],
    extra: () => ({ pricingTitle: 'Membership plans', plans: [{ name: 'Add a plan', price: 'Add the price', period: '/year', features: 'Add the call-outs and towing included' }] }),
  },
  'Vehicle Tracking': {
    premium: ['hero', 'services', 'pricing', 'quote_request', 'booking', 'faq', 'contact'],
    extra: () => ({ pricingTitle: 'Plans', plans: [{ name: 'Add a plan', price: 'Add the price', period: '/month per vehicle', features: 'Add what is included' }] }),
  },
  'Truck Stop': {
    premium: ['hero', 'items', 'services', 'gift_cards', 'branches', 'hours', 'gallery', 'faq', 'contact'],
    extra: () => ({ itemsTitle: 'Today’s fuel prices', items: [{ name: 'Benzine', desc: 'Example price per litre; update it every day', price: '120 ETB', unit: 'litre' }, { name: 'Diesel', desc: 'Example price per litre; update it every day', price: '118 ETB', unit: 'litre' }], ...giftCards(), ...branches('Our stations') }),
  },
  'Travel Agency': { premium: ['hero', 'services', 'quote_request', 'gift_cards', 'certifications', 'branches', 'faq', 'contact'], extra: () => ({ ...giftCards(), ...branches() }) },
  'Bajaj Service': {
    premium: ['hero', 'booking', 'services', 'tours', 'certifications', 'faq', 'contact'],
    extra: () => ({ toursTitle: 'City tours by bajaj', toursDesc: 'Add your tours on the Tours page, with dates and prices.' }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Transport & Logistics')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Transport & Logistics types, each with its own starter content. */
export const TRANSPORT_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return TRANSPORT_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasTransportStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic delivery wording (F-001); never carried into these samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta', 'events', 'eventsTitle'];

export function transportSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: (t) => ({ ...own.extra(t), ...(ref?.extra ? ref.extra(t) : {}) }) };
  const shop = pack.starter.includes('items');
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    ...(pack.hero.call ? { heroCall: true, heroWhatsApp: true } : {}),
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add who you are, the areas you serve and the vehicles you use. Add your licence or permit number if your work needs one.',
    ...pack.extra(typeKey),
  });
  if (shop) {
    Object.assign(formData, { itemsTitle: typeKey === 'Tire Shop' ? 'Tyres by size' : 'Popular items', items: LINES[typeKey].filter((l) => !/fitting|service/i.test(l.name)).map((l) => ({ ...l })) });
    const service = LINES[typeKey].filter((l) => /fitting|service/i.test(l.name));
    Object.assign(formData, { servTitle: pack.listTitle, services: (service.length ? service : [L('Fitting', 'We fit what you buy', 'Ask us')]).map((l) => ({ ...l })) });
    if (typeKey === 'Container Sales') Object.assign(formData, { items: LINES[typeKey].map((l) => ({ ...l })) });
  } else {
    Object.assign(formData, { servTitle: pack.listTitle, services: LINES[typeKey].map((l) => ({ ...l })) });
  }
  const sections = premium ? pack.premium : pack.starter;
  return { activeSections: [...new Set(sections)], formData };
}
