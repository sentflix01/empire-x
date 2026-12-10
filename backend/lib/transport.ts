/**
 * lib/transport.ts — Transport & Logistics details on bookings, quotes, rentals
 * and vehicle enquiries (note/2026-12-09-transport-logistics-audit, owner
 * decisions 10 Dec 2026). Builder A.
 *
 * Which details are asked depends on the business type, decided here on the
 * server (the page only shows the fields). All of them are stored together in
 * orders.transport_details (migrate101) and shown to the owner in Orders and to
 * the customer through their private order link. The groups match
 * frontend-next/lib/transport.ts (parity test).
 *
 * Personal data kept to what the job needs (Proclamation 1321/2024): places,
 * a flight number and a plate, never a driving-licence number (renters only
 * confirm they hold a valid licence; the card is checked at pick-up).
 */

/** Passenger trips: pick-up, drop-off, passengers, bags and an optional flight number (F-002). */
export const TRIP_TYPES = new Set(['Taxi Service', 'Bajaj Service', 'School Bus', 'Airport Shuttle', 'Tour Charter']);
/** Work on a customer's vehicle: the vehicle type and plate are asked, both optional (F-006). */
export const VEHICLE_SERVICE_TYPES = new Set(['Car Wash', 'Auto Body Repair', 'Tire Shop', 'Auto Glass', 'Car Battery', 'Motorcycle Parts', 'Roadside Help', 'Vehicle Tracking']);
/** Goods carried from one place to another: from, to, weight and size on a quote (F-003). */
export const PARCEL_TYPES = new Set(['Courier Service', 'Courier Franchise', 'Air Cargo', 'Boat Transport', 'Fuel Transport', 'Livestock Transport', 'Refrigerated Transport', 'Port Handling']);
/** House and office moves: from, to, home size, floors and lifts on a quote (F-003). */
export const MOVE_TYPES = new Set(['Moving Service']);
/** Roadside help: services say "Call" and the hero can dial (F-007). */
export const CALL_FIRST_TYPES = new Set(['Roadside Help']);

export const HOME_SIZES = ['Studio or 1 room', '2 rooms', '3 rooms', '4 or more rooms', 'Office', 'A few items'] as const;
export const VEHICLE_KINDS = ['Car', 'SUV or pick-up', 'Minibus or van', 'Truck', 'Motorcycle', 'Bajaj'] as const;
export const ENQUIRY_KINDS = ['question', 'viewing'] as const;
/** Vehicle enquiries that get no answer close after this many days. */
export const ENQUIRY_OPEN_DAYS = 14;

export type TransportMode = 'trip' | 'vehicle' | 'parcel' | 'move' | null;
export const bookingMode = (type?: string | null): 'trip' | 'vehicle' | null =>
  TRIP_TYPES.has(type ?? '') ? 'trip' : VEHICLE_SERVICE_TYPES.has(type ?? '') ? 'vehicle' : null;
export const quoteMode = (type?: string | null): 'parcel' | 'move' | null =>
  PARCEL_TYPES.has(type ?? '') ? 'parcel' : MOVE_TYPES.has(type ?? '') ? 'move' : null;

type Body = Record<string, unknown>;
export type Details = Record<string, string | number | boolean | null>;
type Result = { details: Details } | { error: string };

function str(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > max ? undefined : t;
}
function int(v: unknown, min: number, max: number): number | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

/** Pick-up, drop-off, passengers, bags and flight for a ride (required: both places and passengers). */
export function tripInput(body: Body): Result {
  const pickup = str(body.pickup, 200);
  const dropoff = str(body.dropoff, 200);
  if (pickup === undefined || !pickup) return { error: 'Enter where to pick you up (up to 200 characters)' };
  if (dropoff === undefined || !dropoff) return { error: 'Enter where you are going (up to 200 characters)' };
  const passengers = int(body.passengers, 1, 60);
  if (passengers === undefined || passengers === null) return { error: 'Passengers must be 1 to 60' };
  const bags = int(body.bags, 0, 60);
  if (bags === undefined) return { error: 'Bags must be 0 to 60' };
  const rawFlight = str(body.flight, 10);
  if (rawFlight === undefined) return { error: 'Enter a flight number like ET 302' };
  const flight = rawFlight ? rawFlight.toUpperCase().replace(/\s+/g, ' ') : null;
  if (flight && !/^[A-Z0-9]{2} ?\d{1,4}[A-Z]?$/.test(flight)) return { error: 'Enter a flight number like ET 302' };
  return { details: { pickup, dropoff, passengers, bags: bags ?? 0, flight } };
}

