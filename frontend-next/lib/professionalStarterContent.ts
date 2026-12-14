/**
 * professionalStarterContent.ts
 *
 * Studio starter content for the 30 Professional Services types: the section
 * order real law offices, accountants, agencies, consultants, recruiters and
 * planners use (audit note/2026-12-05-professional-services-audit, F-001,
 * F-006, F-009, owner decisions 5 Dec 2026). Builder A.
 *
 * Rules:
 * - No claims on the owner's behalf: no "best", no counts, years, success
 *   rates or promised outcomes (a case won, a visa, a return).
 *   test/businessTemplateClaims.test.ts checks every type.
 * - Prices are in birr and are samples for the owner to change; consultations
 *   and projects are often "Get Quote".
 * - Starter samples use at most 5 free sections; Premium may add Premium
 *   sections (booking, portfolio, process, job openings), never Pro.
 * - Licensed professions start with "Licences & certificates" and a licence
 *   number to fill in (F-009). Planners start with "Check a date" (F-006).
 * - Funeral Services uses calm wording, phone first, no prices pushed.
 * - Behind the flag professional_starter_content.
 */
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import type { CommerceSample } from '@/lib/commerceStarterContent';
import { mergePremium, type ReferenceSections } from '@/lib/starterMerge';

type Line = { name: string; desc: string; price: string };
const L = (name: string, desc: string, price: string): Line => ({ name, desc, price });

