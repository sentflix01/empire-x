/**
 * lib/contentRules.ts (server copy) — which legal or sensitive topics a website touches, and
 * wording to warn about while the owner types (owner decision 29 Nov 2026:
 * publishing needs an acknowledgement per topic; risky wording warns, never
 * blocks). Builder A. The guide pages for each topic are in lib/sellerGuide.ts.
 *
 * This is the server copy of frontend-next/lib/contentRules.ts; it enforces
 * the acknowledgement when a site is published; a parity test keeps the two
 * the same. Bump a topic's `version` when its guide changes in substance:
 * owners are then asked to acknowledge it again.
 */

export type TopicId =
  | 'responsibility' | 'claims' | 'health' | 'medical_adjacent' | 'alcohol' | 'tobacco' | 'cosmetics'
  | 'client_photos' | 'team' | 'bookings' | 'deposits' | 'gift_cards' | 'offers' | 'newsletter'
  | 'food' | 'real_estate' | 'pharmacy' | 'tourism' | 'professions' | 'education' | 'transport' | 'construction' | 'agriculture' | 'payments';

export interface Topic { id: TopicId; title: string; slug: string; version: number; summary: string }

/** In the order the "Before you publish" list shows them. */
export const TOPICS: readonly Topic[] = [
  { id: 'responsibility', title: 'You are responsible for your website', slug: 'your-responsibility', version: 1, summary: 'What you publish is your statement to customers. Nodbusiness hosts it; you answer for it.' },
  { id: 'claims', title: 'Honest advertising and claims', slug: 'honest-advertising', version: 1, summary: 'No false, misleading or "best" claims, no promised results.' },
  { id: 'health', title: 'Health businesses', slug: 'health-businesses', version: 1, summary: 'No treatment-result testimonials or cure claims; your licence; no health details in bookings.' },
  { id: 'medical_adjacent', title: 'Weight loss, body and cosmetic dental treatments', slug: 'body-and-weight-treatments', version: 1, summary: 'No weight or body result claims; reviews describe the service only.' },
  { id: 'alcohol', title: 'Alcohol', slug: 'alcohol', version: 1, summary: 'Sold to adults 18 and over only; no promotions or discounts on alcohol.' },
  { id: 'tobacco', title: 'Tobacco and shisha', slug: 'tobacco-and-shisha', version: 1, summary: 'Selling shisha is banned in Ethiopia; tobacco only to adults 21 and over.' },
  { id: 'cosmetics', title: 'Cosmetics and skin products', slug: 'cosmetics', version: 1, summary: 'Registered products only; never skin lightening or mercury products.' },
  { id: 'client_photos', title: 'Photos of clients', slug: 'client-photos', version: 1, summary: 'Only with the client\'s permission; remove them when asked.' },
  { id: 'team', title: 'Photos and names of your team', slug: 'team-photos', version: 1, summary: 'Ask each person before showing their photo or full name.' },
  { id: 'bookings', title: 'Bookings and cancellations', slug: 'bookings', version: 1, summary: 'Say how people pay and cancel; keep the times you offer.' },
  { id: 'deposits', title: 'Deposits', slug: 'deposits', version: 1, summary: 'Say when a deposit is kept or returned; customers pay you directly.' },
  { id: 'gift_cards', title: 'Gift cards and packages', slug: 'gift-cards', version: 1, summary: 'Honour the value and expiry you promise; say what they can be used for.' },
  { id: 'offers', title: 'Offers and discounts', slug: 'offers', version: 1, summary: 'Only real prices and real end dates.' },
  { id: 'newsletter', title: 'Newsletters and customer emails', slug: 'newsletter', version: 1, summary: 'Write only to people who signed up; let them leave.' },
  { id: 'food', title: 'Food, labels and allergens', slug: 'food', version: 1, summary: 'Labels are your statement; no health claims about food; keep your licence.' },
  { id: 'real_estate', title: 'Property listings', slug: 'property', version: 2, summary: 'Real, available properties with honest prices; your licence; off-plan sales only as the developer law allows (pre-sale notice, buyer money in escrow), never a promised title deed date or return.' },
  { id: 'pharmacy', title: 'Pharmacies and medicines', slug: 'pharmacy', version: 1, summary: 'No prescription medicines without a prescription; licensed products only.' },
  { id: 'tourism', title: 'Hotels, tours and travel', slug: 'tourism', version: 1, summary: 'Your tourism licence; only the star grade you hold now; say if VAT and service charge are included; foreign currency only where allowed.' },
  { id: 'professions', title: 'Licensed professional services', slug: 'professions', version: 1, summary: 'Offer only what your licence covers and show it; never promise an outcome (a case won, a visa, a return); keep client information confidential.' },
  { id: 'education', title: 'Schools, courses and children', slug: 'education', version: 1, summary: 'Name only the licence or accreditation you hold and who issues your certificates; a parent agrees before you take a child\'s details or post their photo; clear fees and refunds; never promise a pass or a licence.' },
  { id: 'transport', title: 'Transport, vehicles and deliveries', slug: 'transport', version: 1, summary: 'Carry people and goods only with the licences, plates and insurance you hold; honest import, duty and price claims; customers\' trip and parcel details used only for the job.' },
  { id: 'construction', title: 'Building, trades and property services', slug: 'construction', version: 1, summary: 'Show only the contractor grade and licences you hold now; building work needs a permit; warranties in writing and as long as you can honour them; safety on site; ask before posting photos of a client\'s home.' },
  { id: 'agriculture', title: 'Farm produce, animals and farm inputs', slug: 'agriculture', version: 1, summary: 'Sell only registered pesticides, seed and vet medicines and show the registration; "organic" only with a valid certificate; no promised yields, cures or results; healthy animals with honest age and weight; coffee and export rules for lots.' },
  { id: 'payments', title: 'Prices and payments', slug: 'payments', version: 1, summary: 'Customers pay you directly; confirm payments honestly and deliver what was paid for.' },
];

