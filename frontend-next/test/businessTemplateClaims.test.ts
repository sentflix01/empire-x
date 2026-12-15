/**
 * Business templates are copied onto a new business's public page before the
 * owner writes anything, so they must not state facts on the owner's behalf:
 * delivery times, payment methods, guarantees, years in business, deal counts,
 * opening hours or invented discounts (audit LEGAL-01; EU UCPD Art. 6, FTC Act §5).
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_CATEGORIES } from '@/lib/businessTemplates';
import { BUSINESS_LAYOUTS } from '@/lib/businessLayouts';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';

const FACTUAL_CLAIMS = [
  /nationwide|shipping|same-day|\bdispatch\b|delivery (in|within)|\d+\s*-?\s*min(ute)?s?\b.*deliver|free deliver/i,
  /pay(ment)? on delivery|cash on delivery|protected transactions|secure payment|safe checkout|mortgage/i,
  /\breturns?\b.*polic|refund|money.back|guarantee/i,
  /verified sellers|24\/7|always available|lifetime access/i,
  /\d+\+\s*(years|deals|speakers|clients|customers|users)/i,
  /\d+\s*%\s*off|today only|limited time only/i,
  /monday|saturday|\b\d{1,2}\s*(am|pm)\b/i,
  /in \d+ (days|minutes)|proven results/i,
];

/**
 * Health wording a template must never put in an owner's mouth: outcomes,
 * cures, superiority and slogans (Ministry of Health Directive 1134/2026 as
 * reported; audit note/2026-11-28-health-medical-audit H-002).
 */
const HEALTH_CLAIMS = [
  /\bcur(e|es|ed|ing)\b|\bheal(s|ed|ing)?\b|miracle|no side effects|painless|100\s*%/i,
  /\bbest\b|first choice|everyone'?s choice|number one|no\.?\s*1\b|leading|top[- ]rated|\bexpert(s|ise)?\b|world[- ]class/i,
  /better outcomes?|guaranteed|successful? rates?|results? guaranteed/i,
];

/**
 * Beauty wording a template must never put in an owner's mouth: skin
 * lightening (mercury products, Minamata Convention), weight or body results,
 * permanent or flawless results (Proclamation 1112/2019 Part 6; audit
 * note/2026-11-28-beauty-personal-care-audit F-002). Health wording applies too.
 */
const BEAUTY_CLAIMS = [
  ...HEALTH_CLAIMS,
  /whiten|lighten|brighten|bleach|fair(er)? skin|glow(ing)? skin/i,
  /lose \d+|\d+\s*kg|slimmer|burn fat|inches off|body transformation/i,
  /permanent results?|flawless|look(s)? years younger|anti[- ]?ag(e|ing)|wrinkle[- ]free/i,
];

/**
 * Food & Beverage wording a template must never put in an owner's mouth:
 * shisha (sales banned under Proclamation 1112/2019), alcohol promotion,
 * health claims about food, and the shared superiority and cure rules
 * (audit note/2026-11-29-food-beverage-audit F-003, F-008).
 */
const FOOD_CLAIMS = [
  ...HEALTH_CLAIMS,
  /shisha|hookah|nargile|water ?pipe/i,
  /happy hour|two for one|buy one,? get one|bottomless|unlimited (drinks|beer)|free (drink|beer|shot)|cheap (beer|drinks)/i,
  /detox|boosts? (your )?immun|burns? fat|superfood|weight loss/i,
];

/**
 * Hospitality & Tourism wording a template must never put in an owner's mouth:
 * star grades (given by the Ministry of Tourism), superiority, guarantees and
 * foreign-currency prices (audit note/2026-12-04-hospitality-tourism-audit F-001, F-008).
 */
const HOSPITALITY_CLAIMS = [
  /\bbest\b|first choice|number one|no\.?\s*1\b|leading|top[- ]rated|world[- ]class|luxur(y|ious)/i,
  /\b[1-7][- ]?star\b|\b(one|two|three|four|five|six|seven)[- ]star/i,
  /guaranteed|\bsafe(st)?\b(?! ?gear)|unforgettable|once in a lifetime/i,
  /\$\s*\d|\bUSD\b|\bdollars?\b|\beuros?\b/i,
];

/**
 * Professional Services wording a template must never put in an owner's
 * mouth: promised outcomes, success rates and superiority
 * (audit note/2026-12-05-professional-services-audit F-001, F-008).
 */
const PROFESSIONAL_CLAIMS = [
  /\bbest\b|first choice|number one|no\.?\s*1\b|leading|top[- ]rated|world[- ]class|expert(s|ise)?\b/i,
  /\b(win|won|winning)\b|success rate|\d{2,3}\s*%|assured|guaranteed|\bsure\b/i,
];

/**
 * Education wording a template must never put in an owner's mouth: pass or
 * success rates, promised licences, certificates, scores or jobs, recognition
 * claims and superiority (audit note/2026-12-09-education-audit F-001, F-008).
 */
const EDUCATION_CLAIMS = [
  /\bbest\b|first choice|number one|no\.?\s*1\b|leading|top[- ]rated|world[- ]class/i,
  /pass rate|success rate|\d{2,3}\s*%|guarantee|assured|\bsure\b|\d+\+/i,
  /recogni[sz]ed (everywhere|worldwide|internationally|abroad)|\baccredited\b|\bno (test|exam)\b|without (a |any )?(test|exam)/i,
];

/**
 * Transport wording a template must never put in an owner's mouth: cheapest,
 * fastest or never-late promises, duty-free or tax-free cars, licences
 * without a test, safety and insurance promises
 * (audit note/2026-12-09-transport-logistics-audit F-001, F-009).
 */
