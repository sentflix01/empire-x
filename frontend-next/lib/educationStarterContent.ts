/**
 * educationStarterContent.ts
 *
 * Studio starter content for the 30 Education types: the section order real
 * kindergartens, language and driving schools, training centres, academies
 * and workshops use (audit note/2026-12-09-education-audit, F-001, F-006,
 * F-009; owner decisions 9 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "best", no pass rates, counts or
 *   years, no promised licence, certificate, score or job, no "recognised
 *   everywhere". test/businessTemplateClaims.test.ts checks every type.
 * - Prices are in birr and are samples for the owner to change.
 * - Starter samples use at most 5 free sections: next courses on the
 *   schedule (learners enrol from a row), and "Apply for a place" for
 *   schools. Premium adds Premium sections (classes with places and a
 *   waiting list, lesson booking), never Pro.
 * - Children: photos and names only with a parent's permission (F-006); the
 *   FAQ asks the owner to state their photo rule. No medical details asked.
 * - Licensed or accredited types start with "Licences & accreditation" and a
 *   number to fill in.
 * - The two shops (School Supply, Educational Toys) start as shops.
 * - Behind the flag education_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });

/** What each type lists in its starter. */
const LINES: Record<string, Line[]> = {
  // Schools & Programs
  'Kindergarten': [L('Nursery', 'Age 3, half day', '9,000 ETB / term'), L('KG 1 to KG 3', 'Ages 4 to 6, full day', '12,000 ETB / term'), L('School bus', 'Add the areas your bus covers', 'Add the fee')],
  'Special Needs': [L('First meeting with the family', 'We get to know your child and your questions', 'Please call us'), L('Small-group class', 'Add the needs you support and the group size', 'Ask for fees'), L('Parent support group', 'Add when you meet', 'Free')],
  'Religious School': [L('Weekend classes', 'Add the ages and what is taught', '1,500 ETB / month'), L('Holiday program', 'During the school break', 'Add the fee'), L('Adult classes', 'Add the days and times', 'Add the fee')],
  'Adult Literacy': [L('Reading and writing for beginners', 'Evening classes, three times a week', 'Free'), L('Everyday numbers', 'Money, measures and forms', 'Free'), L('Next level reading', 'For those who finished the beginners class', 'Free')],
  'Summer Camp': [L('Day camp, ages 6 to 12', 'Two weeks, full days, lunch included', '6,000 ETB'), L('Sports week', 'Football, athletics and swimming', '3,500 ETB'), L('Art and science week', 'Painting, crafts and simple experiments', '3,500 ETB')],
  // Tutoring & Exams
  'Exam Prep': [L('Grade 12 national exam preparation', 'Maths, physics, chemistry and English', '4,500 ETB / month'), L('Grade 8 exam preparation', 'All subjects, after school', '2,500 ETB / month'), L('Practice exams', 'Timed papers with feedback', '500 ETB')],
  'Test Prep Center': [L('IELTS preparation', 'Eight weeks, evenings', '9,000 ETB'), L('TOEFL preparation', 'Eight weeks, weekends', '9,000 ETB'), L('SAT preparation', 'Maths and reading', '10,000 ETB')],
  'Language School': [L('English for beginners', 'Eight weeks, twice a week', '3,500 ETB'), L('Conversation class', 'Speak more with confidence', '2,800 ETB'), L('Placement test', 'Find the right level before you enrol', 'Free')],
  'Online Learning': [L('Live online class', 'Join from your phone or computer', '2,000 ETB / month'), L('Recorded course', 'Watch at your own pace', '1,500 ETB'), L('One-to-one online tutoring', 'Per hour', '600 ETB')],
  'Study Abroad': [L('First advice session', 'Your options, costs and steps', '1,000 ETB'), L('University application help', 'Add the countries you advise on', 'Get Quote'), L('Visa document checklist', 'What to prepare and when', '1,500 ETB')],
  'Scholarship Info': [L('Scholarship search session', 'Which scholarships fit you', '800 ETB'), L('Application review', 'We read your application with you', '1,500 ETB'), L('Essay feedback', 'Two rounds of comments', '1,200 ETB')],
  // Vocational & Professional
  'Driving School': [L('Automobile licence course', 'Theory classes and driving lessons', '8,500 ETB'), L('Extra driving lesson', '45 minutes with an instructor', '450 ETB'), L('Refresher lessons', 'For licence holders who want practice', '700 ETB')],
  'Vocational Training': [L('Electrical installation', 'Add the course length and level', 'Add the fee'), L('Welding', 'Add the course length and level', 'Add the fee'), L('Plumbing', 'Add the course length and level', 'Add the fee')],
  'Nursing School': [L('Nursing diploma program', 'Add the length and entry requirements', 'Ask for fees'), L('First aid short course', 'Two days', '1,500 ETB'), L('Caregiver course', 'Add the length', 'Add the fee')],
  'Aviation Training': [L('Cabin crew course', 'Add the length and entry requirements', 'Add the fee'), L('Ground handling course', 'Add the length', 'Add the fee'), L('Ticketing and reservations', 'Add the length', 'Add the fee')],
  'Hospitality Training': [L('Food and beverage service', 'Add the length and practice hours', 'Add the fee'), L('Housekeeping', 'Add the length', 'Add the fee'), L('Front office', 'Reception and guest service', 'Add the fee')],
  'Computer Training': [L('Basic computer skills', 'Typing, files, email and the internet', '2,000 ETB'), L('Excel for work', 'Formulas, tables and charts', '2,500 ETB'), L('Graphic design basics', 'Add the software you teach', '3,500 ETB')],
  'Teacher Training': [L('Classroom management workshop', 'One day', '1,500 ETB'), L('Early childhood teaching', 'Add the length', 'Add the fee'), L('Teaching with technology', 'Two days', '2,000 ETB')],
  'Agri Training': [L('Poultry keeping', 'Housing, feeding and health', '1,800 ETB'), L('Vegetable growing', 'Small plots and irrigation', '1,500 ETB'), L('Beekeeping', 'Modern hives and harvesting', '1,800 ETB')],
  'Culinary School': [L('Professional cooking course', 'Add the length and practice hours', 'Add the fee'), L('Pastry and baking', 'Six weeks', '7,000 ETB'), L('Ethiopian cuisine short course', 'Two weeks', '3,500 ETB')],
  // Arts, Sports & STEM
  'Music School': [L('Trial lesson', '30 minutes, meet the teacher', '300 ETB'), L('Piano lessons', 'Weekly, 45 minutes', '2,800 ETB / month'), L('Krar or masinko lessons', 'Weekly, 45 minutes', '2,400 ETB / month')],
  'Art School': [L('Drawing for beginners', 'Six weeks', '2,500 ETB'), L('Painting class', 'Acrylic and watercolour', '3,000 ETB'), L('Weekend art club for children', 'Ages 6 to 12', '1,500 ETB / month')],
  'Sports Academy': [L('Football training, ages 8 to 14', 'Three times a week', '1,500 ETB / month'), L('Swimming lessons', 'Beginners and improvers', '2,000 ETB / month'), L('Taekwondo', 'Children and adults', '1,200 ETB / month')],
  'Photography Class': [L('Beginner photography', 'Your camera, light and composition', '3,000 ETB'), L('Phone photography', 'One day', '800 ETB'), L('Photo editing', 'Add the software you teach', '2,000 ETB')],
  'STEM Robotics': [L('Robotics club, ages 9 to 14', 'Build and program robots, weekly', '2,000 ETB / month'), L('Coding for kids', 'Scratch and simple games', '1,800 ETB / month'), L('Holiday tech camp', 'One week', '3,500 ETB')],
  // Workshops & Supplies
  'Entrepreneurship': [L('Start your business workshop', 'One day', '1,500 ETB'), L('Business plan clinic', 'Bring your plan for feedback', '1,000 ETB'), L('Mentoring session', 'One hour, one-to-one', '1,200 ETB')],
  'Public Speaking': [L('Speak with confidence workshop', 'Two evenings', '1,800 ETB'), L('One-to-one coaching', 'Per hour', '1,500 ETB'), L('Presentation practice', 'Rehearse your talk with feedback', '1,000 ETB')],
  'Parenting Workshop': [L('Positive parenting workshop', 'Two sessions', '1,200 ETB'), L('Parents of teenagers', 'One evening', '600 ETB'), L('Early years talk', 'For parents of children under 5', 'Free')],
  'School Supply': [L('Exercise books', 'Add the sizes and pack quantities', '25 ETB'), L('School bags', 'Add the sizes and colours', '650 ETB'), L('School uniforms', 'Add the schools you supply', 'Get Quote')],
  'Educational Toys': [L('Building blocks', 'Ages 3 and up', '900 ETB'), L('Puzzles', 'Add the ages they suit', '350 ETB'), L('Early reading books', 'Amharic and English', '200 ETB')],
};