/** What each type lists in its starter. */
const LINES: Record<string, Line[]> = {
  // Legal & Compliance
  'Law Firm': [L('First consultation', '45 minutes, in person, by phone or video', '1,500 ETB'), L('Contract review', 'Add the kinds of contracts you review', 'Get Quote'), L('Court representation', 'Add the courts your licence covers', 'Get Quote')],
  'IP Lawyer': [L('Trademark search', 'Before you register a name or logo', '2,000 ETB'), L('Trademark registration', 'Add the steps you handle', 'Get Quote'), L('Copyright advice', 'For creators and businesses', '1,500 ETB')],
  'Patent Agent': [L('Patentability check', 'Is your invention new?', 'Get Quote'), L('Patent application', 'Drafting and filing', 'Get Quote'), L('Utility model filing', 'For smaller inventions', 'Get Quote')],
  'Immigration': [L('Residence permit advice', 'What you need and how long it takes', '1,200 ETB'), L('Work permit application', 'We prepare the file with you', 'Get Quote'), L('Document translation', 'For your application', 'Get Quote')],
  'Notary Public': [L('Signature witnessing', 'Bring your ID; signed in front of us', '300 ETB / document'), L('Power of attorney', 'Drafting help; signed in front of us', '800 ETB / document'), L('Certified copies', 'Copies checked against the original', 'Get Quote')],
  'Business Registration': [L('Sole trader registration', 'Name check and trade licence application', '2,500 ETB'), L('Private company (PLC) registration', 'Memorandum and articles, registration and trade licence', '8,000 ETB'), L('Licence renewal', 'Every year', '1,500 ETB / year'), L('Company amendments', 'Address, capital or members', 'Get Quote')],
  // Finance & Insurance
  'Accounting & Tax': [L('Monthly bookkeeping', 'For small businesses', '3,000 ETB'), L('Tax filing', 'Monthly VAT and annual returns', 'Get Quote'), L('Annual audit', 'By a licensed auditor', 'Get Quote')],
  'Financial Advisor': [L('Planning session', '1 hour', '2,000 ETB'), L('Business plan and loan file', 'For a bank loan application', 'Get Quote'), L('Savings plan review', 'Add what you review', '1,500 ETB')],
  'Insurance': [L('Motor insurance', 'Add the insurers you work with', 'Get Quote'), L('Property insurance', 'Home, shop or warehouse', 'Get Quote'), L('Health insurance for staff', 'For employers', 'Get Quote')],
  'Real Estate Appraisal': [L('Property valuation', 'For a bank, sale or estate', 'Get Quote'), L('Rental value report', 'For landlords', 'Get Quote'), L('Machinery valuation', 'Add what you value', 'Get Quote')],
  'Quantity Surveyor': [L('Bill of quantities', 'From your drawings', 'Get Quote'), L('Cost estimate', 'Before you build', 'Get Quote'), L('Payment certificate review', 'During construction', 'Get Quote')],
  // Creative & Marketing
  'Marketing Agency': [L('Social media management', 'Posts and replies each month', '12,000 ETB / month'), L('Campaign', 'Add what a campaign includes', 'Get Quote'), L('Photo and video shoot', 'Half day', '8,000 ETB')],
  'Printing & Design': [L('Business cards', '100 cards, two sides', '900 ETB'), L('Banner and roll-up', 'Design and print', 'Get Quote'), L('Branded T-shirts', 'Minimum order 20', 'Get Quote')],
  'Graphic Design': [L('Logo', 'Two ideas and two rounds of changes', '7,500 ETB'), L('Brand book', 'Colours, fonts and how to use the logo', 'Get Quote'), L('Social media templates', '10 templates', '4,500 ETB')],
  'Web Development': [L('Business website', 'Up to 5 pages', 'Get Quote'), L('Online shop', 'Add what is included', 'Get Quote'), L('Website care', 'Updates and backups each month', '3,500 ETB / month')],
  'Voice Over': [L('Radio advert', 'Up to 60 seconds', '3,000 ETB'), L('Video narration', 'Per finished minute', '1,500 ETB'), L('Phone menu recording', 'Add the languages you speak', 'Get Quote')],
  'Translation': [L('Document translation', 'Per page, Amharic and English', '350 ETB'), L('Certified translation', 'Per page, stamped for official use', '400 ETB'), L('Interpreting', 'Per hour, at meetings', '1,200 ETB')],
  // Engineering & IT
  'Architecture Firm': [L('Design consultation', 'At your site or our office', '2,500 ETB'), L('Building design', 'Drawings for a permit', 'Get Quote'), L('Interior design', 'Add what is included', 'Get Quote')],
  'Engineering': [L('Structural design', 'For buildings', 'Get Quote'), L('Site supervision', 'During construction', 'Get Quote'), L('Building assessment', 'Before you buy or extend', 'Get Quote')],
  'Environmental': [L('Environmental impact assessment', 'For a new project', 'Get Quote'), L('Environmental audit', 'For a running site', 'Get Quote'), L('Waste plan', 'For factories and offices', 'Get Quote')],
  'Security Consulting': [L('Security assessment', 'Of your site', 'Get Quote'), L('CCTV planning', 'Where to put cameras', 'Get Quote'), L('Staff training', 'For guards and reception', 'Get Quote')],
  'IT Support': [L('Office support plan', 'Help desk and visits each month', '6,000 ETB / month'), L('Network setup', 'Wi-Fi and cabling', 'Get Quote'), L('Computer repair', 'Per device', '800 ETB')],
  // Business Support
  'HR & Recruitment': [L('Recruitment', 'We find and shortlist candidates', 'Get Quote'), L('Payroll', 'Monthly, per employee', '250 ETB'), L('HR policies', 'Employee handbook and contracts', 'Get Quote')],
  'Virtual Assistant': [L('Email and calendar', 'Per hour', '400 ETB'), L('Monthly assistant', '20 hours a month', '7,500 ETB / month'), L('Data clean-up', 'Spreadsheets and contacts', 'Get Quote')],
  'Call Center': [L('Customer service line', 'Add your hours and languages', 'Get Quote'), L('Outbound calls', 'Surveys and reminders', 'Get Quote'), L('After-hours answering', 'Messages passed on by morning', 'Get Quote')],
  'Mailing Service': [L('Mail handling', 'We receive and forward your mail', '1,200 ETB / month'), L('Business address', 'For registration and post', '1,500 ETB / month'), L('Bulk mailing', 'Letters and flyers', 'Get Quote')],
  'Data Entry': [L('Data entry', 'Per 1,000 records', '1,000 ETB'), L('Scanning and indexing', 'Paper to digital', 'Get Quote'), L('Form processing', 'Surveys and applications', 'Get Quote')],
  // Events & Life Services
  'Event Management': [L('Corporate event', 'Launches, meetings and conferences', 'Get Quote'), L('Party planning', 'Birthdays and celebrations', 'Get Quote'), L('Day coordination', 'We run the day for you', '15,000 ETB')],
  'Wedding Planner': [L('Full wedding planning', 'From the first meeting to the day', 'Get Quote'), L('Day coordination', 'We run the day for you', '20,000 ETB'), L('Decoration', 'Add what is included', 'Get Quote')],
  'Funeral Services': [L('Funeral arrangements', 'We help with every step', 'Please call us'), L('Transport', 'Within the city and to other regions', 'Please call us'), L('Mourning tent and chairs', 'For the family home', 'Please call us')],
};

