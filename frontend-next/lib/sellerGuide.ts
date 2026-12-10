/**
 * sellerGuide.ts — "Rules for your website": the plain-language guide each
 * "Before you publish" topic links to (owner decision 29 Nov 2026). Builder A.
 *
 * DRAFT, awaiting legal review: written from the category audits' research
 * (note/2026-11-2*-audit/research/market-and-rules.md), with official sources.
 * Guidance, not legal advice. When a page changes in substance, bump the
 * topic's version in lib/contentRules.ts (and the server copy) so owners
 * acknowledge it again.
 */
import { TOPICS, type TopicId } from '@/lib/contentRules';

export interface Source { label: string; url: string }
export interface GuidePage {
  topic: TopicId; slug: string; title: string; version: number;
  /** The rule in one or two plain sentences. */
  rule: string;
  mustDo: string[];
  platformDoes: string[];
  sources: Source[];
}

export const GUIDE_STATUS = 'Draft – awaiting legal review';
export const GUIDE_UPDATED = '10 December 2026';
export const NOT_LEGAL_ADVICE = 'This guide explains the rules in plain words. It is not legal advice: if you are unsure, ask a lawyer or the authority that licenses your business.';

const S = {
  p1274: { label: 'Road Transport Proclamation No. 1274/2022 (Federal Justice and Law Institute)', url: 'https://fjli.gov.et/' },
  aaHailing: { label: 'Addis Ababa: ride-hailing reserved for code-01 taxi plates (Addis Fortune, 2022)', url: 'https://addisfortune.news/city-bans-commercial-vehicles-from-taxi-hailing-services-ride-ethiopia/' },
  aaBajaj: { label: 'Addis Ababa: limits on three-wheelers (Addis Fortune)', url: 'https://addisfortune.news/addis-abeba-bans-three-wheeled-vehicles/' },
  evImport: { label: 'Vehicle import: petrol and diesel private cars restricted since 2024 (IEA policy summary)', url: 'https://www.iea.org/policies/30386' },
  p813: { label: 'Trade Competition and Consumers Protection Proclamation No. 813/2013 (prices shown, no misleading statements)', url: 'https://www.tralac.org/' },
  nbe: { label: 'National Bank of Ethiopia: foreign exchange directives (FXD/56/2018 and later)', url: 'https://nbe.gov.et/' },
  mot: { label: 'Ministry of Tourism: licences and hotel star grading', url: 'https://www.mot.gov.et/' },
  p1112: { label: 'Food and Medicine Administration Proclamation No. 1112/2019 (EFDA)', url: 'https://www.efda.gov.et/wp-content/uploads/2020/06/Food-and-Medicine-Administration-Proclamation-1112.pdf' },
  efdaAds: { label: 'EFDA guideline for control of advertising and promotion (2024)', url: 'https://www.eris.efda.gov.et/assets/pdf/2024.01.11%20Guideline%20for%20control%20of%20advertising%20and%20promotion.pdf' },
  p759: { label: 'Advertisement Proclamation No. 759/2012 (summary)', url: 'https://leap.unep.org/en/countries/et/national-legislation/advertisement-proclamation-no-7592012' },
  d1134: { label: 'The Reporter: Ministry of Health bans patient testimonials (Directive 1134/2026)', url: 'https://www.thereporterethiopia.com/50740/' },
  p1321: { label: 'Personal Data Protection Proclamation No. 1321/2024 (guide)', url: 'https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide' },
  tobacco: { label: 'Tobacco Control Laws: Ethiopia sales restrictions', url: 'https://tobaccocontrollaws.org/legislation/ethiopia/sales-restrictions' },
  alcohol: { label: 'Africanews: Ethiopia regulates sale and advertising of alcohol (2019)', url: 'https://www.africanews.com/2019/04/10/ethiopia-passes-tough-law-regulating-sale-and-advertising-of-alcohol/' },
  minamata: { label: 'UNEP: mercury in cosmetics (Minamata Convention)', url: 'https://minamataconvention.org/sites/default/files/documents/information_document/UNEP-MC-COP6-INF08-Cosmetics-Report_English.pdf' },
  ecma: { label: 'Ethiopian Capital Market Authority: licensed investment advisers (Proclamation 1248/2021)', url: 'https://ecma.gov.et/' },
  nbeInsurance: { label: 'National Bank of Ethiopia: insurance agent and broker directives (SIB/62/2026)', url: 'https://nbe.gov.et/' },
  eta: { label: 'Education and Training Authority: licensing and accreditation of private institutions (Directive 988/2024, news report)', url: 'https://addisfortune.news/private-colleges-face-reckoning-under-tough-new-standards' },
  aaFees: { label: 'Capital: parents challenge private school fee increases in Addis Ababa (2026)', url: 'https://capitalethiopia.com/2026/08/08/parents-challenge-private-school-fee-increases-in-addis-ababa/' },
  eca: { label: 'Ethiopian Construction Authority: contractor registration directive revised (Addis Fortune, 2026)', url: 'https://addisfortune.news/' },
  ecaCris: { label: 'Capital: online construction registration system (CRIS) launched (2025)', url: 'https://capitalethiopia.com/2025/10/12/digital-platform-launched-to-tackle-corruption-in-construction-sector/' },
  p1356: { label: 'Ethiopian Building Proclamation No. 1356/2024 (IEA policy summary)', url: 'https://www.iea.org/policies/30384' },
  p624: { label: 'Ethiopian Building Proclamation No. 624/2009 (summary)', url: 'https://leap.unep.org/' },
  p1357: { label: 'Capital: Real Estate Development and Marketing Proclamation No. 1357/2024, mandatory escrow (2026)', url: 'https://capitalethiopia.com/' },
  eea: { label: 'Ethiopian Energy Authority: competence certificates for electrical work (Energy Proclamation 810/2013)', url: 'https://leap.unep.org/' },
  p1156: { label: 'Labour Proclamation No. 1156/2019: safety and health at work (summary)', url: 'https://wageindicator.org/en-et' },
  p513: { label: 'Solid Waste Management Proclamation No. 513/2007 (summary)', url: 'https://ppp.worldbank.org/' },
  agreement: { label: 'Nodbusiness Service Agreement', url: '/service-agreement' },
  privacy: { label: 'Nodbusiness Privacy Policy', url: '/privacy' },
};