export const topicById = (id: string): Topic | undefined => TOPICS.find((t) => t.id === id);

/** Wording to warn about while typing: why, and which guide explains it. Warnings only, never blocking. */
export const RISKY_WORDING: ReadonlyArray<{ pattern: RegExp; topic: TopicId; reason: string }> = [
  { pattern: /\bcur(e|es|ed|ing)\b|\bheal(s|ed|ing)?\b|miracle|no side effects|painless/i, topic: 'claims', reason: 'Cure or result claims are not allowed in health and beauty advertising.' },
  { pattern: /\bguarantee(d|s)?\b|100\s*% (guaranteed|effective|safe|success|results?|satisfaction|cure)|money[- ]back|results? guaranteed|proven results/i, topic: 'claims', reason: 'Promise only what you can always deliver; guarantees must be real.' },
  { pattern: /\bbest\b(?! regards| wishes| sellers?| value| before)|\bno\.?\s*1\b|number one|first choice|top[- ]rated|world[- ]class|\bleading\b/i, topic: 'claims', reason: '"Best" or "No. 1" claims need proof; superiority claims are restricted.' },
  // Skin only: teeth whitening and hair bleaching are ordinary services.
  { pattern: /\b(skin|face|body)[- ](whiten|lighten|bleach)\w*|\b(whiten|lighten|bleach)\w* (your |the )?(skin|face|body|cream|soap|lotion|injection)|fair(er)? skin|skin tone lighter/i, topic: 'cosmetics', reason: 'Skin-lightening claims are restricted; mercury skin lighteners are banned.' },
  // Not a plain weight ("Teff flour 5 kg"): only weight-loss wording.
  { pattern: /lose \d+\s*(kg|kilo)|lose weight fast|burn fat|fat burn|slimmer|detox|boosts? (your )?immun/i, topic: 'claims', reason: 'Weight-loss and health claims about products or food are restricted.' },
  { pattern: /happy hour|two for one|buy one,? get one|bottomless|unlimited (drinks|beer)|free (drink|beer|shot)|cheap (beer|drinks)/i, topic: 'alcohol', reason: 'Alcohol may not be promoted with discounts or free drinks.' },
  // Hotel star grades are given by the Ministry of Tourism (Hospitality audit F-008).
  { pattern: /\b[1-7][- ]?star\b|\b(one|two|three|four|five|six|seven)[- ]star\b/i, topic: 'tourism', reason: 'Star grades are given by the Ministry of Tourism; claim only the grade you hold now.' },
  // Outcome promises by lawyers, immigration helpers and advisers (Professional Services audit F-008).
  { pattern: /\b(win|won|winning) (every|all|each)( of our| our)? cases?\b|never lost a case|\b\d{2,3}\s*% (success|win|approval|pass)( rate)?\b|(success|approval|win) rate of \d{2,3}\s*%|(visa|approval|returns?|profit|case) (is |are )?(assured|certain|sure)|\bsure (visa|approval|win)\b/i, topic: 'professions', reason: 'No one can promise how a case, visa or investment will turn out; describe your service and experience instead.' },
  // Exam, licence and recognition promises by schools (Education audit F-008).
  { pattern: /\b(pass|licen[cs]e|certificate|diploma)\w* (is |are )?(guaranteed|assured|certain|sure)\b|\bguaranteed (pass|band|score|grade|licen[cs]e|certificate|job)\b|\blicen[cs]e\w* (in|within) (one|two|three|\d+) (day|week)s?\b|\bno (test|exam)( needed| required)?\b|without (a |any )?(test|exam)|recogni[sz]ed (everywhere|worldwide|internationally|abroad)|\b(internationally|government|ministry)[- ]accredited\b/i, topic: 'education', reason: 'Schools may not promise a pass, a licence without a test or recognition they cannot show; name the licence or accreditation you hold and who issues your certificates.' },
  // Vehicle import and duty claims, cheapest and on-time promises (Transport & Logistics audit F-009).
  { pattern: /\bduty[- ]free\b|\b(no|without|zero) (customs |import )?(duty|duties|tax)\b|\btax[- ]free (car|vehicle|import)s?\b|\bimport(ed)? (any|every) (car|vehicle)\b|\b(petrol|diesel|fuel) (car|vehicle)s? (imported )?to order\b/i, topic: 'transport', reason: 'Import duty, tax and which vehicles may be imported are set by law (petrol and diesel imports are restricted since 2024); say only what applies to the vehicle you sell.' },
  { pattern: /\b(driving )?licen[cs]e without (a |the )?(test|exam)\b|\bno (driving )?(test|exam) (needed|required)\b|\b(guaranteed|100%) (driving )?(licen[cs]e|pass)\b/i, topic: 'transport', reason: 'A driving licence is issued only after the official tests; you may help with the paperwork and training, not promise the licence.' },
  // Warranty, waterproofing, energy-saving and permit promises by builders and trades (Construction & Trade audit F-012).
  { pattern: /\b(lifetime|life-long|lifelong|forever|permanent|unlimited) (warranty|guarantee)\b|\b(warranty|guarantee)d? (for life|forever)\b|\b100\s*% (waterproof|leak[- ]?proof|leak[- ]?free)\b|\b(never|will not|won't) (leak|crack|rust)\b|\bwaterproof forever\b/i, topic: 'construction', reason: 'A warranty must say how long it lasts and what it covers, in writing; "forever" or "never leaks" cannot be promised.' },
  { pattern: /\bnever pay (an? |for )?(electricity|power|EEU) bills?( again)?\b|\b(no|zero) (more )?(electricity|power) bills?\b|\bfree (electricity|power) (forever|for life)\b/i, topic: 'construction', reason: 'Savings from solar depend on the system size and how much power is used; give an estimate, not a promise.' },
  { pattern: /\b(building )?permits? (in|within) (one|two|three|\d+) (day|week)s?\b|\b(permit|approval)s? (is |are )?(guaranteed|assured|certain)\b|\btitle deeds? (is |are )?(guaranteed|assured|by \w+)\b|\bguaranteed (title|rental income|returns?)\b/i, topic: 'construction', reason: 'Building permits and title deeds are issued by the authorities; you may help with the application, not promise the result or the date.' },
  // Organic, yield, pest-control and animal-health promises (Agriculture & Farming audit F-013).
  { pattern: /\b100\s*% (organic|natural|chemical[- ]free|pure)\b|\b(no|zero|free of|without) (any )?(chemicals?|pesticides?)( ever)?\b|\bcertified organic\b/i, topic: 'agriculture', reason: '"Organic" and "no chemicals" need a valid organic certificate for that product; name the certificate and its body, or describe how you farm.' },
  { pattern: /\b(double|triple|doubles|triples|doubling|tripling) (your |the )?(yield|harvest|production|milk|eggs)\b|\b(guaranteed|sure|assured) (yield|harvest|crop|profit)\b|\b\d{2,3}\s*% (more|higher) (yield|harvest|milk|eggs)\b|\blays? every day\b|\b(yield|harvest)s? (is |are )?(guaranteed|assured)\b/i, topic: 'agriculture', reason: 'Yields depend on the soil, rain and care; give results from trials with their conditions, not a promise.' },
  { pattern: /\bkills? (all|every|100\s*% of) (pests?|insects?|weeds?|diseases?)\b|\b(safe|harmless) for (everyone|everybody|all|people|humans|children)\b|\bno side[- ]effects?\b|\bcures? (all|every|any) (cattle |animal |poultry |livestock )?(diseases?|illness(es)?)\b/i, topic: 'agriculture', reason: 'Pesticides and vet medicines may claim only what their registration and label allow; tell buyers to read the label and follow the safety instructions.' },
  { pattern: /\bcheapest\b|\blowest prices? (in|of) (town|the city|addis|ethiopia|the country)\b|\b(always|never) late\b|\bon[- ]time,? (every time|guaranteed)\b|\bfastest\b/i, topic: 'claims', reason: '"Cheapest", "fastest" or "never late" claims need proof; say what you offer instead.' },
  { pattern: /shisha|hookah|nargile|water ?pipe/i, topic: 'tobacco', reason: 'Selling shisha is banned in Ethiopia (Proclamation 1112/2019).' },
];

export interface RiskyHit { phrase: string; topic: TopicId; reason: string }

/** Risky phrases in one text (the first match per rule). */
export function riskyPhrases(text: unknown): RiskyHit[] {
  if (typeof text !== 'string' || !text.trim()) return [];
  const hits: RiskyHit[] = [];
  for (const rule of RISKY_WORDING) {
    const m = rule.pattern.exec(text);
    if (m) hits.push({ phrase: m[0], topic: rule.topic, reason: rule.reason });
  }
  return hits;
}

const ALCOHOL_TYPES = new Set(['Craft Brewery', 'Tej & Traditional', 'Beverage Distributor']);
const MEDICAL_ADJACENT = new Set(['Weight Loss', 'Body Sculpting', 'Cosmetic Dentistry']);
const COSMETICS_TYPES = new Set(['Cosmetics Store', 'Skin Care', 'Herbal Beauty', 'Natural Soap', 'Beauty Box', 'Permanent Makeup']);
const REAL_ESTATE_TYPES = new Set(['Real Estate Agency', 'Real Estate Developer']);
const PHARMACY_TYPES = new Set(['Pharmacy & Drugstore']);
/** Education types that teach or care for people (not School Supply or Educational Toys shops). */
export const EDUCATION_SHOPS = new Set(['School Supply', 'Educational Toys']);
/** Professions that need a licence or registration to practise (Professional Services audit F-008). */
export const LICENSED_PROFESSIONS = new Set(['Law Firm', 'IP Lawyer', 'Patent Agent', 'Immigration', 'Notary Public', 'Business Registration',
  'Accounting & Tax', 'Financial Advisor', 'Insurance', 'Real Estate Appraisal', 'Quantity Surveyor', 'Architecture Firm', 'Engineering']);
/** Legal and financial types: enquiry forms say not to send confidential details yet (owner decision 5 Dec 2026). */
export const CONFIDENTIAL_TYPES = new Set(['Law Firm', 'IP Lawyer', 'Patent Agent', 'Immigration', 'Notary Public', 'Business Registration',
  'Accounting & Tax', 'Financial Advisor', 'Insurance']);

function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}

export interface BusinessFacts { main_category?: string | null; type?: string | null }

/** The topics a website touches, from its business and its sections. Always includes "responsibility". */
export function topicsFor(business: BusinessFacts, sections: ReadonlyArray<Record<string, unknown>>): TopicId[] {
  const found = new Set<TopicId>(['responsibility']);
  const type = business.type ?? '';
  const cat = business.main_category ?? '';
  if (cat === 'Health & Medical') found.add('health');
  if (MEDICAL_ADJACENT.has(type)) found.add('medical_adjacent');
  if (ALCOHOL_TYPES.has(type)) found.add('alcohol');
  if (COSMETICS_TYPES.has(type) || (cat === 'Beauty & Personal Care' && /product|skin|soap|herbal/i.test(type))) found.add('cosmetics');
  if (cat === 'Food & Beverage') found.add('food');
  if (REAL_ESTATE_TYPES.has(type)) found.add('real_estate');
  if (PHARMACY_TYPES.has(type)) found.add('pharmacy');
  if (cat === 'Hospitality & Tourism') found.add('tourism');
  if (LICENSED_PROFESSIONS.has(type)) found.add('professions');
  if (cat === 'Education' && !EDUCATION_SHOPS.has(type)) found.add('education');
  if (cat === 'Transport & Logistics') found.add('transport');
  if (cat === 'Construction & Trade') found.add('construction');
  if (cat === 'Agriculture & Farming') found.add('agriculture');
  for (const s of sections) {
    switch (s?.type) {
      case 'gallery': case 'before_after': found.add('client_photos'); break;
      case 'team': found.add('team'); break;
      case 'booking': case 'rooms': case 'event_request': found.add('bookings'); break;
      case 'quote_request': case 'payment_plan': found.add('payments'); break;
      case 'school_application': found.add('education'); break;
      case 'vehicles_for_sale': found.add('transport'); found.add('payments'); break;
      case 'parcel_tracking': found.add('transport'); break;
      case 'properties': found.add('real_estate'); found.add('payments'); break;
      case 'animals': found.add('agriculture'); found.add('payments'); break;
      case 'classes': found.add('education'); found.add('payments'); break;
      case 'tours': case 'rentals': found.add('bookings'); found.add('payments'); break;
      case 'gift_cards': found.add('gift_cards'); break;
      case 'offer': case 'countdown': found.add('offers'); break;
      case 'newsletter': found.add('newsletter'); break;
      case 'menu': case 'catering': found.add('food'); found.add('payments'); break;
      case 'payment_info': case 'items': case 'inventory_catalog': case 'delivery': found.add('payments'); break;
      default: break;
    }
    if (s?.type === 'menu' && Array.isArray(s.dishes) && (s.dishes as Array<Record<string, unknown>>).some((d) => Array.isArray(d?.tags) && (d.tags as unknown[]).includes('Alcohol 18+'))) found.add('alcohol');
  }
  for (const text of allStrings(sections)) for (const hit of riskyPhrases(text)) found.add(hit.topic);
  return TOPICS.map((t) => t.id).filter((id) => found.has(id));
}