const TRANSPORT_CLAIMS = [
  /\bbest\b|cheapest|lowest price|fastest|number one|no\.?\s*1\b|leading|top[- ]rated/i,
  /never late|always on time|on[- ]time guarantee|guarantee|\d{2,3}\s*%|\d+\+|24\/7/i,
  /duty[- ]free|tax[- ]free|no (customs )?duty|without (a |any )?(test|exam)|\bno (test|exam)\b|fully insured|100% safe|safest/i,
];

function texts(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => texts(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => texts(v, out));
  return out;
}

describe('business templates', () => {
  const types = BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types));
  const all = [
    ...BUSINESS_CATEGORIES.flatMap((c) => c.templates.map((t) => ({ id: t.id, strings: texts(t.sections) }))),
    // Layouts are filled with a business type: check each layout with every type name.
    ...Object.values(BUSINESS_LAYOUTS).map((l) => ({ id: `layout:${l.id}`, strings: types.flatMap((t) => texts(l.build(t))) })),
    // Studio samples for every Business & Commerce (audit F-002, 2026-11-27),
    // Health & Medical (audit H-002) and Beauty & Personal Care type (audit F-002,
    // 2026-11-28). Other categories still share the older sample and are a follow-up.
    ...BUSINESS_TAXONOMY.filter((c) => ['Business & Commerce', 'Health & Medical', 'Beauty & Personal Care', 'Food & Beverage', 'Hospitality & Tourism', 'Professional Services', 'Education', 'Transport & Logistics'].includes(c.name)).flatMap((c) => c.subcategories.flatMap((s) => s.types).map((t) => [t, c.name] as const)).flatMap(([t, cat]) =>
      getShowroomTemplateSamples(t, cat).map((sample) => ({
        id: `studio:${cat}:${t}:${sample.id}`,
        health: cat === 'Health & Medical',
        beauty: cat === 'Beauty & Personal Care',
        food: cat === 'Food & Beverage',
        hospitality: cat === 'Hospitality & Tourism',
        professional: cat === 'Professional Services',
        education: cat === 'Education',
        transport: cat === 'Transport & Logistics',
        // Placeholder contact details are blocked at publish (findSamplePlaceholders).
        strings: texts(Object.fromEntries(Object.entries(sample.formData).filter(([k]) => !['location', 'phone', 'email', 'whatsapp', 'facebook', 'instagram', 'telegram', 'hours'].includes(k)))),
      }))),
  ];

  it('has templates to check', () => {
    expect(all.length).toBeGreaterThan(80);
  });

  it.each(all.map((t) => [t.id, t.strings] as const))('%s makes no factual promise for the owner', (_id, strings) => {
    const offending = strings.filter((s) => FACTUAL_CLAIMS.some((rx) => rx.test(s)));
    expect(offending).toEqual([]);
  });

  const health = all.filter((t) => 'health' in t && t.health);
  it('checks every Health & Medical Studio sample', () => { expect(health).toHaveLength(60); });
  it.each(health.map((t) => [t.id, t.strings] as const))('%s makes no health outcome, cure or superiority claim', (_id, strings) => {
    expect(strings.filter((s) => HEALTH_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const beauty = all.filter((t) => 'beauty' in t && t.beauty);
  it('checks every Beauty & Personal Care Studio sample', () => { expect(beauty).toHaveLength(60); });
  it.each(beauty.map((t) => [t.id, t.strings] as const))('%s makes no skin, weight or results claim', (_id, strings) => {
    expect(strings.filter((s) => BEAUTY_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const food = all.filter((t) => 'food' in t && t.food);
  it('checks every Food & Beverage Studio sample', () => { expect(food).toHaveLength(60); });
  it.each(food.map((t) => [t.id, t.strings] as const))('%s makes no shisha, alcohol-promotion or food health claim', (_id, strings) => {
    expect(strings.filter((s) => FOOD_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const hospitality = all.filter((t) => 'hospitality' in t && t.hospitality);
  it('checks every Hospitality & Tourism Studio sample', () => { expect(hospitality).toHaveLength(60); });
  it.each(hospitality.map((t) => [t.id, t.strings] as const))('%s makes no star-grade, superiority or foreign-currency claim', (_id, strings) => {
    expect(strings.filter((s) => HOSPITALITY_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const professional = all.filter((t) => 'professional' in t && t.professional);
  it('checks every Professional Services Studio sample', () => { expect(professional).toHaveLength(60); });
  it.each(professional.map((t) => [t.id, t.strings] as const))('%s promises no outcome, success rate or superiority', (_id, strings) => {
    expect(strings.filter((s) => PROFESSIONAL_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const education = all.filter((t) => 'education' in t && t.education);
  it('checks every Education Studio sample', () => { expect(education).toHaveLength(60); });
  it.each(education.map((t) => [t.id, t.strings] as const))('%s promises no pass, licence, certificate, score or job', (_id, strings) => {
    expect(strings.filter((s) => EDUCATION_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });

  const transport = all.filter((t) => 'transport' in t && t.transport);
  it('checks every Transport & Logistics Studio sample', () => { expect(transport).toHaveLength(60); });
  it.each(transport.map((t) => [t.id, t.strings] as const))('%s promises no price, speed, duty, licence or safety claim', (_id, strings) => {
    expect(strings.filter((s) => TRANSPORT_CLAIMS.some((rx) => rx.test(s)))).toEqual([]);
  });
});