interface Pack {
  hero: { subtitle: string; cta: string };
  listTitle: string;
  starter: string[];
  premium: string[];
  extra: () => Record<string, unknown>;
}

const faq = (title: string, pairs: Array<[string, string]>) => ({ faqTitle: title, faqs: pairs.map(([question, answer]) => ({ question, answer })) });
const licence = (what: string) => ({
  certsTitle: 'Licences', certs: [{ name: what, issuer: 'Add who issued it', number: 'Add the licence number', year: 'Add the year' }],
});
const team = () => ({ teamTitle: 'Who you will work with', members: [{ name: 'Add a name', role: 'Add their role and licence', bio: 'Add their experience in a sentence.' }] });
const quote = (desc: string) => ({ quoteTitle: 'Request a quote', quoteDesc: desc });
const booking = (title: string) => ({ bookingTitle: title, bookingDesc: 'Choose a day and time, and how you would like to meet.', bookingBtn: title });
const process = (steps: Array<[string, string]>) => ({ processTitle: 'How it works', processSteps: steps.map(([title, desc]) => ({ title, desc })) });

const SUB_PACKS: Record<string, Pack> = {
  'legal-compliance': {
    hero: { subtitle: 'Book a first consultation. Tell us briefly what it is about.', cta: 'Book a consultation' },
    listTitle: 'What we help with',
    starter: ['hero', 'services', 'certifications', 'quote_request', 'contact'],
    premium: ['hero', 'services', 'booking', 'team', 'certifications', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      ...licence('Add your licence'), ...team(), ...booking('Book a consultation'),
      ...quote('Tell us what you need help with. Please keep it short: no case files or ID numbers yet.'),
      ...faq('Before you come', [
        ['What does a first consultation cost?', 'Add your consultation fee and how long it lasts.'],
        ['What should I bring?', 'Add which documents to bring to the meeting.'],
        ['How are your fees set?', 'Add how you charge: per hour, per case or a fixed fee.'],
      ]),
    }),
  },
  'finance-insurance': {
    hero: { subtitle: 'Tell us about your business, and we will send you a price.', cta: 'Request a quote' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'certifications', 'contact'],
    premium: ['hero', 'services', 'quote_request', 'certifications', 'team', 'faq', 'contact'],
    extra: () => ({
      ...licence('Add your licence'), ...team(),
      ...quote('Tell us what you need. Please do not send account numbers or financial statements yet.'),
      ...faq('Questions', [['How do you charge?', 'Add how you set your fees.'], ['Which licence do you hold?', 'Add your licence and who issued it.']]),
    }),
  },
  'creative-marketing': {
    hero: { subtitle: 'Tell us about your project: what you need, your budget and when.', cta: 'Start a project' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'gallery', 'quote_request', 'contact'],
    premium: ['hero', 'portfolio', 'services', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      galleryTitle: 'Our work', galleryImages: [],
      portTitle: 'Selected work', portfolio: [{ title: 'Add a project', desc: 'What you made and for whom', client: 'Add the client, with their permission' }],
      ...process([['Tell us about the project', 'Send a request with your budget and deadline.'], ['Get a price', 'We reply with a quote.'], ['We create', 'Add how many rounds of changes you include.']]),
      ...quote('What do you need, when, and roughly what budget?'),
      ...faq('Questions', [['How many changes are included?', 'Add how many rounds of changes you include.'], ['Who owns the files?', 'Add who owns the final files.']]),
    }),
  },
  'engineering-it': {
    hero: { subtitle: 'Tell us about your project, and we will send you a price.', cta: 'Request a quote' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'certifications', 'quote_request', 'contact'],
    premium: ['hero', 'services', 'portfolio', 'certifications', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      ...licence('Add your licence or registration'),
      portTitle: 'Projects', portfolio: [{ title: 'Add a project', desc: 'What you did', client: 'Add the client, with their permission' }],
      ...quote('Tell us about the site or system, and when you need it.'),
      ...faq('Questions', [['Do you visit the site?', 'Add whether you visit and what it costs.'], ['How do you charge?', 'Add how you set your fees.']]),
    }),
  },
  'business-support': {
    hero: { subtitle: 'Hand over the work that takes your time.', cta: 'Request a quote' },
    listTitle: 'Services',
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      ...process([['Tell us what you need', 'Send a request.'], ['Get a price', 'We reply with a quote.'], ['We start', 'Add how you begin the work.']]),
      ...quote('Tell us what you need and how much work it is.'),
      ...faq('Questions', [['How do you charge?', 'Add how you set your fees.'], ['How do you keep our information private?', 'Add how you handle your clients\' information.']]),
    }),
  },
  'events-life-services': {
    hero: { subtitle: 'Tell us the date and what you are planning.', cta: 'Check a date' },
    listTitle: 'Packages',
    starter: ['hero', 'services', 'event_request', 'gallery', 'contact'],
    premium: ['hero', 'services', 'event_request', 'portfolio', 'process', 'faq', 'contact'],
    extra: () => ({
      eventTitle: 'Check a date', eventDesc: 'Tell us the date, the kind of event and how many guests.',
      galleryTitle: 'Past events', galleryImages: [],
      portTitle: 'Past events', portfolio: [{ title: 'Add an event', desc: 'What you planned', client: 'Add the client, with their permission' }],
      ...process([['Check a date', 'Tell us the date and number of guests.'], ['Meet us', 'We plan it with you.'], ['On the day', 'We run it for you.']]),
      ...faq('Questions', [['Do you ask for a deposit?', 'Add your deposit and cancellation rule.'], ['Which suppliers do you work with?', 'Add the suppliers you work with.']]),
    }),
  },
};

