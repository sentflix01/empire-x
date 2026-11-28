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
  'Lab Supplies': [S('Test tubes and vacutainers', 'Price per box', 'Get Quote'), S('Reagents', 'Send your list', 'Get Quote'), S('Microscope', 'Ask for the model', 'Get Quote')],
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
    premium: ['hero', 'services', 'booking', 'team', 'certifications', 'hours', 'faq', 'map', 'contact'],
    extra: () => ({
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
    premium: ['hero', 'services', 'booking', 'process', 'team', 'certifications', 'faq', 'hours', 'contact'],
    extra: () => ({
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
    premium: ['hero', 'offer', 'pricing', 'event_schedule', 'services', 'booking', 'team', 'hours', 'contact'],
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
      hoursTitle: 'Opening hours',
    }),
  },
  'labs-supplies': {
    hero: { subtitle: 'See our tests and prices, then book a time.', cta: 'See tests and prices' },
    servTitle: 'Tests and prices',
    starter: ['hero', 'services', 'certifications', 'hours', 'contact'],
    premium: ['hero', 'services', 'booking', 'certifications', 'faq', 'hours', 'map', 'contact'],
    extra: () => ({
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
  const pack: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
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