interface Pack {
  hero: { subtitle: string; cta: string };
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: (type: string) => Record<string, unknown>;
}

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const licence = (what: string, issuer = 'Add who issued it') => ({ certsTitle: 'Licences & accreditation', certs: [{ name: what, issuer, number: 'Add the licence or accreditation number', year: 'Add the year' }] });
const team = (title = 'Our teachers') => ({ teamTitle: title, members: [{ name: 'Add a name', role: 'Add what they teach', bio: 'Add their training and experience in a sentence.' }] });
const booking = (title: string, desc = 'Choose a day and time. Booking for your child? You can say so on the next step.') => ({ bookingTitle: title, bookingDesc: desc, bookingBtn: title });
const ADULT_BOOKING = 'Choose a day and time. You can add a note on the next step.';
const schedule = (title = 'Next courses', item = 'Add a course name') => ({ eventsTitle: title, events: [{ title: item, date: 'Add the start date and time', price: 'Add the price, or Free', seats: '' }] });
const classes = (desc: string, title = 'Next courses') => ({ classesTitle: title, classesDesc: desc });
const PHOTO_RULE: [string, string] = ['Do you share photos of the children?', "Add your photo rule, for example: only with a parent's written permission, and never with a child's full name."];

const SUB_PACKS: Record<string, Pack> = {
  'schools-programs': {
    hero: { subtitle: 'Programs by age, the fees per term and how to apply.', cta: 'Apply for a place' },
    listTitle: 'Programs and fees',
    starter: ['hero', 'services', 'school_application', 'event_schedule', 'contact'],
    premium: ['hero', 'services', 'school_application', 'team', 'event_schedule', 'gallery', 'faq', 'contact'],
    extra: (type) => ({
      applyTitle: 'Apply for a place', applyDesc: 'Tell us about your child and when they would start. We reply to arrange a visit.',
      programs: LINES[type].filter((l) => !/bus/i.test(l.name)).map((l) => l.name).join(', '), terms: '',
      ...schedule('Open days and events', 'Add an open day or event'), ...team(),
      galleryTitle: 'Our classrooms', galleryImages: [],
      ...faq('Questions parents ask', [
        ['What ages do you take?', 'Add the ages for each program.'],
        ['What are the hours?', 'Add the start and finish times, and any after-school care.'],
        ['How are fees paid?', 'Add how and when fees are paid, and what they include.'],
        PHOTO_RULE,
      ]),
    }),
  },
  'tutoring-exams': {
    hero: { subtitle: 'See the next courses and enrol online.', cta: 'See next courses' },
    listTitle: 'Courses',
    starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'classes', 'services', 'booking', 'team', 'faq', 'contact'],
    extra: () => ({
      ...schedule(), ...classes('Places left are shown on every class. When a class is full, join the waiting list.'),
      ...booking('Book a trial lesson'), ...team(),
      ...faq('Questions', [
        ['How do I know my level?', 'Add how learners find the right class, for example a free placement test.'],
        ['How big are the classes?', 'Add your class size.'],
        ['Can I pay in instalments?', 'Add how fees are paid.'],
      ]),
    }),
  },
  'vocational-professional': {
    hero: { subtitle: 'Practical courses with the next start dates. Enrol online.', cta: 'See next courses' },
    listTitle: 'Courses',
    starter: ['hero', 'services', 'event_schedule', 'certifications', 'contact'],
    premium: ['hero', 'classes', 'services', 'certifications', 'team', 'faq', 'contact'],
    extra: () => ({
      ...schedule(), ...classes('Each course shows its start date and places left.'),
      ...licence('Add your accreditation', 'Add who issued it, for example the Education and Training Authority'), ...team('Our trainers'),
      ...faq('Questions', [
        ['What do I need to join?', 'Add the entry requirements.'],
        ['What do I receive at the end?', 'Add the certificate you give and who issues it.'],
        ['How much practice is included?', 'Add the practice hours.'],
      ]),
    }),
  },
  'arts-sports-stem': {
    hero: { subtitle: 'Lessons and clubs for children and adults. Start with a trial.', cta: 'Book a trial lesson' },
    listTitle: 'Lessons and clubs',
    starter: ['hero', 'services', 'event_schedule', 'gallery', 'contact'],
    premium: ['hero', 'classes', 'booking', 'services', 'team', 'gallery', 'faq', 'contact'],
    extra: () => ({
      ...schedule('Next classes'), ...classes('Places left are shown on every class.'),
      ...booking('Book a trial lesson'), ...team('Our teachers and coaches'),
      galleryTitle: 'In our classes', galleryImages: [],
      ...faq('Questions', [
        ['What age can my child start?', 'Add the youngest age for each class.'],
        ['What should we bring?', 'Add what learners need to bring.'],
        PHOTO_RULE,
      ]),
    }),
  },
  'workshops-supplies': {
    hero: { subtitle: 'Upcoming workshops. Sign up online.', cta: 'See upcoming workshops' },
    listTitle: 'Workshops',
    starter: ['hero', 'event_schedule', 'services', 'faq', 'contact'],
    premium: ['hero', 'classes', 'services', 'booking', 'team', 'faq', 'contact'],
    extra: () => ({
      ...schedule('Upcoming workshops'), ...classes('Places left are shown on every workshop.'),
      ...booking('Book a session'), ...team('Who leads the workshops'),
      ...faq('Questions', [['Where are the workshops held?', 'Add the place, or say if they are online.'], ['Can my organisation book a private workshop?', 'Add how groups can book.']]),
    }),
  },
};

