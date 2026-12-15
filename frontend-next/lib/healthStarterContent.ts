/**
 * healthStarterContent.ts
 *
 * Studio starter content for the 30 Health & Medical types: the section order
 * real clinics, gyms, labs and vets use, with sample services that fit the type
 * (audit note/2026-11-28-health-medical-audit, H-001).
 *
 * Rules (stricter than other categories):
 * - No claims on the owner's behalf: no outcomes, cures, guarantees, "best",
 *   "first choice", superiority, response times or customer counts (Ministry
 *   of Health Directive 1134/2026 as reported; Advertisement Proclamation
 *   759/2012). test/businessTemplateClaims.test.ts checks every type.
 * - No testimonials or stats sections.
 * - Starter samples use at most 5 free sections so they publish on every paid
 *   plan; Premium may add Premium sections (booking, map, process), never Pro.
 * - Behind the flag health_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Service = { name: string; desc: string; price: string };
const S = (name: string, desc: string, price: string): Service => ({ name, desc, price });

/** Three sample services per type, priced the way such businesses list them. */
const TYPE_SERVICES: Record<string, Service[]> = {
  'Medical Clinic': [S('General consultation', '30 minutes', '800 ETB'), S('Child check-up', '30 minutes', '700 ETB'), S('Blood pressure and sugar check', '15 minutes', '300 ETB')],
  'Dental Clinic': [S('Dental check-up', '30 minutes', '600 ETB'), S('Scaling and polishing', '45 minutes', '1,500 ETB'), S('Filling', 'Price after examination', 'Get Quote')],
  'Eye Care & Optical': [S('Eye test', '20 minutes', '400 ETB'), S('Glasses frames', 'Choose in the shop', 'From 1,800 ETB'), S('Contact lens fitting', '30 minutes', '700 ETB')],
  'Maternity Clinic': [S('Antenatal visit', '30 minutes', '700 ETB'), S('Ultrasound scan', '20 minutes', '1,200 ETB'), S('Postnatal check-up', '30 minutes', '600 ETB')],
  'Oncology Center': [S('Specialist consultation', '45 minutes', 'Get Quote'), S('Second-opinion review', 'Bring earlier results', 'Get Quote'), S('Follow-up visit', '30 minutes', 'Get Quote')],
  'Dermatology': [S('Skin consultation', '30 minutes', '900 ETB'), S('Acne follow-up', '20 minutes', '600 ETB'), S('Mole check', '20 minutes', '700 ETB')],
  'Pediatric Clinic': [S('Child consultation', '30 minutes', '700 ETB'), S('Growth check-up', '20 minutes', '500 ETB'), S('Vaccination visit', 'Bring the vaccination card', '300 ETB')],
  'Fertility Clinic': [S('First consultation', '45 minutes', 'Get Quote'), S('Couple consultation', '60 minutes', 'Get Quote'), S('Follow-up visit', '30 minutes', 'Get Quote')],
  'Sleep Clinic': [S('Sleep consultation', '45 minutes', '1,000 ETB'), S('Overnight sleep study', 'Book ahead', 'Get Quote'), S('Follow-up visit', '30 minutes', '600 ETB')],
  'Podiatry': [S('Foot assessment', '30 minutes', '700 ETB'), S('Nail care', '30 minutes', '500 ETB'), S('Insoles fitting', '30 minutes', 'Get Quote')],
  'Mental Health': [S('First counselling session', '50 minutes', '1,000 ETB'), S('Follow-up session', '50 minutes', '900 ETB'), S('Family session', '60 minutes', '1,200 ETB')],
  'Physiotherapy': [S('Physiotherapy session', '45 minutes', '1,200 ETB'), S('First assessment', '60 minutes', '1,400 ETB'), S('Home visit', 'Within your area', 'Get Quote')],
  'Speech Therapy': [S('Speech assessment', '60 minutes', '1,200 ETB'), S('Therapy session', '45 minutes', '900 ETB'), S('Parent guidance session', '30 minutes', '600 ETB')],
  'Occupational Therapy': [S('Assessment', '60 minutes', '1,200 ETB'), S('Therapy session', '45 minutes', '900 ETB'), S('Home or school visit', 'Within your area', 'Get Quote')],
  'Chiropractic': [S('First visit', '45 minutes', '1,200 ETB'), S('Follow-up session', '30 minutes', '800 ETB'), S('Posture assessment', '30 minutes', '700 ETB')],
  'Addiction Treatment': [S('Confidential first talk', '45 minutes', 'Get Quote'), S('Counselling session', '50 minutes', 'Get Quote'), S('Family support session', '60 minutes', 'Get Quote')],
  'Gym & Fitness': [S('Personal training session', '60 minutes', '900 ETB'), S('Day pass', 'Gym floor and classes', '300 ETB'), S('Fitness assessment', '30 minutes', '500 ETB')],
  'Spa & Wellness': [S('Steam and sauna', '60 minutes', '600 ETB'), S('Relaxation massage', '60 minutes', '1,500 ETB'), S('Couple package', '90 minutes', '2,800 ETB')],
  'Nutrition Coaching': [S('First nutrition consultation', '60 minutes', '1,000 ETB'), S('Follow-up session', '30 minutes', '600 ETB'), S('Meal plan', 'Prepared for you', 'Get Quote')],
  'Herbal Medicine': [S('Herbal consultation', '30 minutes', '500 ETB'), S('Herbal teas', 'Ask which are in stock', 'From 150 ETB'), S('Follow-up visit', '20 minutes', '300 ETB')],
  'Diagnostic Lab': [S('Complete blood count', 'No fasting needed', '350 ETB'), S('Lipid profile', 'Fast 10–12 hours before', '600 ETB'), S('Home sample collection', 'Within your area', '300 ETB')],
  'Lab Supplies': [S('Installation and training', 'For equipment bought here', 'Get Quote'), S('Servicing and calibration', 'Add the equipment you service', 'Get Quote'), S('Delivery to your lab', 'Add the areas you deliver to', 'Get Quote')],
  'Blood Bank': [S('Book a blood donation', '45 minutes', 'Free'), S('Blood group test', '10 minutes', 'Free'), S('Group donation day', 'For schools and companies', 'Free')],
  'Medical Waste': [S('Collection from clinics', 'Weekly or monthly', 'Get Quote'), S('Sharps containers', 'Price per box', 'Get Quote'), S('Staff handling briefing', 'At your site', 'Get Quote')],
  'Home Healthcare': [S('Nurse home visit', '60 minutes', '1,200 ETB'), S('Wound dressing at home', '30 minutes', '700 ETB'), S('Elderly care day', '8 hours', 'Get Quote')],
  'Ambulance Service': [S('Hospital transfer', 'Within the city', 'Get Quote'), S('Event standby', 'For events and sports', 'Get Quote'), S('Long-distance transfer', 'Between cities', 'Get Quote')],
  'Veterinary Clinic': [S('Vet consultation', '30 minutes', '600 ETB'), S('Vaccination', 'Dogs and cats', '450 ETB'), S('Farm visit', 'Cattle, sheep and goats', 'Get Quote')],
  'Safety Training': [S('First aid course', 'One day', '1,500 ETB'), S('Fire safety training', 'Half day, at your site', 'Get Quote'), S('Workplace safety briefing', '2 hours', 'Get Quote')],
  'Medical Tourism': [S('Treatment planning call', '30 minutes', 'Free'), S('Hospital appointment arrangement', 'We contact the hospital for you', 'Get Quote'), S('Travel and stay arrangement', 'Flights, hotel and transfers', 'Get Quote')],
  'Public Health': [S('Community health talk', 'For schools and workplaces', 'Free'), S('Screening day', 'Ask about dates', 'Free'), S('Health worker training', 'Half day', 'Get Quote')],
};

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const booking = (title: string, btn = 'Book a time') => ({
  bookingTitle: title,
  bookingDesc: 'Choose a service and a free time. You get a private link to your booking.',
  bookingBtn: btn,
});
const licence = (title = 'Licence') => ({ certsTitle: title, certs: [{ name: 'Add your licence', issuer: 'Add who issued it', year: 'Add the year' }] });
/** "Insurance we accept" in the Brands section: nearly every reference clinic shows it (reference-sites review, Dec 2026). */
const insurance = (title = 'Insurance and payment') => ({ brandsTitle: title, brands: [{ name: 'Add an insurer or company scheme', note: 'Add what it covers' }, { name: 'Self-pay', note: 'Add how patients pay without insurance' }] });
const branches = (title = 'Our branches') => ({ branchesTitle: title, branches: [{ name: 'Add a branch name', address: 'Add the address or a landmark', hours: 'Add the opening hours', phone: '', services: '' }] });
const quote = (title: string, desc: string, services = '') => ({ quoteTitle: title, quoteDesc: desc, quoteServices: services });
const team = (title: string, role: string) => ({ teamTitle: title, members: [{ name: 'Add a name', role, bio: 'Add their training and languages' }] });

