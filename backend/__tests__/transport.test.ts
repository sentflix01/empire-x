/**
 * lib/transport.ts — Transport & Logistics details (note/2026-12-09-transport-logistics-audit).
 */
import {
  bookingMode, describeTransport, moveInput, newTrackingRef, normaliseRef, parcelInput, quoteMode, REF_RE, rentalChoice, rentalFields, tripInput, vehicleInput,
} from '../lib/transport';
import { riskyPhrases, topicsFor } from '../lib/contentRules';

describe('modes by business type', () => {
  it('asks trips, vehicles, parcels and moves of the right types only', () => {
    expect(bookingMode('Airport Shuttle')).toBe('trip');
    expect(bookingMode('Car Wash')).toBe('vehicle');
    expect(bookingMode('Car Rental')).toBeNull();
    expect(bookingMode('Hair Salon')).toBeNull();
    expect(quoteMode('Courier Service')).toBe('parcel');
    expect(quoteMode('Moving Service')).toBe('move');
    expect(quoteMode('Law Firm')).toBeNull();
  });
});

describe('inputs', () => {
  it('a trip needs both places and 1 to 60 passengers; the flight is normalised', () => {
    expect(tripInput({ pickup: 'A', dropoff: 'B' })).toEqual({ error: 'Passengers must be 1 to 60' });
    expect(tripInput({ pickup: 'A', dropoff: 'B', passengers: 61 })).toHaveProperty('error');
    expect(tripInput({ pickup: 'A', dropoff: 'B', passengers: 2, flight: 'ET 302' })).toEqual({ details: { pickup: 'A', dropoff: 'B', passengers: 2, bags: 0, flight: 'ET 302' } });
    expect(tripInput({ pickup: 'x'.repeat(201), dropoff: 'B', passengers: 1 })).toHaveProperty('error');
  });
  it('a vehicle is optional but checked', () => {
    expect(vehicleInput({})).toEqual({ details: { vehicle_type: null, plate: null } });
    expect(vehicleInput({ vehicle_type: 'Tank' })).toHaveProperty('error');
  });
  it('a parcel needs from and to; weight is positive', () => {
    expect(parcelInput({ from_place: 'A' })).toHaveProperty('error');
    expect(parcelInput({ from_place: 'A', to_place: 'B', weight_kg: -1 })).toHaveProperty('error');
    expect(parcelInput({ from_place: 'A', to_place: 'B' })).toEqual({ details: { from_place: 'A', to_place: 'B', weight_kg: null, size: null } });
  });
  it('a move needs a home size from the list', () => {
    expect(moveInput({ from_place: 'A', to_place: 'B', home_size: 'Castle' })).toHaveProperty('error');
    expect(moveInput({ from_place: 'A', to_place: 'B', home_size: 'Office', floor_from: 61 })).toHaveProperty('error');
  });
});

describe('rentals', () => {
  const car = { self_drive: true, driver_price_per_day: 1500, deposit_amount: null, licence_required: true };
  it('self-drive needs a licence confirmation; never a licence number', () => {
    expect(rentalChoice({ with_driver: false }, car)).toHaveProperty('error');
    const ok = rentalChoice({ with_driver: false, licence_confirmed: true, licence_number: '123' }, car);
    expect(ok).toEqual({ withDriver: false, details: { with_driver: false, licence_confirmed: true, deposit: null } });
  });
  it('a driver only when offered; a driver-only car defaults to the driver', () => {
    expect(rentalChoice({ with_driver: true }, { ...car, driver_price_per_day: null })).toHaveProperty('error');
    expect(rentalChoice({}, { ...car, self_drive: false })).toMatchObject({ withDriver: true });
  });
  it('options are for vehicles only', () => {
    expect(rentalFields({ deposit_amount: 10 }, false)).toHaveProperty('error');
    expect(rentalFields({ deposit_amount: '', licence_required: true }, true)).toEqual({ deposit_amount: null, licence_required: true });
  });
});

describe('tracking numbers', () => {
  it('10 characters without 0, O, 1 or I, typed in any form', () => {
    for (let i = 0; i < 50; i += 1) expect(newTrackingRef((n) => require('crypto').randomBytes(n))).toMatch(REF_RE);
    expect(normaliseRef(' abcde-fghjk ')).toBe('ABCDEFGHJK');
    expect(REF_RE.test('ABCDEFGHI0')).toBe(false);
  });
});

describe('summary and rules', () => {
  it('summarises a trip and a move for the owner', () => {
    expect(describeTransport({ pickup: 'Bole', dropoff: 'CMC', passengers: 2, bags: 1, flight: 'ET 302' })).toBe('Bole → CMC · 2 passengers, 1 bag · flight ET 302');
    expect(describeTransport({ from_place: 'A', to_place: 'B', home_size: '2 rooms', floor_from: 3, floor_to: 0, lift_from: false, lift_to: false }))
      .toBe('A → B · 2 rooms · floor 3 no lift → ground floor');
  });
  it('Transport sites get the transport topic; import and cheapest claims warn', () => {
    expect(topicsFor({ main_category: 'Transport & Logistics', type: 'Taxi Service' }, [])).toContain('transport');
    expect(riskyPhrases('Duty-free cars for everyone').map((h) => h.topic)).toContain('transport');
    expect(riskyPhrases('Cheapest tyres in Ethiopia').map((h) => h.topic)).toContain('claims');
    expect(riskyPhrases('Diesel cars imported to order').map((h) => h.topic)).toContain('transport');
    expect(riskyPhrases('Tyres from 9,800 ETB, fitting included')).toEqual([]);
  });
});