const SHOP: Partial<Pack> = {
  hero: { subtitle: 'Everything for the school year, in one place.', cta: 'Shop now' },
  starter: ['hero', 'offer', 'items', 'faq', 'contact'],
  premium: ['hero', 'offer', 'items', 'delivery', 'payment_info', 'faq', 'contact'],
  extra: () => ({
    offerTitle: 'Add this month’s offer', offerDesc: 'For example: a back-to-school pack.', offerBtn: 'See the offer',
    deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Add an area', fee: 'Add the fee', time: 'Add the delivery days' }],
    ...faq('Questions', [['Do you deliver?', 'Add where you deliver and the fee.'], ['Do you sell to schools?', 'Add how schools can order in bulk.']]),
  }),
};

/** Advice services (Study Abroad, Scholarship Info): consultations with advisers, not courses. */
const ADVICE = (subtitle: string, ask: string, decides: string): Partial<Pack> => ({
  hero: { subtitle, cta: 'Book a consultation' },
  listTitle: 'Services and fees',
  starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
  premium: ['hero', 'services', 'booking', 'event_schedule', 'quote_request', 'team', 'faq', 'contact'],
  extra: (type) => ({
    quoteTitle: 'Ask for advice', quoteDesc: 'Tell us what you want to study, where, and when you hope to start. We reply to arrange a consultation.', quoteServices: LINES[type].map((l) => l.name).join(', '),
    ...booking('Book a consultation', ADULT_BOOKING),
    ...schedule('Information sessions', 'Add an information session'),
    ...team('Our advisers'), members: [{ name: 'Add a name', role: 'Adviser', bio: 'Add the countries or programs they advise on in a sentence.' }],
    ...faq('Questions', [
      ['How much does advice cost?', 'Add the fee for each service and when it is paid.'],
      ['What documents should I bring?', 'Add the documents to bring, for example transcripts, certificates and a passport.'],
      ['How long does the process take?', 'Add the usual steps and how long each one takes.'],
      [ask, `No: ${decides}. We help you prepare.`],
    ]),
  }),
});

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Kindergarten': {
    extra: (type) => ({ ...SUB_PACKS['schools-programs'].extra(type), ...licence('Add your licence from the education bureau') }),
  },
  'Summer Camp': {
    hero: { subtitle: 'Camp weeks with dates and places left. Parents enrol online.', cta: 'See camp weeks' },
    listTitle: 'Camp weeks',
    starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'classes', 'services', 'team', 'gallery', 'faq', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['schools-programs'].extra(type),
      ...schedule('Camp dates', 'Add a camp week'), ...classes('Each camp week shows its dates and places left. A parent enrols each child.', 'Dates and places'), ...team('Our camp leaders'),
      galleryTitle: 'At camp',
      ...faq('Questions parents ask', [
        ['What ages do you take?', 'Add the ages for each camp week.'],
        ['What are the hours?', 'Add the start and finish times each day, and who may collect a child.'],
        ['What should my child bring?', 'Add what to bring, for example a water bottle, a hat and sports clothes.'],
        ['How are fees paid?', 'Add how and when fees are paid, and what they include.'],
        PHOTO_RULE,
      ]),
    }),
  },
  'Special Needs': {
    hero: { subtitle: 'Programs for children with additional needs, how we work with families and how to apply.', cta: 'Apply for a place' },
  },
  'Adult Literacy': {
    hero: { subtitle: 'Free reading and writing classes for adults. Sign up for the next class.', cta: 'Sign up' },
    listTitle: 'Classes',
    starter: ['hero', 'services', 'event_schedule', 'faq', 'contact'],
    premium: ['hero', 'classes', 'services', 'team', 'faq', 'contact'],
    extra: () => ({
      ...schedule('Next classes'), ...classes('Free classes. Places left are shown on every class.'), ...team(),
      ...faq('Questions', [['Do I need to read already?', 'No. Add where beginners start.'], ['When are the classes?', 'Add the days and times.']]),
    }),
  },
  'Driving School': {
    hero: { subtitle: 'Licence courses and driving lessons. Book a lesson or enrol in the next course.', cta: 'Enrol' },
    starter: ['hero', 'services', 'event_schedule', 'certifications', 'contact'],
    premium: ['hero', 'services', 'classes', 'booking', 'certifications', 'team', 'faq', 'contact'],
    extra: (type) => ({
      ...SUB_PACKS['vocational-professional'].extra(type),
      ...licence('Add your driving school licence', 'Add who issued it, for example the regional transport bureau'),
      ...booking('Book a driving lesson'), ...team('Our instructors'),
      ...faq('Questions', [
        ['How long does the course take?', 'Add the number of theory classes and driving lessons.'],
        ['Who sets the test?', 'Add who sets the theory and driving tests, and what they cost.'],
        ['Can I book the same lesson time every week?', 'Yes, if we offer weekly lessons: choose it when you book.'],
      ]),
    }),
  },
  'Language School': {
    extra: (type) => ({ ...SUB_PACKS['tutoring-exams'].extra(type), ...booking('Book a placement test') }),
  },
  'Nursing School': {
    extra: (type) => ({ ...SUB_PACKS['vocational-professional'].extra(type), ...licence('Add your accreditation', 'Add who issued it, for example the Education and Training Authority or the health bureau') }),
  },
  'Music School': {
    extra: (type) => ({
      ...SUB_PACKS['arts-sports-stem'].extra(type),
      ...faq('Questions', [['Can I book the same lesson every week?', 'Yes: choose the same time every week when you book.'], ['Do I need my own instrument?', 'Add whether you lend instruments.'], PHOTO_RULE]),
    }),
  },
  'Study Abroad': ADVICE('Advice on studying abroad: your options, costs, applications and documents. Book a consultation.', 'Can you get me a place or a visa?', 'universities and embassies decide'),
  'Scholarship Info': ADVICE('Help finding scholarships and preparing your application. Book a consultation.', 'Can you get me a scholarship?', 'the scholarship provider decides'),
  'Entrepreneurship': { extra: (type) => ({ ...SUB_PACKS['workshops-supplies'].extra(type), ...booking('Book a session', ADULT_BOOKING) }) },
  'Public Speaking': { extra: (type) => ({ ...SUB_PACKS['workshops-supplies'].extra(type), ...booking('Book a session', ADULT_BOOKING) }) },
  'School Supply': SHOP,
  'Educational Toys': {
    ...SHOP,
    hero: { subtitle: 'Toys and books that help children learn.', cta: 'Shop now' },
    extra: (type) => ({ ...SHOP.extra!(type), offerDesc: 'For example: a puzzle and a picture book together for a birthday gift.' }),
  },
};