/** Types whose site works differently from their subcategory. */
const TYPE_PACKS: Record<string, Partial<Pack>> = {
  'Accounting & Tax': {
    hero: { subtitle: 'Bookkeeping and tax for small businesses. Choose a monthly package or ask for a price.', cta: 'See packages' },
    starter: ['hero', 'pricing', 'services', 'certifications', 'contact'],
    premium: ['hero', 'pricing', 'services', 'quote_request', 'certifications', 'team', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['finance-insurance'].extra(), ...licence('Add your licence from the Accounting and Auditing Board'),
      pricingTitle: 'Monthly packages', plans: [
        { name: 'Small business', price: '3,000 ETB', period: '/month', features: 'Bookkeeping, Monthly VAT filing' },
        { name: 'Growing business', price: '6,500 ETB', period: '/month', features: 'Bookkeeping, VAT and payroll, Monthly report' },
      ],
    }),
  },
  'Financial Advisor': {
    hero: { subtitle: 'Book a planning session.', cta: 'Book a session' },
    premium: ['hero', 'services', 'booking', 'certifications', 'team', 'quote_request', 'faq', 'contact'],
    extra: () => ({ ...SUB_PACKS['finance-insurance'].extra(), ...booking('Book a session'), ...licence('Add your licence from the Capital Market Authority, if you advise on investments') }),
  },
  'Real Estate Appraisal': {
    hero: { subtitle: 'Tell us about the property and why you need a valuation, and we will send you a price.', cta: 'Request a quote' },
    extra: () => ({
      ...SUB_PACKS['finance-insurance'].extra(),
      ...quote('Tell us the kind of property, where it is and what the valuation is for. Please do not send title deeds yet.'),
    }),
  },
  'Insurance': {
    extra: () => ({ ...SUB_PACKS['finance-insurance'].extra(), ...licence('Add your licence from the National Bank of Ethiopia') }),
  },
  'IT Support': {
    hero: { subtitle: 'Support plans for offices, and help when something breaks.', cta: 'See plans' },
    starter: ['hero', 'pricing', 'services', 'quote_request', 'contact'],
    premium: ['hero', 'pricing', 'services', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['engineering-it'].extra(),
      pricingTitle: 'Support plans', plans: [
        { name: 'Small office', price: '6,000 ETB', period: '/month', features: 'Up to 10 computers, Phone help desk' },
        { name: 'Office plus', price: '11,000 ETB', period: '/month', features: 'Up to 25 computers, Two visits a month' },
      ],
    }),
  },
  'Marketing Agency': {
    starter: ['hero', 'services', 'pricing', 'quote_request', 'contact'],
    premium: ['hero', 'portfolio', 'services', 'pricing', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['creative-marketing'].extra(),
      pricingTitle: 'Monthly packages', plans: [
        { name: 'Social starter', price: '12,000 ETB', period: '/month', features: 'Two platforms, 12 posts a month' },
        { name: 'Social plus', price: '20,000 ETB', period: '/month', features: 'Three platforms, 20 posts a month, Monthly report' },
      ],
    }),
  },
  'HR & Recruitment': {
    hero: { subtitle: 'Employers: tell us who you need, and we will send you a price.', cta: 'Request a quote' },
    starter: ['hero', 'services', 'quote_request', 'faq', 'contact'],
    premium: ['hero', 'services', 'job_openings', 'quote_request', 'process', 'faq', 'contact'],
    extra: () => ({
      ...SUB_PACKS['business-support'].extra(),
      jobsTitle: 'Open jobs', jobs: [{ title: 'Add a job title', type: 'Full-time', desc: 'Add what the job involves and where.', salary: 'Add the salary or "negotiable"' }],
    }),
  },
  'Notary Public': {
    hero: { subtitle: 'Bring your document and your ID. Documents are signed in front of us.', cta: 'Book a visit' },
    extra: () => ({
      ...SUB_PACKS['legal-compliance'].extra(), ...booking('Book a visit'),
      ...quote('Tell us which document you need and how many copies. Please do not send ID numbers yet.'),
      ...faq('Before you come', [
        ['How much does it cost?', 'Fees are per document. Add your fee for each kind of document.'],
        ['What should I bring?', 'Bring your ID and the document. Everyone who signs must come in person.'],
        ['Can you come to us?', 'Add whether you visit homes or offices and what it costs.'],
      ]),
    }),
  },
  'Voice Over': {
    extra: () => ({
      ...SUB_PACKS['creative-marketing'].extra(),
      ...process([['Send the script', 'Tell us the length, the language and where it will play.'], ['Get a price', 'We reply with a quote.'], ['We record', 'Add how many retakes you include and how you deliver the audio.']]),
      ...faq('Questions', [['Which languages do you record in?', 'Add the languages and voices you offer.'], ['Can I ask for a retake?', 'Add how many retakes are included.']]),
    }),
  },
  'Translation': {
    extra: () => ({
      ...SUB_PACKS['creative-marketing'].extra(),
      ...process([['Send the document', 'Tell us the languages and when you need it.'], ['Get a price', 'We reply with a quote per page or per word.'], ['We translate', 'Add how the translation is checked and delivered.']]),
      ...faq('Questions', [['Which languages do you translate?', 'Add the languages you cover.'], ['Is a certified translation accepted by offices?', 'Add which offices accept your stamped translations.']]),
    }),
  },
  'Funeral Services': {
    hero: { subtitle: 'We are here to help your family. Call us at any hour.', cta: 'Call us' },
    listTitle: 'How we can help',
    starter: ['hero', 'services', 'about', 'faq', 'contact'],
    premium: ['hero', 'services', 'about', 'faq', 'map', 'contact'],
    extra: () => ({
      mapTitle: 'Where to find us',
      ...faq('Questions families ask', [
        ['What should we do first?', 'Add the first steps a family should take, and your phone number.'],
        ['Can you arrange transport to another region?', 'Add where you travel to.'],
        ['How are costs agreed?', 'Add how you agree the costs with the family.'],
      ]),
    }),
  },
};

