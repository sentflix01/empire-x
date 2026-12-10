/**
 * lib/construction.ts — Construction & Trade details (note/2026-12-10-construction-trade-audit).
 */
import {
  describeJob, equipmentDelivery, equipmentFields, guardsInput, jobQuoteMode, projectInput, solarEstimate, solarInput, visitInput, visitMode,
} from '../lib/construction';
import { riskyPhrases, topicById, topicsFor } from '../lib/contentRules';

const addisDay = (n: number) => new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

describe('modes by business type', () => {
  it('asks a home visit, a project, solar or guards of the right types only', () => {
    expect(visitMode('Plumbing & Electrical')).toBe('visit');
    expect(visitMode('Construction Company')).toBeNull();
    expect(jobQuoteMode('Construction Company')).toBe('project');
    expect(jobQuoteMode('Solar Energy')).toBe('solar');
    expect(jobQuoteMode('Security Services')).toBe('guards');
    expect(jobQuoteMode('Law Firm')).toBeNull();
  });
});

describe('home visits (F-006)', () => {
  it('needs the area and the job; the landmark is optional', () => {
    expect(visitInput({ job: 'Leaking tap' })).toHaveProperty('error');
    expect(visitInput({ area: 'Bole' })).toHaveProperty('error');
    expect(visitInput({ area: 'Bole', landmark: 'x'.repeat(201), job: 'Tap' })).toHaveProperty('error');
    expect(visitInput({ area: ' Bole ', job: 'Leaking tap', urgent: true }))
      .toEqual({ details: { area: 'Bole', landmark: null, job: 'Leaking tap', urgent: true } });
  });
  it('cleaning also asks the kind of place and 1 to 50 rooms', () => {
    expect(visitInput({ area: 'Bole', job: 'Deep clean', rooms: 51 }, 'Cleaning Services')).toHaveProperty('error');
    expect(visitInput({ area: 'Bole', job: 'Deep clean', place_kind: 'Castle' }, 'Cleaning Services')).toHaveProperty('error');
    expect(visitInput({ area: 'Bole', job: 'Deep clean', place_kind: 'Office', rooms: 4 }, 'Cleaning Services'))
      .toMatchObject({ details: { place_kind: 'Office', rooms: 4 } });
  });
});

describe('job quotes (F-002, F-007, F-009)', () => {
  it('a project needs the site; size, floors, drawings and a site visit day are checked', () => {
    expect(projectInput({})).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', size_m2: 0 })).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', floors: 101 })).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', plans: 'Napkin sketch' })).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', site_visit_date: addisDay(61) })).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', site_visit_date: addisDay(-1) })).toHaveProperty('error');
    expect(projectInput({ site_area: 'Ayat', size_m2: 250, floors: 2, plans: 'Drawings ready', site_visit_date: addisDay(5) }))
      .toEqual({ details: { site_area: 'Ayat', size_m2: 250, floors: 2, plans: 'Drawings ready', site_visit_date: addisDay(5) } });
  });
  it('solar needs at least one thing to power from the list', () => {
    expect(solarInput({ site_area: 'CMC' })).toHaveProperty('error');
    expect(solarInput({ site_area: 'CMC', loads: ['Jacuzzi'] })).toHaveProperty('error');
    expect(solarInput({ site_area: 'CMC', loads: ['Fridge'], backup_hours: 25 })).toHaveProperty('error');
    expect(solarInput({ site_area: 'CMC', loads: ['Fridge', 'Fridge', 'TV'], roof: 'Tin roof' }))
      .toEqual({ details: { site_area: 'CMC', loads: ['Fridge', 'TV'], monthly_bill: null, backup_hours: null, roof: 'Tin roof' } });
  });
  it('the solar estimate is a range that grows with the load', () => {
    const small = solarEstimate(['Lights and phones'], 4);
    const big = solarEstimate(['Whole house', 'Water pump'], 8);
    expect(small.kw[0]).toBeLessThanOrEqual(small.kw[1]);
    expect(big.kw[0]).toBeGreaterThan(small.kw[0]);
    expect(big.kwh[0]).toBeGreaterThan(small.kwh[0]);
  });
  it('guards need the kind of site, 1 to 200 guards and the shifts', () => {
    expect(guardsInput({ site_area: 'Piassa', site_kind: 'Office or shop', guards: 2 })).toHaveProperty('error');
    expect(guardsInput({ site_area: 'Piassa', site_kind: 'Office or shop', guards: 0, shifts: 'Night' })).toHaveProperty('error');
    expect(guardsInput({ site_area: 'Piassa', site_kind: 'Office or shop', guards: 2, shifts: 'Night' }))
      .toEqual({ details: { site_area: 'Piassa', site_kind: 'Office or shop', guards: 2, shifts: 'Night' } });
  });
});