interface Pack {
  hero: { subtitle: string; cta: string };
  servTitle: string;
  starter: string[];
  premium: string[];
  extra: () => Record<string, unknown>;
}

const SUB_PACKS: Record<string, Pack> = {
  'clinics-specialists': {
    hero: { subtitle: 'Book a visit with our team.', cta: 'Book a visit' },
    servTitle: 'Services and prices',
    starter: ['hero', 'services', 'team', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'team', 'brands', 'branches', 'certifications', 'hours', 'faq', 'contact'],
    extra: () => ({
      ...insurance(), ...branches(),
      ...team('Our doctors', 'Add their specialty'),
      ...licence(),
      ...booking('Book an appointment'),
      ...faq('Before your visit', [['What should I bring?', 'Add what patients should bring, for example ID and earlier results.'], ['How can I pay?', 'Add how patients pay and whether you accept insurance.']]),
      hoursTitle: 'Opening hours',
      mapTitle: 'Find us',
    }),
  },
  'therapy-mental-health': {
    hero: { subtitle: 'Book a session with our therapists.', cta: 'Book a session' },
    servTitle: 'Sessions and prices',
    starter: ['hero', 'services', 'team', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'process', 'team', 'brands', 'branches', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
      ...insurance(), ...branches(),
      ...team('Our therapists', 'Add their profession'),
      ...licence('Licences'),
      ...booking('Book a session', 'Book a session'),
      processTitle: 'Your first session',
      processSteps: [{ title: 'Book a time', desc: 'Choose a session and a free time.' }, { title: 'Meet your therapist', desc: 'Add what happens in the first session.' }, { title: 'Plan together', desc: 'Add how you agree on next sessions.' }],
      ...faq('Questions', [['Is what I say kept private?', 'Add how you keep sessions confidential.'], ['Do you offer online sessions?', 'Add whether you meet online, in person or both.']]),
      hoursTitle: 'Opening hours',
    }),
  },
  'fitness-wellness': {
    hero: { subtitle: 'Join us. See the plans and book a session.', cta: 'See the plans' },
    servTitle: 'Sessions',
    starter: ['hero', 'pricing', 'services', 'hours', 'contact'],
    premium: ['hero', 'offer', 'pricing', 'event_schedule', 'services', 'booking', 'team', 'branches', 'hours', 'contact'],
    extra: () => ({
      pricingTitle: 'Membership',
      plans: [
        { name: 'Monthly', price: 'Add your price', period: '/month', features: 'Add what is included' },
        { name: 'Three months', price: 'Add your price', period: '', features: 'Add what is included' },
      ],
      offerTitle: 'Add your trial offer',
      offerBtn: 'Book a session',
      eventsTitle: 'Class timetable',
      events: [{ title: 'Add a class', date: 'Add the day and time', price: 'Add the price or "Included"' }],
      ...booking('Book a session', 'Book a session'),
      ...team('Our coaches', 'Add their speciality'),
      ...branches(),
      hoursTitle: 'Opening hours',
    }),
  },
  'labs-supplies': {
    hero: { subtitle: 'See our tests and prices, then book a time.', cta: 'See tests and prices' },
    servTitle: 'Tests and prices',
    starter: ['hero', 'services', 'certifications', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'brands', 'branches', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
      ...insurance(), ...branches('Our collection points'),
      ...licence('Licence and accreditation'),
      ...booking('Book a test or home collection'),
      ...faq('Before your test', [['Do I need to fast?', 'Add which tests need fasting and for how long.'], ['How do I get my results?', 'Add how and when patients receive results.']]),
      hoursTitle: 'Opening hours',
      mapTitle: 'Find us',
    }),
  },
  'care-support': {
    hero: { subtitle: 'Tell us what you need and book a time.', cta: 'Book a visit' },
    servTitle: 'Services',
    starter: ['hero', 'services', 'certifications', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'team', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
      ...licence(),
      ...booking('Book a visit'),
      ...team('Our team', 'Add their role'),
      ...faq('Questions', [['Which areas do you cover?', 'Add the areas you serve.'], ['How do I pay?', 'Add how customers pay you.']]),
      hoursTitle: 'Opening hours',
    }),
  },
};

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Ambulance Service': {
    hero: { subtitle: 'In an emergency, call the number below.', cta: 'Call now' },
    // Contact first: the phone number is what people need.
    starter: ['hero', 'contact', 'services', 'certifications', 'faq'],
    premium: ['hero', 'contact', 'services', 'certifications', 'faq', 'map'],
    extra: () => ({
      ...licence(),
      ...faq('Questions', [['Which areas do you cover?', 'Add the areas you serve.'], ['What should I tell you when I call?', 'Add what callers should tell you, for example the address.']]),
      mapTitle: 'Our station',
    }),
  },
  'Veterinary Clinic': {
    hero: { subtitle: 'Care for pets and farm animals. Book a visit.', cta: 'Book a visit' },
    extra: () => ({
      ...licence(),
      ...booking('Book a visit'),
      ...team('Our vets', 'Add their role'),
      ...faq('Questions', [['Do you visit farms?', 'Add whether and where you visit farms.'], ['What should I bring?', 'Add what owners should bring, for example the vaccination card.']]),
      hoursTitle: 'Opening hours',
    }),
  },
  'Blood Bank': {
    hero: { subtitle: 'Book a time to give blood.', cta: 'Book a donation' },
    extra: () => ({
      ...licence(),
      ...booking('Book a donation time', 'Book a donation'),
      ...faq('Giving blood', [['Who can give blood?', 'Add your donor rules.'], ['How long does it take?', 'Add how long a donation visit takes.']]),
      hoursTitle: 'Opening hours',
    }),
  },
  'Safety Training': {
    starter: ['hero', 'services', 'event_schedule', 'certifications', 'contact'],
    premium: ['hero', 'services', 'event_schedule', 'booking', 'team', 'certifications', 'faq', 'contact'],
    extra: () => ({
      eventsTitle: 'Upcoming courses',
      events: [{ title: 'Add a course', date: 'Add the date and time', price: 'Add the price', seats: 'Add seats left' }],
      ...booking('Book a course or on-site training', 'Ask for a date'),
      ...team('Our trainers', 'Add their qualification'),
      ...licence('Accreditation'),
      ...faq('Questions', [['Do you train at our workplace?', 'Add whether you train on site.'], ['Do people get a certificate?', 'Add what certificate people receive.']]),
    }),
  },
  'Medical Tourism': {
    starter: ['hero', 'services', 'about', 'faq', 'contact'],
    premium: ['hero', 'services', 'process', 'booking', 'faq', 'contact'],
    extra: () => ({
      processTitle: 'How it works',
      processSteps: [{ title: 'Tell us what you need', desc: 'Share the treatment you are looking for.' }, { title: 'We contact hospitals', desc: 'Add how you choose and contact hospitals.' }, { title: 'Travel and stay', desc: 'Add what you arrange for the trip.' }],
      ...booking('Book a planning call', 'Book a call'),
      ...faq('Questions', [['Which countries do you work with?', 'Add the countries and hospitals you work with.'], ['How do you charge?', 'Add how you charge for your service.']]),
    }),
  },
  'Public Health': {
    starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'about', 'services', 'event_schedule', 'team', 'faq', 'contact'],
    extra: () => ({
      eventsTitle: 'Upcoming activities',
      events: [{ title: 'Add an activity', date: 'Add the date and place', price: 'Free' }],
      ...team('Our team', 'Add their role'),
      ...faq('Questions', [['Can you come to our school or workplace?', 'Add how to request a talk or screening day.']]),
    }),
  },
};


