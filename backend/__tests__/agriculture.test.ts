/**
 * Agriculture & Farming audit (note/2026-12-10-agriculture-farming-audit): the
 * item selling rules and farm details, and parity with the frontend copy.
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  ANIMALS, DECIMAL_UNITS, EXPORT_TYPES, EXPORT_UNITS, FIELD_QUOTE_TYPES, FIELD_VISIT_TYPES, INCOTERMS, UNITS, VET_TYPES,
  amountText, describeFarm, exportInput, farmQuoteMode, fieldVisitInput, fieldWorkInput, itemRules, requestTerms, vetVisitInput, visitKind,
} from '../lib/agriculture';

const day = (n: number) => new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const ON = { units: true, repeats: true, exportLots: true };

describe('item rules', () => {
  it('reads only known units and availabilities; a pre-order needs its date', () => {
    expect(itemRules({ unit: 'kg', minOrder: '5' })).toMatchObject({ unit: 'kg', minOrder: 5, availability: 'now' });
    expect(itemRules({ unit: 'barrel', minOrder: 5 })).toMatchObject({ unit: null, minOrder: null });
    expect(itemRules({ availability: 'preorder' }).availability).toBe('now');
    expect(itemRules({ availability: 'preorder', availableFrom: day(10) })).toMatchObject({ availability: 'preorder', availableFrom: day(10) });
  });
});

describe('requestTerms', () => {
  const kg = itemRules({ unit: 'kg', minOrder: 2 });
  it('takes 2 decimals for weight, whole numbers for counted units, and applies the minimum', () => {
    expect(requestTerms({ amount: 2.5 }, kg, ON)).toMatchObject({ amount: 2.5, unit: 'kg', quantity: 3 });
    expect(requestTerms({ amount: 2.555 }, kg, ON)).toMatchObject({ status: 422 });
    expect(requestTerms({ amount: 1.5 }, kg, ON)).toMatchObject({ status: 422, code: 'BELOW_MINIMUM' });
    expect(requestTerms({ amount: 2.5 }, itemRules({ unit: 'tray' }), ON)).toMatchObject({ status: 422 });
  });
  it('keeps the old whole quantity when the item has no unit or the flag is off', () => {
    expect(requestTerms({ quantity: 2 }, itemRules({}), ON)).toMatchObject({ quantity: 2, amount: null, details: null });
    expect(requestTerms({ amount: 2.5 }, kg, { ...ON, units: false })).toMatchObject({ status: 422 });
  });
  it('refuses sold out, ask-first and export lots; pre-orders are for their date or later', () => {
    expect(requestTerms({}, itemRules({ availability: 'soldout' }), ON)).toMatchObject({ status: 409, code: 'SOLD_OUT' });
    expect(requestTerms({}, itemRules({ askFirst: true }), ON)).toMatchObject({ status: 409, code: 'ASK_FIRST' });
    expect(requestTerms({}, itemRules({ exportLot: true }), ON)).toMatchObject({ status: 409, code: 'EXPORT_LOT' });
    const pre = itemRules({ unit: 'piece', availability: 'preorder', availableFrom: day(20) });
    expect(requestTerms({ amount: 50, order_day: day(5) }, pre, ON)).toMatchObject({ status: 422 });
    expect(requestTerms({ amount: 50, order_day: day(25) }, pre, ON)).toMatchObject({ details: { preorder_from: day(20), order_day: day(25) } });
  });
  it('repeats only repeatable items, from a first day, up to 12 weeks', () => {
    const milk = itemRules({ unit: 'litre', repeatable: true });
    expect(requestTerms({ amount: 2, order_day: day(1), repeat: { every: 'day', weeks: 2 } }, milk, ON)).toMatchObject({ deliveries: 14 });
    expect(requestTerms({ amount: 2, order_day: day(1), repeat: { every: 'week', weeks: 13 } }, milk, ON)).toMatchObject({ status: 422 });
    expect(requestTerms({ amount: 2, repeat: { every: 'week', weeks: 2 } }, milk, ON)).toMatchObject({ status: 422 });
    expect(requestTerms({ amount: 2, order_day: day(1), repeat: { every: 'week', weeks: 2 } }, kg, ON)).toMatchObject({ status: 422 });
  });
});

describe('farm details', () => {
  it('chooses the form by business type', () => {
    expect(visitKind('Veterinary Services')).toBe('vet');
    expect(visitKind('Soil Testing')).toBe('field');
    expect(visitKind('Vet Pharmacy')).toBeNull();
    expect(farmQuoteMode('Coffee Farm')).toBe('export');
    expect(farmQuoteMode('Farm Machinery')).toBe('field');
    expect(farmQuoteMode('Poultry Farm')).toBeNull();
  });
  it('validates vet visits, field visits, field work and export quotes', () => {
    expect(vetVisitInput({ animal: 'Cattle', animals_count: 3, problem: 'Limping', area: 'Holeta' })).toMatchObject({ details: { animals_count: 3, urgent: false } });
    expect(vetVisitInput({ animal: 'Dragons', animals_count: 3, problem: 'x', area: 'y' })).toHaveProperty('error');
    expect(fieldVisitInput({ crop: 'Wheat', hectares: '1.25' })).toMatchObject({ details: { crop: 'Wheat', hectares: 1.25, area: null } });
    expect(fieldWorkInput({ crop: 'Teff', area: 'Asella' })).toHaveProperty('error');
    expect(exportInput({ amount: 1, unit: 'container', destination_country: 'Japan', incoterm: 'FOB' })).toMatchObject({ details: { lot: null } });
    expect(exportInput({ amount: 1, unit: 'container', destination_country: 'Japan', incoterm: 'XYZ' })).toHaveProperty('error');
    expect(exportInput({ amount: 1, unit: 'container', destination_country: 'Japan' }, { lotRequired: true })).toHaveProperty('error');
  });
  it('describes an order in one line', () => {
    expect(amountText(2.5, 'kg')).toBe('2.5 kg');
    expect(amountText(3, 'tray')).toBe('3 trays');
    expect(describeFarm({ amount: 2, unit: 'litre', repeat_every: 'day', repeat_weeks: 2, deliveries: 14 })).toBe('2 litres, every day for 2 weeks (14 deliveries)');
    expect(describeFarm({ animal: 'Cattle', animals_count: 2, problem: 'Not eating', area: 'Bishoftu', urgent: true })).toBe('2 × cattle: Not eating, Bishoftu, urgent');
  });
});

describe('parity with frontend-next/lib/agriculture.ts', () => {
  const fe = fs.readFileSync(path.join(__dirname, '../../frontend-next/lib/agriculture.ts'), 'utf8');
  const list = (name: string) => {
    const m = fe.match(new RegExp(`export const ${name}[^=]*=\\s*(?:new Set\\()?\\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]) : null;
  };
  it.each([
    ['UNITS', [...UNITS]], ['DECIMAL_UNITS', [...DECIMAL_UNITS]], ['EXPORT_TYPES', [...EXPORT_TYPES]], ['EXPORT_UNITS', [...EXPORT_UNITS]],
    ['INCOTERMS', [...INCOTERMS]], ['VET_TYPES', [...VET_TYPES]], ['FIELD_VISIT_TYPES', [...FIELD_VISIT_TYPES]],
    ['FIELD_QUOTE_TYPES', [...FIELD_QUOTE_TYPES]], ['ANIMALS', [...ANIMALS]],
  ])('%s matches', (name, values) => {
    expect(list(name as string)).toEqual(values);
  });
});