describe('equipment hire (F-008)', () => {
  it('delivery to the site only when offered, with the site location', () => {
    expect(equipmentDelivery({}, false)).toEqual({ details: { deliver_to_site: false, site_location: null } });
    expect(equipmentDelivery({ deliver_to_site: true, site_location: 'Ayat' }, false)).toHaveProperty('error');
    expect(equipmentDelivery({ deliver_to_site: true }, true)).toHaveProperty('error');
    expect(equipmentDelivery({ deliver_to_site: true, site_location: 'Ayat site 3' }, true))
      .toEqual({ details: { deliver_to_site: true, site_location: 'Ayat site 3' } });
  });
  it('a minimum hire and delivery are for machines only', () => {
    expect(equipmentFields({}, false)).toEqual({});
    expect(equipmentFields({ min_days: 3 }, false)).toHaveProperty('error');
    expect(equipmentFields({ min_days: 91 }, true)).toHaveProperty('error');
    expect(equipmentFields({ delivery_offered: 'yes' }, true)).toHaveProperty('error');
    expect(equipmentFields({ min_days: 3, delivery_offered: true }, true)).toEqual({ min_days: 3, delivery_offered: true });
  });
});

describe('the summary line for the owner', () => {
  it('reads the details in plain words', () => {
    expect(describeJob(null)).toBe('');
    expect(describeJob({ area: 'Bole', landmark: 'near Edna Mall', job: 'Tap', urgent: true })).toBe('Bole, near Edna Mall · urgent · "Tap"');
    expect(describeJob({ site_area: 'Ayat', size_m2: 1200, floors: 1, plans: 'Drawings ready', site_visit_date: '2026-12-20' }))
      .toBe('Ayat · 1,200 m², 1 floor · Drawings ready · site visit 2026-12-20');
    expect(describeJob({ site_area: 'Piassa', site_kind: 'Event', guards: 3, shifts: 'Night' })).toBe('Piassa · Event · 3 guards, night');
    expect(describeJob({ with_operator: false, deliver_to_site: true, site_location: 'Ayat' })).toBe('without operator · deliver to Ayat');
    expect(describeJob({ enquiry: 'visit', unit: 'Unit A2' })).toBe('site visit for Unit A2');
  });
});

describe('the construction topic and its wording (F-012)', () => {
  it('the topic exists and the real-estate guide is on its off-plan version', () => {
    expect(topicById('construction')?.slug).toBe('construction');
    expect(topicById('real_estate')?.version).toBe(2);
  });
  it('a Construction business and a properties section bring their topics', () => {
    expect(topicsFor({ main_category: 'Construction & Trade', type: 'Plumbing & Electrical' }, [])).toContain('construction');
    expect(topicsFor({ main_category: 'Construction & Trade', type: 'Real Estate Developer' }, [{ type: 'properties' }]))
      .toEqual(expect.arrayContaining(['real_estate', 'payments']));
  });
  it('flags warranty, energy and permit promises', () => {
    expect(riskyPhrases('Lifetime warranty on every roof')).not.toHaveLength(0);
    expect(riskyPhrases('100% waterproof, guaranteed')).not.toHaveLength(0);
    expect(riskyPhrases('Never pay electricity bills again')).not.toHaveLength(0);
    expect(riskyPhrases('Building permit within 7 days')).not.toHaveLength(0);
    expect(riskyPhrases('Guaranteed returns on every unit')).not.toHaveLength(0);
    expect(riskyPhrases('We build homes in Addis Ababa')).toHaveLength(0);
  });
});