/** The customer's vehicle for a wash, repair or tyre fitting: both optional. */
export function vehicleInput(body: Body): Result {
  const kind = body.vehicle_type === undefined || body.vehicle_type === null || body.vehicle_type === '' ? null
    : (VEHICLE_KINDS as readonly string[]).find((k) => k === body.vehicle_type) ?? undefined;
  if (kind === undefined) return { error: 'Choose the vehicle type from the list' };
  const plate = str(body.plate, 15);
  if (plate === undefined) return { error: 'The plate can be up to 15 characters' };
  return { details: { vehicle_type: kind, plate: plate ? plate.toUpperCase() : null } };
}

/** From, to, weight and size of a parcel or load. */
export function parcelInput(body: Body): Result {
  const from = str(body.from_place, 200);
  const to = str(body.to_place, 200);
  if (from === undefined || !from) return { error: 'Enter where we collect it (up to 200 characters)' };
  if (to === undefined || !to) return { error: 'Enter where it goes (up to 200 characters)' };
  let weight: number | null = null;
  if (body.weight_kg !== undefined && body.weight_kg !== null && body.weight_kg !== '') {
    const w = Number(body.weight_kg);
    if (!Number.isFinite(w) || w <= 0 || w > 100_000) return { error: 'Weight must be more than 0 and up to 100,000 kg' };
    weight = Math.round(w * 10) / 10;
  }
  const size = str(body.size, 80);
  if (size === undefined) return { error: 'Size can be up to 80 characters' };
  return { details: { from_place: from, to_place: to, weight_kg: weight, size } };
}

/** From, to, home size, floors and lifts of a move. */
export function moveInput(body: Body): Result {
  const from = str(body.from_place, 200);
  const to = str(body.to_place, 200);
  if (from === undefined || !from) return { error: 'Enter where you move from (up to 200 characters)' };
  if (to === undefined || !to) return { error: 'Enter where you move to (up to 200 characters)' };
  const home = (HOME_SIZES as readonly string[]).find((h) => h === body.home_size);
  if (!home) return { error: 'Choose what you are moving from the list' };
  const floorFrom = int(body.floor_from, 0, 60);
  const floorTo = int(body.floor_to, 0, 60);
  if (floorFrom === undefined || floorTo === undefined) return { error: 'Floors must be 0 (ground) to 60' };
  const flag = (v: unknown) => v === true || v === 'true';
  return { details: { from_place: from, to_place: to, home_size: home, floor_from: floorFrom, floor_to: floorTo, lift_from: flag(body.lift_from), lift_to: flag(body.lift_to) } };
}

/** Rental options a vehicle offers (room_types columns from migrate101). */
export interface RentalOptions { self_drive: boolean; driver_price_per_day: number | null; deposit_amount: number | null; licence_required: boolean }

/** With a driver or self-drive, and for self-drive with a licence rule, the renter's confirmation. */
export function rentalChoice(body: Body, car: RentalOptions): { withDriver: boolean; details: Details } | { error: string } {
  const offersDriver = car.driver_price_per_day !== null;
  let withDriver: boolean;
  if (body.with_driver === undefined || body.with_driver === null) withDriver = !car.self_drive;
  else if (typeof body.with_driver === 'boolean') withDriver = body.with_driver;
  else return { error: 'Choose self-drive or with a driver' };
  if (withDriver && !offersDriver) return { error: 'This vehicle is self-drive only' };
  if (!withDriver && !car.self_drive) return { error: 'This vehicle comes with a driver' };
  const licence = body.licence_confirmed === true;
  if (!withDriver && car.licence_required && !licence) return { error: 'Confirm that the driver has a valid driving licence' };
  return {
    withDriver,
    details: { with_driver: withDriver, licence_confirmed: !withDriver && car.licence_required ? true : null, deposit: car.deposit_amount },
  };
}