/** What the reference websites add for each sub (note/2026-12-10-reference-sites-review/comparison/06-education.md). */
const branchesOf = (title = 'Our centres', services = 'Add the classes taught here', name = 'Add the centre name') => ({
  branchesTitle: title,
  branches: [{ name, address: 'Add the address', hours: 'Add the opening hours', phone: '', services }],
});
const giftCards = (desc: string) => ({ giftTitle: 'Gift cards', giftDesc: desc });
const infoRequest = (desc: string, services: string) => ({ quoteTitle: 'Request information', quoteDesc: desc, quoteServices: services });
const trialOffer = (title: string, desc: string, btn: string) => ({ offerTitle: title, offerDesc: desc, offerBtn: btn });
const packages = (title: string, plans: Array<[string, string, string, string]>) => ({
  pricingTitle: title,
  plans: plans.map(([name, price, period, features]) => ({ name, price, period, features })),
});

/** Sections and content the reference websites show, added over the sub and type packs. */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Kindergarten': {
    premium: ['hero', 'services', 'school_application', 'booking', 'team', 'event_schedule', 'gallery', 'branches', 'faq', 'contact'],
    extra: () => ({ ...booking('Book a visit'), ...branchesOf('Our centres') }),
  },
  'Exam Prep': {
    premium: ['hero', 'classes', 'services', 'offer', 'booking', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({ ...trialOffer('Try a free first class', 'Add how a learner joins a free first class before enrolling.', 'Book a free class'), ...branchesOf() }),
  },
  'Test Prep Center': {
    premium: ['hero', 'classes', 'services', 'pricing', 'booking', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({
      ...packages('Course packages', [
        ['Self-study', '3,000 ETB', '/course', 'Practice tests, Study materials'],
        ['Class course', '9,000 ETB', '/course', 'Eight weeks of classes, Practice tests, Study materials'],
        ['One-to-one', '1,200 ETB', '/hour', 'Your own teacher, Times that suit you'],
      ]),
      ...booking('Book a free level check'), ...branchesOf(),
    }),
  },
  'Language School': {
    premium: ['hero', 'classes', 'services', 'pricing', 'offer', 'booking', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({
      ...packages('Ways to learn', [
        ['Group class', '3,500 ETB', 'for eight weeks', 'Twice a week, Small groups'],
        ['Private lessons', '800 ETB', '/hour', 'Your own teacher, Times that suit you'],
        ['Online class', '3,000 ETB', 'for eight weeks', 'Live with a teacher, Join from your phone'],
      ]),
      ...trialOffer('Try a class', 'Add how a learner joins one class before enrolling.', 'Try a class'), ...branchesOf(),
    }),
  },
  'Driving School': {
    premium: ['hero', 'services', 'pricing', 'classes', 'booking', 'certifications', 'gift_cards', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({
      ...packages('Lesson packages', [
        ['Single lesson', '450 ETB', '/lesson', '45 minutes with an instructor'],
        ['Ten lessons', '4,200 ETB', '', 'Ten lessons, Book the times that suit you'],
        ['Full licence course', '8,500 ETB', '/course', 'Theory classes, Driving lessons, Test preparation'],
      ]),
      ...giftCards('Give driving lessons as a gift. Add how gift cards are bought and used.'), ...branchesOf('Where we teach'),
    }),
  },
  'Vocational Training': {
    premium: ['hero', 'classes', 'services', 'certifications', 'quote_request', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({ ...infoRequest('Tell us which course interests you and we send you the details and next start date.', 'Electrical installation, Welding, Other course'), ...branchesOf('Our campuses') }),
  },
  'Nursing School': {
    premium: ['hero', 'classes', 'services', 'certifications', 'quote_request', 'team', 'faq', 'contact'],
    extra: () => ({ ...infoRequest('Tell us which program interests you and we send you the entry requirements and fees.', 'Nursing diploma, First aid short course, Other') }),
  },
  'Aviation Training': {
    premium: ['hero', 'classes', 'services', 'certifications', 'quote_request', 'team', 'faq', 'contact'],
    extra: () => ({ ...infoRequest('Tell us which course interests you and we send you the entry requirements and fees.', 'Cabin crew, Ground handling, Other') }),
  },
  'Computer Training': {
    premium: ['hero', 'classes', 'services', 'certifications', 'quote_request', 'branches', 'team', 'faq', 'contact'],
    extra: () => ({ ...infoRequest('Training for your staff? Tell us how many people and which course.', 'Basic computer skills, Excel for work, Other'), ...branchesOf() }),
  },
  'Teacher Training': {
    premium: ['hero', 'classes', 'services', 'certifications', 'gift_cards', 'quote_request', 'team', 'faq', 'contact'],
    extra: () => ({
      ...giftCards('Give a course as a gift. Add how gift cards are bought and used.'),
      ...infoRequest('Training for your school? Tell us how many teachers and which course.', 'Classroom management, Early childhood teaching, Other'),
    }),
  },
  'Music School': {
    premium: ['hero', 'classes', 'booking', 'services', 'gift_cards', 'branches', 'team', 'gallery', 'faq', 'contact'],
    extra: () => ({ ...giftCards('Give music lessons as a gift. Add how gift cards are bought and used.'), ...branchesOf() }),
  },
  'STEM Robotics': {
    premium: ['hero', 'classes', 'offer', 'booking', 'services', 'branches', 'team', 'gallery', 'faq', 'contact'],
    extra: () => ({ ...trialOffer('First session free', 'Add how a child joins one free session before enrolling, and the days trial sessions run.', 'Choose a time'), ...booking('Book a free trial session'), ...branchesOf() }),
  },
  'Sports Academy': {
    premium: ['hero', 'classes', 'booking', 'services', 'branches', 'team', 'gallery', 'faq', 'contact'],
    extra: () => ({ ...branchesOf('Where we train') }),
  },
  'Educational Toys': {
    premium: ['hero', 'offer', 'items', 'delivery', 'gift_cards', 'quote_request', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      ...giftCards('Give a gift card and let them choose. Add how gift cards are bought and used.'),
      ...infoRequest('Ordering for a school or kindergarten? Tell us what you need and we send you a quote.', 'Classroom sets, Books, Other'),
      ...branchesOf('Our shops', 'Add what this shop stocks', 'Add the shop name'),
    }),
  },
  'School Supply': {
    premium: ['hero', 'offer', 'items', 'delivery', 'quote_request', 'branches', 'payment_info', 'faq', 'contact'],
    extra: () => ({
      ...infoRequest('Ordering for a school? Send us your list and we send you a quote.', 'Exercise books, Uniforms, Other'),
      ...branchesOf('Our shops', 'Add what this shop stocks', 'Add the shop name'),
    }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Education')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Education types, each with its own starter content. */
export const EDUCATION_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return EDUCATION_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasEducationStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic shop wording; never carried into these samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta', 'events', 'eventsTitle'];

export function educationSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: (t) => ({ ...own.extra(t), ...(ref?.extra ? ref.extra(t) : {}) }) };
  const shop = pack.starter.includes('items');
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: shop
      ? 'Add who you are, what you sell and where to find you.'
      : 'Add who you are, who you teach and where. Add your licence or accreditation number if your school needs one.',
    ...pack.extra(typeKey),
  });
  if (shop) Object.assign(formData, { itemsTitle: 'Popular items', items: LINES[typeKey].map((l) => ({ ...l })) });
  else Object.assign(formData, { servTitle: pack.listTitle, services: LINES[typeKey].map((l) => ({ ...l })) });
  const sections = premium ? pack.premium : pack.starter;
  return { activeSections: [...new Set(sections)], formData };
}