const PAGES: Array<Omit<GuidePage, 'slug' | 'title' | 'version'>> = [
  { topic: 'responsibility',
    rule: 'Everything on your website — words, prices, photos, offers and promises — is your statement to your customers. Nodbusiness hosts your site and gives you tools; you are responsible for what you publish and for delivering what you sell.',
    mustDo: ['Check that every fact, price and promise on your site is true and up to date.', 'Hold the licences your business needs, and keep them valid.', 'Remove anything you are asked to remove by a customer, an authority or Nodbusiness.', 'Read the guide pages for each topic your site touches before you publish.'],
    platformDoes: ['Shows you, before you publish, which topics your site touches and links each to its guide.', 'Keeps a record that you read and accepted each topic.', 'May hide content that breaks the law or the Service Agreement.'],
    sources: [S.agreement, S.privacy] },
  { topic: 'claims',
    rule: 'Advertising must not be false or misleading. Claims that you are "the best" or "No. 1", promised results, cures and guarantees need to be true and provable; in health, medicine and cosmetics many such claims are not allowed at all.',
    mustDo: ['Describe what you do, not results you cannot promise.', 'Do not call yourself "best", "No. 1" or "first choice" unless you can prove it.', 'Only offer a guarantee or "money back" you will always honour.'],
    platformDoes: ['Warns you while you type wording that is often a problem, and lists it before you publish.', 'Starter templates never put claims in your mouth.'],
    sources: [S.p759, S.efdaAds, S.p1112] },
  { topic: 'health',
    rule: 'Health businesses may not publish testimonials about treatment results, cure claims or superiority slogans (Ministry of Health Directive No. 1134/2026, as reported). Health information about patients is sensitive personal data.',
    mustDo: ['Do not publish patient stories about results or before/after treatment photos.', 'Show your licence and who issued it.', 'Never ask patients for health details through your website.'],
    platformDoes: ['Reviews on health businesses describe the service only; result wording is refused.', 'The booking form asks no health details and says so.'],
    sources: [S.d1134, S.p1321, S.efdaAds] },
  { topic: 'medical_adjacent',
    rule: 'Weight-loss, body-sculpting and cosmetic dental treatments follow the health rules: no promised weight or body results, no result testimonials.',
    mustDo: ['Do not promise kilos lost, inches off or a new smile.', 'Start with a consultation and explain the options honestly.', 'Show your licence and qualifications.'],
    platformDoes: ['Reviews describe the service only; weight-result wording is refused.', 'Templates for these types have no before & after section.'],
    sources: [S.d1134, S.efdaAds] },
  { topic: 'alcohol',
    rule: 'Alcohol advertising is restricted under Proclamation No. 1112/2019. Alcohol may be sold only to adults.',
    mustDo: ['List drinks plainly: name, size and price.', 'No happy hours, free drinks, "two for one" or discounts on alcohol.', 'Sell and deliver alcohol only to adults 18 and over; ask for ID.'],
    platformDoes: ['Adds "Alcohol is sold to adults 18 and over only" where you list alcohol.', 'Templates for alcohol businesses have no offer section.'],
    sources: [S.p1112, S.alcohol] },
  { topic: 'tobacco',
    rule: 'The sale of shisha is banned under Proclamation No. 1112/2019. Tobacco products may be sold only to adults 21 and over, and smoking is banned in public places.',
    mustDo: ['Do not offer or advertise shisha.', 'Do not advertise tobacco.'],
    platformDoes: ['There is no shisha business type; templates never mention shisha.'],
    sources: [S.p1112, S.tobacco] },
  { topic: 'cosmetics',
    rule: 'Cosmetics must be registered or notified with the Ethiopian Food and Drug Authority before they are sold. Mercury skin-lightening products are banned.',
    mustDo: ['Sell only registered products.', 'Do not advertise skin lightening, whitening or bleaching.', 'Do not promise permanent or medical results.'],
    platformDoes: ['Warns you about lightening and result wording while you type.'],
    sources: [S.p1112, S.minamata, S.efdaAds] },
  { topic: 'client_photos',
    rule: 'A photo of a client is their personal data (Proclamation No. 1321/2024). You need their permission to post it, and they can ask you to take it down.',
    mustDo: ['Ask each client before posting a photo of them, and keep their answer.', 'Remove a photo as soon as the client asks.', 'Avoid faces when you can show the work without them.'],
    platformDoes: ['Reminds you in the photo editors.'],
    sources: [S.p1321, S.privacy] },
  { topic: 'team',
    rule: 'Your team\'s photos and full names are their personal data. Show them only with their agreement.',
    mustDo: ['Ask each person before showing their photo or full name.', 'Remove them when they leave or ask.'],
    platformDoes: ['Booking staff need only a display name, such as a first name.'],
    sources: [S.p1321] },
  { topic: 'bookings',
    rule: 'When people book a time, they rely on it. Say clearly how they pay and how they cancel, and keep the times you offer.',
    mustDo: ['Keep your booking hours and closed times up to date.', 'Write your cancellation and late-arrival rule on your site.', 'Mark bookings attended or no-show honestly.'],
    platformDoes: ['Sends reminders and private booking links; never books the same place twice.'],
    sources: [S.agreement, S.p1321] },
  { topic: 'deposits',
    rule: 'A deposit is money a customer pays you to hold a time. They pay you directly; Nodbusiness never holds it.',
    mustDo: ['Say on your site when you keep a deposit and when you return it.', 'Confirm a deposit in Orders only when you have received it.', 'Return deposits you promised to return.'],
    platformDoes: ['Releases the time if you do not confirm the deposit in time, and tells the customer.'],
    sources: [S.agreement] },
  { topic: 'gift_cards',
    rule: 'A gift card or package is a promise of value. Honour the amount, the visits and the expiry date you sold.',
    mustDo: ['Say what the card or package can be used for.', 'Redeem codes honestly at the visit.', 'Honour cards you sold even if you change your prices.'],
    platformDoes: ['Issues a code only when you confirm the payment, and never lets a card be overdrawn.'],
    sources: [S.agreement] },
  { topic: 'offers',
    rule: 'An offer must be real: a real price and a real end date. A "was" price must be a price you really charged.',
    mustDo: ['Show only discounts you really give.', 'Set an end date, and end the offer when you said.'],
    platformDoes: ['Hides an offer from visitors after its last day.'],
    sources: [S.p759] },
  { topic: 'newsletter',
    rule: 'Email people only if they signed up, and let them leave (Proclamation No. 1321/2024).',
    mustDo: ['Do not add people who did not sign up.', 'Stop writing to anyone who asks.'],
    platformDoes: ['Collects sign-ups with their permission and shows them only to you.'],
    sources: [S.p1321, S.privacy] },
  { topic: 'food',
    rule: 'Food businesses need a valid licence. Labels such as "fasting" or "contains nuts" are your own statement to customers, and food must not be sold with health or cure claims.',
    mustDo: ['Keep labels accurate; if unsure, leave a label off and say "ask us".', 'Do not claim that food cures, detoxes or boosts immunity.', 'Keep your food-safety licence valid.'],
    platformDoes: ['Shows your labels as you wrote them; Nodbusiness does not check or certify them.'],
    sources: [S.p1112] },
  { topic: 'real_estate',
    rule: 'List only real properties that are available, with honest prices and conditions. Developers selling homes before they are finished (off-plan) are licensed under the Real Estate Development and Marketing Proclamation No. 1357/2024, which requires a notice before the sale and buyers\' money to be held in an escrow account; its implementing rules were still being issued in December 2026.',
    mustDo: [
      'Remove a property when it is sold or let.',
      'Say whether a price is fixed or negotiable, and what it includes (finishing, parking, VAT).',
      'Show your licence where one is required.',
      'For homes not yet finished, say the expected completion as an estimate, the payment plan, where buyers\' money is held and the title-deed status. Never promise a title-deed date or a return on investment.',
      'Give the real size in m² and say how it is measured; do not change it after the sale.',
    ],
    platformDoes: [
      'Properties are never sold through a Buy button: visitors ask a question or ask for a site visit, and you answer directly.',
      'Warns you when you type a guaranteed title deed or return, so you can check it.',
    ],
    sources: [S.p1357, S.p813, S.p759] },
  { topic: 'pharmacy',
    rule: 'Medicines are regulated by the Ethiopian Food and Drug Authority. Prescription medicines may not be sold or advertised to the public without a prescription.',
    mustDo: ['Do not list prescription-only medicines for online order.', 'Sell only registered products from a licensed pharmacy.'],
    platformDoes: ['Templates never make claims about medicines.'],
    sources: [S.p1112, S.efdaAds] },
  { topic: 'tourism',
    rule: 'Tour operators, guides and hotels are licensed by the Ministry of Tourism, which also gives hotels their star grade for a set period. Prices are in birr; only businesses the National Bank allows may take foreign currency, and only from foreign guests.',
    mustDo: [
      'Offer only the services your licence covers, and show your licence number if you have one.',
      'Claim a star grade only if the Ministry gave it to you and it is still valid; never write "5-star" as a slogan.',
      'Say whether your prices include VAT and the service charge.',
      'Show prices in birr. If you may take foreign currency, say "USD accepted from foreign guests" in your text; do not ask local guests to pay in foreign currency.',
      'Keep the departure dates, seats and rooms you publish up to date, and say how cancellations work.',
    ],
    platformDoes: [
      'Holds rooms, seats and vehicles for 48 hours while you confirm, and never lets two guests book the last one.',
      'Warns you when you type a star grade, so you can check it is yours.',
      'Never asks guests for passport or ID numbers.',
    ],
    sources: [S.mot, S.nbe, S.p759] },
  { topic: 'professions',
    rule: 'Lawyers, accountants and auditors, insurance agents and brokers, investment advisers and other licensed professionals may offer only what their licence covers. Federal advocates are licensed under Proclamation 1249/2021, accountants and auditors by the Accounting and Auditing Board of Ethiopia, insurance agents and brokers by the National Bank, and investment advisers by the Capital Market Authority. Advertising must not mislead (Proclamation 759/2012).',
    mustDo: [
      'Offer only the services your licence covers, and show the licence and its number in "Licences & certificates".',
      'Never promise an outcome: no "we win every case", "100% success rate", "visa guaranteed" or "guaranteed returns".',
      'Describe fees plainly and say what a first consultation costs.',
      'Keep what clients tell you confidential, and ask for documents and case details only after you have agreed to take the work on.',
      'Document authentication and registration is a public service: if you help clients prepare documents, do not present yourself as the authentication office.',
    ],
    platformDoes: [
      'Warns you when you type a promise of an outcome or a success rate, so you can check it.',
      'Shows a "don\'t send confidential details yet" note on legal and financial booking and quote forms.',
      'Never asks clients for ID numbers, case files or CVs: job applications take a short note and an optional link only.',
    ],
    sources: [S.p759, S.nbeInsurance, S.ecma, S.p1321] },
  { topic: 'education',
    rule: 'Schools, colleges, training centres and driving schools are licensed, and many are accredited, by the education authorities (the federal Education and Training Authority, and in Addis Ababa the city\'s education regulator) or the transport authority. A child under 16 is a minor under the data protection law (Proclamation 1321/2024): a parent or guardian must agree before you take the child\'s details. Advertising must not mislead (Proclamation 759/2012).',
    mustDo: [
      'Name only the licence or accreditation you actually hold, with its number, in "Licences & certificates"; say who issues your certificates (your own certificate, or a national one such as a COC).',
      'Never promise a pass, a score, a licence without a test, or recognition you cannot show ("recognised everywhere").',
      'Show fees clearly (per term, month or course), what they include, and how refunds work if a learner leaves.',
      'Ask a parent before posting a photo where a child can be recognised, keep their answer, and remove the photo when they ask. Avoid children\'s faces when you can.',
      'Ask for a child\'s details only from a parent or guardian, and only what you need to answer: no medical, ID or family details through the website.',
      'Keep your class sizes and dates up to date, and answer enrolments and applications promptly.',
    ],
    platformDoes: [
      'Enrolment and application forms ask a parent to confirm they may share a child\'s first name and age or date of birth, and nothing more.',
      'Counts seats from enrolments and puts learners on a waiting list when a class is full.',
      'Warns you when you type a pass or licence promise, so you can check it.',
    ],
    sources: [S.eta, S.aaFees, S.p1321, S.p759] },
  { topic: 'transport',
    rule: 'Carrying people or goods for money needs the transport licence for that service (Road Transport Proclamation 1274/2022), and in Addis Ababa rides for hire use code-01 taxi plates; some cities limit where Bajaj may work. Vehicle import duty and which cars may be imported are set by law: petrol and diesel private cars are restricted since 2024. Prices must be shown and advertising must not mislead (Proclamations 813/2013 and 759/2012). Pick-up places, addresses and flight numbers are personal data (Proclamation 1321/2024).',
    mustDo: [
      'Offer only the services your licence and plates allow, and say where you work (for example "within Addis Ababa"); show your licence number in "Licences & certificates".',
      'Keep your vehicles insured as the law requires, and say what your insurance covers for goods you carry.',
      'Say what a price is for (per trip, per km, per day, per kg, per wash) and what is extra (fuel, waiting time, tolls, a driver). Show prices in birr.',
      'For vehicles for sale, give the real year, mileage, fuel and duty status. Never call a car "duty-free" or promise to import one the law does not allow.',
      'For rentals, say the deposit, when it is returned, and that self-drive renters show a valid driving licence and ID at pick-up. Do not ask for a licence number online.',
      'Use pick-up places, addresses and parcel details only to do the job, share them only with the driver who needs them, and do not keep them longer than you need.',
      'Keep tracking numbers up to date: mark a parcel delivered only when it is.',
    ],
    platformDoes: [
      'Ride bookings ask only the pick-up and drop-off places, passengers, bags and an optional flight number; car services only the vehicle type and plate.',
      'Rental bookings ask the renter to confirm they hold a valid licence; no licence number is stored.',
      'A tracking number shows only your business name, the status and its times: not the sender, the receiver or the addresses.',
      'Warns you when you type "duty-free", "cheapest" or "never late", so you can check it.',
    ],
    sources: [S.p1274, S.aaHailing, S.aaBajaj, S.evImport, S.p813, S.p759, S.p1321] },
  { topic: 'construction',
    rule: 'Contractors are registered by the Ethiopian Construction Authority in a category (general, building, road or specialised) and a grade, renewed every year; electrical and solar work needs an Energy Authority competence certificate. Building work needs a permit from the city or woreda (Building Proclamations 624/2009 and 1356/2024). Employers must keep workers safe, including at height (Labour Proclamation 1156/2019). Collecting waste needs a permit from the city (Proclamation 513/2007). Prices must be shown and advertising must not mislead (Proclamations 813/2013 and 759/2012). Addresses and photos of a client\'s home are personal data (Proclamation 1321/2024).',
    mustDo: [
      'Show only the category, grade and licences you hold now, with the number and the date they are valid until; update them when you renew.',
      'Offer only the work your registration and certificates cover; say which areas you serve.',
      'Do not take money for building work that needs a permit before the client has the permit, and never promise a permit or its date.',
      'Give warranties in writing, with how long they last and what they cover; never "lifetime", "forever" or "never leaks".',
      'Say what a price is for (per m², per visit, per day, per system) and what is extra (materials, transport, VAT). Solar savings are estimates, not promises.',
      'Ask before posting photos of a client\'s home or project; leave out house numbers, faces and anything that shows where it is.',
      'Use a client\'s area, landmark and job details only to do the job.',
    ],
    platformDoes: [
      'Bookings for work at a client\'s place ask only the area, a landmark and what needs doing, never a full street address or photos of the home.',
      'Your licence card shows "valid until" and reminds you in Studio when the date has passed; Nodbusiness does not check or certify it.',
      'A machine hire, a property enquiry or a quote is never paid through a Buy button.',
      'Warns you when you type "lifetime warranty", "100% waterproof", "no electricity bills" or a guaranteed permit, so you can check it.',
    ],
    sources: [S.eca, S.ecaCris, S.p624, S.p1356, S.eea, S.p1156, S.p513, S.p813, S.p759, S.p1321] },
  { topic: 'payments',
    rule: 'Customers pay you directly, by transfer, on collection or on delivery. Nodbusiness never receives their money.',
    mustDo: ['Keep your payment details correct.', 'Confirm a payment in Orders only when you have it.', 'Deliver what was paid for, or return the money.'],
    platformDoes: ['Shows your payment details only to customers with an order, and the full price before they order.'],
    sources: [S.agreement] },
];

export const GUIDE: readonly GuidePage[] = PAGES.map((p) => {
  const topic = TOPICS.find((t) => t.id === p.topic)!;
  return { ...p, slug: topic.slug, title: topic.title, version: topic.version };
});

export const guideBySlug = (slug: string) => GUIDE.find((g) => g.slug === slug);
export const guideHref = (topic: TopicId) => `/guide/${TOPICS.find((t) => t.id === topic)?.slug ?? ''}`;