/** What the reference websites add (note/2026-12-10-reference-sites-review/comparison/07-professional-services.md). */
const offices = (title = 'Our offices') => ({
  branchesTitle: title,
  branches: [{ name: 'Add the office name', address: 'Add the address', hours: 'Add the opening hours', phone: '', services: 'Add what this office handles' }],
});
const prices = (title: string, plans: Array<[string, string, string, string]>) => ({
  pricingTitle: title,
  plans: plans.map(([name, price, period, features]) => ({ name, price, period, features })),
});

/** Sections and content the reference websites show, added over the sub and type packs. */
const REFERENCE_PACKS: Record<string, Partial<Pack> & ReferenceSections> = {
  'Law Firm': { premium: ['hero', 'services', 'booking', 'team', 'certifications', 'branches', 'faq', 'contact'], extra: () => offices() },
  'IP Lawyer': { premium: ['hero', 'services', 'booking', 'team', 'certifications', 'branches', 'faq', 'contact'], extra: () => offices() },
  'Patent Agent': { premium: ['hero', 'services', 'booking', 'team', 'certifications', 'branches', 'faq', 'contact'], extra: () => offices() },
  'Notary Public': {
    premium: ['hero', 'services', 'pricing', 'booking', 'team', 'certifications', 'faq', 'contact'],
    extra: () => prices('Fees', [
      ['One signature', '300 ETB', '/document', 'Bring your ID, Signed in front of us'],
      ['Power of attorney', '800 ETB', '/document', 'Drafting help, Signed in front of us'],
      ['Home or office visit', '1,000 ETB', '/visit', 'We come to you, Plus the document fee'],
    ]),
  },
  'Business Registration': {
    premium: ['hero', 'services', 'pricing', 'booking', 'team', 'certifications', 'faq', 'contact'],
    extra: () => prices('Packages', [
      ['Sole trader', '2,500 ETB', '', 'Name check, Trade licence application'],
      ['Private company (PLC)', '8,000 ETB', '', 'Name check, Memorandum and articles, Registration, Trade licence application'],
      ['Yearly renewal', '1,500 ETB', '/year', 'Licence renewal, Reminders before the deadline'],
    ]),
  },
  'Financial Advisor': {
    premium: ['hero', 'services', 'booking', 'certifications', 'team', 'branches', 'faq', 'contact'],
    extra: () => offices('Find an adviser'),
  },
  'Quantity Surveyor': { premium: ['hero', 'services', 'quote_request', 'certifications', 'team', 'branches', 'faq', 'contact'], extra: () => offices() },
  'Engineering': { premium: ['hero', 'services', 'portfolio', 'certifications', 'quote_request', 'branches', 'faq', 'contact'], extra: () => offices() },
  'Translation': {
    premium: ['hero', 'portfolio', 'services', 'pricing', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => prices('Prices', [
      ['Standard', '2 ETB', '/word', 'One translator, Checked before delivery'],
      ['Certified', '400 ETB', '/page', 'Stamped for official use'],
      ['Express', '3 ETB', '/word', 'Same or next day, Add your limits'],
    ]),
  },
  'HR & Recruitment': {
    premium: ['hero', 'services', 'job_openings', 'quote_request', 'process', 'branches', 'faq', 'contact'],
    extra: () => offices(),
  },
  'Virtual Assistant': {
    premium: ['hero', 'services', 'pricing', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => prices('Monthly hours', [
      ['10 hours', '4,000 ETB', '/month', 'One assistant, Email and calendar'],
      ['20 hours', '7,500 ETB', '/month', 'One assistant, Email, calendar and research'],
      ['40 hours', '14,000 ETB', '/month', 'One assistant, Add what is included'],
    ]),
  },
  'Mailing Service': {
    premium: ['hero', 'services', 'pricing', 'process', 'quote_request', 'faq', 'contact'],
    extra: () => prices('Plans', [
      ['Address only', '1,500 ETB', '/month', 'Use our address for registration and post'],
      ['Address and mail', '2,500 ETB', '/month', 'Your address, We tell you when mail arrives, Forwarding on request'],
    ]),
  },
  'Funeral Services': {
    premium: ['hero', 'services', 'pricing', 'about', 'branches', 'faq', 'contact'],
    extra: () => ({
      ...prices('Funeral packages', [
        ['Simple funeral', 'Please call us', '', 'Add what is included'],
        ['Full funeral', 'Please call us', '', 'Add what is included'],
      ]),
      ...offices('Our funeral homes'),
    }),
  },
};

const TITLE_CASE = (v: string) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SUBCATEGORY_OF: Record<string, string> = Object.fromEntries(
  (BUSINESS_TAXONOMY.find((c) => c.name === 'Professional Services')?.subcategories ?? [])
    .flatMap((sub) => sub.types.map((t) => [t, sub.key] as const)),
);

/** The 30 Professional Services types, each with its own starter content. */
export const PROFESSIONAL_STARTER_TYPES: readonly string[] = Object.keys(LINES);

const findType = (templateName: string) => {
  const wanted = TITLE_CASE(templateName).toLowerCase();
  return PROFESSIONAL_STARTER_TYPES.find((t) => TITLE_CASE(t).toLowerCase() === wanted || t.toLowerCase() === templateName.trim().toLowerCase());
};

export function hasProfessionalStarter(templateName: string): boolean {
  return Boolean(templateName && findType(templateName));
}

/** Keys of the shared sample that hold invented claims or generic shop wording; never carried into these samples. */
const DROP = ['stats', 'statsTitle', 'plans', 'pricingTitle', 'features', 'featTitle', 'faqs', 'faqTitle', 'items', 'itemsTitle',
  'ctaTitle', 'ctaDesc', 'ctaBtn', 'services', 'servTitle', 'cta'];

export function professionalSample(templateName: string, premium: boolean, base: Record<string, unknown>): CommerceSample | null {
  const typeKey = findType(templateName);
  if (!typeKey) return null;
  const sub = SUB_PACKS[SUBCATEGORY_OF[typeKey] ?? ''];
  if (!sub) return null;
  const own: Pack = { ...sub, ...TYPE_PACKS[typeKey] };
  const ref = REFERENCE_PACKS[typeKey];
  const pack: Pack = { ...own, ...ref, premium: mergePremium(own.premium, ref), extra: () => ({ ...own.extra(), ...(ref?.extra ? ref.extra() : {}) }) };
  const formData: Record<string, unknown> = { ...base };
  for (const key of DROP) delete formData[key];
  Object.assign(formData, {
    title: typeKey,
    subtitle: pack.hero.subtitle,
    cta: pack.hero.cta,
    aboutTitle: `About ${typeKey}`,
    aboutDesc: typeKey === 'Funeral Services'
      ? 'Add who you are, the areas you serve and how families can reach you at any hour.'
      : 'Add who you are, what you do and where to find you. Add your licence number if your work needs one.',
    ...pack.extra(),
    servTitle: pack.listTitle,
    services: LINES[typeKey].map((l) => ({ ...l })),
  });
  const sections = premium ? pack.premium : pack.starter;
  return { activeSections: [...new Set(sections)], formData };
}