/** Rental option fields from an owner's create or update body; only keys present are returned. */
export function rentalFields(body: Body, isVehicle: boolean): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  const keys = ['self_drive', 'driver_price_per_day', 'deposit_amount', 'licence_required'];
  if (!keys.some((k) => body[k] !== undefined)) return out;
  if (!isVehicle) return { error: 'Driver, deposit and licence options are for vehicles' };
  for (const k of ['self_drive', 'licence_required']) {
    if (body[k] === undefined) continue;
    if (typeof body[k] !== 'boolean') return { error: `${k} must be true or false` };
    out[k] = body[k];
  }
  for (const [k, label] of [['driver_price_per_day', 'The driver price per day'], ['deposit_amount', 'The deposit']] as const) {
    if (body[k] === undefined) continue;
    if (body[k] === null || body[k] === '') { out[k] = null; continue; }
    const n = Number(body[k]);
    if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) return { error: `${label} must be more than 0` };
    out[k] = Math.round(n * 100) / 100;
  }
  return out;
}

// ── Parcel tracking (F-003) ───────────────────────────────────────────────────

/** Statuses an owner moves a delivery through, in order. */
export const TRACKING_STATUSES = ['booked', 'picked_up', 'on_the_way', 'delivered'] as const;
export type TrackingStatus = typeof TRACKING_STATUSES[number];
export const TRACKING_LABELS: Record<TrackingStatus, string> = { booked: 'Booked', picked_up: 'Picked up', on_the_way: 'On the way', delivered: 'Delivered' };
/** No 0/O or 1/I: numbers read out over the phone. */
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const REF_LENGTH = 10;
export const REF_RE = /^[A-HJ-NP-Z2-9]{10}$/;
/** An owner keeps at most this many deliveries open at a time (delivered ones do not count). */
export const MAX_OPEN_DELIVERIES = 2000;

export function newTrackingRef(random: (n: number) => Buffer): string {
  const bytes = random(REF_LENGTH);
  let out = '';
  for (let i = 0; i < REF_LENGTH; i += 1) out += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  return out;
}
/** A reference as typed: spaces and dashes ignored, case-insensitive. */
export const normaliseRef = (raw: unknown): string => (typeof raw === 'string' ? raw.replace(/[\s-]/g, '').toUpperCase() : '');

/** One line for the owner's notification and email, e.g. "Bole airport → Kazanchis · 2 passengers, 1 bag · flight ET 302". */
export function describeTransport(d: Details | null | undefined): string {
  if (!d) return '';
  const parts: string[] = [];
  const route = (a: unknown, b: unknown) => (a && b ? `${String(a)} → ${String(b)}` : '');
  if (d.pickup) parts.push(route(d.pickup, d.dropoff));
  if (d.from_place) parts.push(route(d.from_place, d.to_place));
  if (typeof d.passengers === 'number') parts.push(`${d.passengers} passenger${d.passengers === 1 ? '' : 's'}${typeof d.bags === 'number' && d.bags > 0 ? `, ${d.bags} bag${d.bags === 1 ? '' : 's'}` : ''}`);
  if (d.flight) parts.push(`flight ${String(d.flight)}`);
  if (d.vehicle_type || d.plate) parts.push([d.vehicle_type, d.plate].filter(Boolean).join(' '));
  if (typeof d.weight_kg === 'number') parts.push(`${d.weight_kg} kg`);
  if (d.size) parts.push(String(d.size));
  if (d.home_size) parts.push(String(d.home_size));
  const floor = (n: unknown, lift: unknown) => (typeof n === 'number' ? `${n === 0 ? 'ground floor' : `floor ${n}`}${n !== 0 ? (lift ? ' with lift' : ' no lift') : ''}` : '');
  if (d.home_size) {
    const f = [floor(d.floor_from, d.lift_from), floor(d.floor_to, d.lift_to)];
    if (f[0] || f[1]) parts.push(`${f[0] || '?'} → ${f[1] || '?'}`);
  }
  if (typeof d.with_driver === 'boolean') parts.push(d.with_driver ? 'with a driver' : `self-drive${d.licence_confirmed ? ', licence confirmed' : ''}`);
  if (d.enquiry === 'viewing') parts.push('wants a viewing');
  return parts.filter(Boolean).join(' · ');
}