/**
 * Types whose two reference websites (note/2026-12-10-reference-sites-review,
 * comparison/02-health-medical.md) work differently from their subcategory.
 */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections & { own?: boolean }> = {
  'Dental Clinic': {
    premium: ['hero', 'offer', 'services', 'booking', 'team', 'brands', 'branches', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      offerTitle: 'Add an offer for new patients, if you have one', offerBtn: 'Book a visit',
      ...faq('Before your visit', [['Do you see emergencies?', 'Add whether you see toothache and broken teeth the same day, and the number to call.'], ['What should I bring?', 'Add what patients should bring, for example earlier X-rays.'], ['How can I pay?', 'Add how patients pay and whether you accept insurance.']]),
    }),
  },
  'Eye Care & Optical': {
    hero: { subtitle: 'Book an eye test and choose your glasses or contact lenses.', cta: 'Book an eye test' },
    starter: ['hero', 'services', 'items', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'items', 'brands', 'branches', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      ...booking('Book an eye test', 'Book an eye test'),
      itemsTitle: 'Glasses and lenses',
      items: [{ name: 'Add a frame', desc: 'Add the brand and the material', price: 'Add the price', optionsLabel: 'Colour', options: 'Black, Brown, Gold, Silver' }, { name: 'Contact lenses', desc: 'Add the type, for example monthly', price: 'Add the price' }],
      brandsTitle: 'Frame brands and insurance', brands: [{ name: 'Add a frame brand' }, { name: 'Add an insurer or company scheme', note: 'Add what it covers' }],
      ...faq('Glasses', [['Do I need a prescription?', 'Add whether you test eyes here or accept a prescription from elsewhere.'], ['How long do new glasses take?', 'Add your usual time once lenses are ordered.']]),
    }),
  },
  'Maternity Clinic': {
    premium: ['hero', 'services', 'booking', 'team', 'video', 'gallery', 'brands', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      vidTitle: 'Take a tour', vidUrl: '', vidDesc: 'Add a short video of your rooms and labour ward.',
      galleryTitle: 'Our rooms', galleryImages: [],
      ...faq('Having your baby with us', [['Do you offer birth packages?', 'Add your packages and what each includes, with prices.'], ['Can my partner stay?', 'Add your visiting and overnight rules.']]),
    }),
  },
  'Dermatology': {
    premium: ['hero', 'services', 'booking', 'team', 'items', 'brands', 'branches', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      itemsTitle: 'Skin care we sell', items: [{ name: 'Add a product', desc: 'Add who it is for', price: 'Add the price' }],
    }),
  },
  'Fertility Clinic': {
    premium: ['hero', 'services', 'booking', 'quote_request', 'team', 'brands', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      ...quote('Ask for a call back', 'Tell us when to call you. Leave medical details out of this form; we talk about them on the call.'),
      ...faq('Before you start', [['How much does treatment cost?', 'Add your prices and any payment plans.'], ['Do I need a referral?', 'Add whether patients need a referral.']]),
    }),
  },
  'Sleep Clinic': {
    premium: ['hero', 'services', 'booking', 'items', 'team', 'brands', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['clinics-specialists'].extra(),
      itemsTitle: 'Sleep equipment', items: [{ name: 'Add a device or mask', desc: 'Add the model; say if a prescription is needed', price: 'Add the price' }],
      ...faq('Sleep tests', [['Can I do the test at home?', 'Add whether you lend a home sleep test and how it works.'], ['Do I need a referral?', 'Add whether patients need a referral.']]),
    }),
  },
  'Chiropractic': {
    starter: ['hero', 'services', 'pricing', 'hours', 'contact'],
    premium: ['hero', 'offer', 'services', 'pricing', 'booking', 'team', 'branches', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['therapy-mental-health'].extra(),
      offerTitle: 'Add an offer for a first visit, if you have one', offerBtn: 'Book a session',
      pricingTitle: 'Care plans', plans: [{ name: 'Add a plan', price: 'Add the price', period: '/month', features: 'Add the visits included' }],
      ...faq('Before your visit', [['What happens on the first visit?', 'Add what you check and how long it takes.'], ['Do I need a referral?', 'Add whether patients need a referral.'], ['What should I wear?', 'Add what to wear or bring.']]),
    }),
  },
  'Physiotherapy': {
    extra: () => faq('Before your session', [['Do I need a doctor’s referral?', 'Add whether patients need a referral.'], ['What should I wear?', 'Add what to wear or bring to a session.'], ['Do you offer home visits?', 'Add whether you visit patients at home and the areas.']]),
  },
  'Occupational Therapy': {
    premium: ['hero', 'offer', 'services', 'booking', 'process', 'team', 'brands', 'branches', 'certifications', 'faq', 'contact'],
    extra: () => ({ ...SUB_PACKS['therapy-mental-health'].extra(), offerTitle: 'Add a free first assessment, if you offer one', offerBtn: 'Book a session' }),
  },
  'Blood Bank': {
    servTitle: 'Ways to give',
    drop: ['brands'], // donations are free: no insurers or payment
    extra: () => branches('Where to donate'),
  },
  'Spa & Wellness': {
    drop: ['event_schedule'], // spas sell treatments and memberships, not a class timetable
    hero: { subtitle: 'Book a treatment or a visit. Gift cards available.', cta: 'Book now' },
    starter: ['hero', 'services', 'pricing', 'hours', 'contact'],
    premium: ['hero', 'offer', 'services', 'pricing', 'booking', 'gift_cards', 'gallery', 'branches', 'hours', 'contact'],
    extra: () => ({
      ...SUB_PACKS['fitness-wellness'].extra(),
      pricingTitle: 'Memberships and passes', plans: [{ name: 'Day pass', price: 'Add your price', period: '', features: 'Add what is included' }, { name: 'Monthly membership', price: 'Add your price', period: '/month', features: 'Add what is included' }],
      ...booking('Book a treatment', 'Book now'),
      giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.',
      galleryTitle: 'Our spa', galleryImages: [],
    }),
  },
  'Gym & Fitness': {
    premium: ['hero', 'offer', 'pricing', 'event_schedule', 'services', 'booking', 'team', 'gift_cards', 'branches', 'hours', 'contact'],
    extra: () => ({ ...SUB_PACKS['fitness-wellness'].extra(), ...booking('Book a visit or a session', 'Book a visit'), giftTitle: 'Gift cards', giftDesc: 'Add the amounts you offer.' }),
  },
  'Nutrition Coaching': {
    hero: { subtitle: 'Coaching for how you eat, in person or online.', cta: 'See the programmes' },
    starter: ['hero', 'pricing', 'services', 'faq', 'contact'],
    premium: ['hero', 'pricing', 'services', 'process', 'booking', 'team', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['fitness-wellness'].extra(),
      pricingTitle: 'Programmes', plans: [{ name: 'Add a programme', price: 'Add your price', period: '', features: 'Add the length and what is included' }],
      processTitle: 'How coaching works', processSteps: [{ title: 'Book a first call', desc: 'Tell us your goal.' }, { title: 'Get your plan', desc: 'Add what the plan includes.' }, { title: 'Check in', desc: 'Add how often you meet, in person or online.' }],
      ...booking('Book a first call', 'Book a call'),
      eventsTitle: 'Workshops and group sessions', events: [{ title: 'Add a workshop, such as cooking for the family', date: 'Add the day and time', price: 'Add the price' }],
      ...faq('Coaching', [['Do you coach online?', 'Add whether you meet online, in person or both.'], ['Do you treat medical conditions?', 'Add what you do and when you refer to a doctor.']]),
    }),
  },
  'Herbal Medicine': {
    own: true, // a different kind of business: none of the subcategory's sample
    hero: { subtitle: 'Herbs, teas and natural products. Ask us before you buy.', cta: 'See our products' },
    servTitle: 'Consultations',
    starter: ['hero', 'items', 'services', 'faq', 'contact'],
    premium: ['hero', 'offer', 'items', 'services', 'booking', 'certifications', 'branches', 'faq', 'contact'],
    extra: () => ({
      itemsTitle: 'Our products',
      items: [{ name: 'Add a tea or herb', desc: 'Add what is in it and how to use it', price: 'Add the price', optionsLabel: 'Size', options: '50 g, 100 g' }],
      offerTitle: 'Add this week’s offer', offerBtn: 'See our products',
      ...booking('Book a consultation'),
      ...licence('Licence'),
      ...branches('Our shops'),
      ...faq('Before you buy', [['Is it safe with my medicines?', 'Ask your doctor or pharmacist before use, and tell us what you take.'], ['Where do your herbs come from?', 'Add where you buy or grow them.']]),
    }),
  },
  'Lab Supplies': {
    own: true, // a different kind of business: none of the subcategory's sample
    hero: { subtitle: 'Laboratory equipment, consumables and reagents. Ask for a price.', cta: 'Ask for a price' },
    servTitle: 'Services',
    starter: ['hero', 'items', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'items', 'quote_request', 'brands', 'services', 'delivery', 'certifications', 'faq', 'contact'],
    extra: () => ({
      itemsTitle: 'Our range',
      items: [{ name: 'Test tubes and vacutainers', desc: 'Add the catalogue number; price per box', price: 'Get Quote' }, { name: 'Reagents', desc: 'Add the catalogue number and pack size', price: 'Get Quote' }, { name: 'Microscope', desc: 'Add the model', price: 'Get Quote' }],
      ...quote('Ask for a price', 'Send your list with catalogue numbers and quantities; we reply with prices and delivery.'),
      brandsTitle: 'Brands we supply', brands: [{ name: 'Add a brand' }],
      ...licence('Licence to import and sell'),
      deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add your fee', time: 'Add how long it takes' }],
      ...faq('Ordering', [['Do you install and service equipment?', 'Add what you install and service.'], ['Can institutions order on account?', 'Add how hospitals and universities order.']]),
    }),
  },
  'Medical Waste': {
    own: true, // a different kind of business: none of the subcategory's sample
    hero: { subtitle: 'Collection and safe disposal of medical waste. Ask for a quote.', cta: 'Get a quote' },
    servTitle: 'Collection services',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'process', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...quote('Get a quote', 'Tell us your facility, the types of waste and how often you need a collection.', 'Sharps, Infectious waste, Pharmaceutical waste'),
      processTitle: 'How it works', processSteps: [{ title: 'Ask for a quote', desc: 'Tell us your facility and waste.' }, { title: 'Set the collections', desc: 'Add how often you collect.' }, { title: 'Get the records', desc: 'Add the papers you give after each collection.' }],
      ...licence('Licences and permits'),
      ...faq('Questions', [['Which areas do you serve?', 'Add your service areas.'], ['Do you supply containers?', 'Add what containers you supply.']]),
    }),
  },
  'Home Healthcare': {
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'booking', 'team', 'certifications', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['care-support'].extra(),
      ...quote('Ask about care at home', 'Tell us the area and the kind of care needed; we call you to talk it through. Leave medical details out of this form.', 'Companion care, Personal care, Nursing visits, Live-in care'),
    }),
  },
  'Veterinary Clinic': {
    premium: ['hero', 'services', 'pricing', 'booking', 'team', 'branches', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
      ...licence(),
      ...booking('Book a visit'),
      ...team('Our vets', 'Add their role'),
      pricingTitle: 'Health plans', plans: [{ name: 'Add a plan', price: 'Add the price', period: '/year', features: 'Add the vaccines and checks included' }],
      ...branches(),
      ...faq('Questions', [['Do you see emergencies?', 'Add your emergency hours and number.'], ['Do you visit farms?', 'Add whether and where you visit farms.'], ['What should I bring?', 'Add what owners should bring, for example the vaccination card.']]),
      hoursTitle: 'Opening hours',
    }),
  },
  'Medical Tourism': {
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'process', 'booking', 'faq', 'contact'],
    extra: () => quote('Ask for a treatment plan', 'Tell us the treatment you need and the country you prefer; we reply with options. Send medical reports in the chat, not in this form.'),
  },
  'Safety Training': {
    premium: ['hero', 'services', 'event_schedule', 'quote_request', 'booking', 'team', 'certifications', 'faq', 'contact'],
    extra: () => quote('Training at your workplace', 'Tell us the course, how many people and where; we reply with dates and a price.'),
  },
  'Ambulance Service': {
    premium: ['hero', 'contact', 'services', 'branches', 'certifications', 'faq', 'map'],
    extra: () => branches('Our stations'),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Health & Medical')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Health & Medical types, each with its own starter content. */
export const HEALTH_STARTER_TYPES: readonly string[] = Object.keys(TYPE_SERVICES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return HEALTH_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasHealthStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or shop wording; never carried into health samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle'];

export function healthSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const ref = REFERENCE_PACKS[typeKey];
  const base0 = TYPE_PACKS[typeKey];
  const ownPremium = base0?.premium ?? sub.premium;
  const pack: Pack = { ...sub, ...base0, ...ref, premium: ref?.own ? (ref.premium ?? ownPremium) : mergePremium(ownPremium, ref), extra: () => ({ ...(ref?.own ? {} : (base0?.extra ?? sub.extra)()), ...(ref?.extra ? ref.extra() : {}) }) };
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: 'Add who you are, the services you offer and who you care for.',
    servTitle: pack.servTitle,
    services: TYPE_SERVICES[typeKey].map((s) => ({ ...s })),
    ...pack.extra(),
  });
  return { activeSections: [...new Set(premium ? pack.premium : pack.starter)], formData };
}
