/**
 * transport.ts — Transport & Logistics helpers for the screens
 * (note/2026-12-09-transport-logistics-audit, owner decisions 10 Dec 2026). Builder A.
 *
 * The type groups match backend/lib/transport.ts (parity test); the server
 * decides what is required, the page only shows the fields.
 */

export const TRIP_TYPES = new Set(['Taxi Service', 'Bajaj Service', 'School Bus', 'Airport Shuttle', 'Tour Charter']);
export const VEHICLE_SERVICE_TYPES = new Set(['Car Wash', 'Auto Body Repair', 'Tire Shop', 'Auto Glass', 'Car Battery', 'Motorcycle Parts', 'Roadside Help', 'Vehicle Tracking']);
export const PARCEL_TYPES = new Set(['Courier Service', 'Courier Franchise', 'Air Cargo', 'Boat Transport', 'Fuel Transport', 'Livestock Transport', 'Refrigerated Transport', 'Port Handling']);
export const MOVE_TYPES = new Set(['Moving Service']);
/** Roadside help: services say "Call" and the hero dials (F-007). */
export const CALL_FIRST_TYPES = new Set(['Roadside Help']);

export const HOME_SIZES = ['Studio or 1 room', '2 rooms', '3 rooms', '4 or more rooms', 'Office', 'A few items'] as const;
export const VEHICLE_KINDS = ['Car', 'SUV or pick-up', 'Minibus or van', 'Truck', 'Motorcycle', 'Bajaj'] as const;

export const bookingMode = (type?: string | null): 'trip' | 'vehicle' | null =>
  TRIP_TYPES.has(type ?? '') ? 'trip' : VEHICLE_SERVICE_TYPES.has(type ?? '') ? 'vehicle' : null;
export const quoteMode = (type?: string | null): 'parcel' | 'move' | null =>
  PARCEL_TYPES.has(type ?? '') ? 'parcel' : MOVE_TYPES.has(type ?? '') ? 'move' : null;

export interface Trip { pickup: string; dropoff: string; passengers: number; bags: number; flight: string }
export const NO_TRIP: Trip = { pickup: '', dropoff: '', passengers: 1, bags: 0, flight: '' };
export const FLIGHT_RE = /^[A-Z0-9]{2} ?\d{1,4}[A-Z]?$/i;
export const tripReady = (t: Trip) => !!t.pickup.trim() && !!t.dropoff.trim() && t.passengers >= 1 && (!t.flight.trim() || FLIGHT_RE.test(t.flight.trim()));
export const tripBody = (t: Trip) => ({
  pickup: t.pickup.trim(), dropoff: t.dropoff.trim(), passengers: t.passengers, bags: t.bags,
  ...(t.flight.trim() ? { flight: t.flight.trim() } : {}),
});

export interface Vehicle { type: string; plate: string }
export const NO_VEHICLE: Vehicle = { type: '', plate: '' };
export const vehicleBody = (v: Vehicle) => ({ ...(v.type ? { vehicle_type: v.type } : {}), ...(v.plate.trim() ? { plate: v.plate.trim() } : {}) });

export interface Shipment { from: string; to: string; weight: string; size: string; homeSize: string; floorFrom: string; floorTo: string; liftFrom: boolean; liftTo: boolean }
export const NO_SHIPMENT: Shipment = { from: '', to: '', weight: '', size: '', homeSize: '', floorFrom: '', floorTo: '', liftFrom: false, liftTo: false };
export function shipmentReady(s: Shipment, mode: 'parcel' | 'move'): boolean {
  if (!s.from.trim() || !s.to.trim()) return false;
  if (mode === 'move') return !!s.homeSize;
  return !s.weight.trim() || (Number(s.weight) > 0 && Number(s.weight) <= 100_000);
}
export function shipmentBody(s: Shipment, mode: 'parcel' | 'move'): Record<string, unknown> {
  const base = { from_place: s.from.trim(), to_place: s.to.trim() };
  if (mode === 'parcel') return { ...base, ...(s.weight.trim() ? { weight_kg: Number(s.weight) } : {}), ...(s.size.trim() ? { size: s.size.trim() } : {}) };
  return {
    ...base, home_size: s.homeSize, lift_from: s.liftFrom, lift_to: s.liftTo,
    ...(s.floorFrom !== '' ? { floor_from: Number(s.floorFrom) } : {}), ...(s.floorTo !== '' ? { floor_to: Number(s.floorTo) } : {}),
  };
}

export type TransportDetails = Record<string, string | number | boolean | null>;

/** Readable lines for Orders and the order page. */
export function transportLines(d: TransportDetails | null | undefined): string[] {
  if (!d || typeof d !== 'object') return [];
  const lines: string[] = [];
  if (d.pickup) lines.push(`From ${String(d.pickup)} to ${String(d.dropoff ?? '')}`);
  if (typeof d.passengers === 'number') lines.push(`${d.passengers} passenger${d.passengers === 1 ? '' : 's'}${typeof d.bags === 'number' && d.bags > 0 ? `, ${d.bags} bag${d.bags === 1 ? '' : 's'}` : ''}`);
  if (d.flight) lines.push(`Flight ${String(d.flight)}`);
  if (d.vehicle_type || d.plate) lines.push(`Vehicle: ${[d.vehicle_type, d.plate].filter(Boolean).join(', ')}`);
  if (d.from_place) lines.push(`From ${String(d.from_place)} to ${String(d.to_place ?? '')}`);
  if (typeof d.weight_kg === 'number') lines.push(`Weight: ${d.weight_kg} kg`);
  if (d.size) lines.push(`Size: ${String(d.size)}`);
  if (d.home_size) {
    lines.push(`Moving: ${String(d.home_size)}`);
    const floor = (n: unknown, lift: unknown) => (typeof n === 'number' ? (n === 0 ? 'ground floor' : `floor ${n}, ${lift ? 'lift' : 'no lift'}`) : null);
    const f = [floor(d.floor_from, d.lift_from), floor(d.floor_to, d.lift_to)];
    if (f[0] || f[1]) lines.push(`Floors: ${f[0] ?? '–'} → ${f[1] ?? '–'}`);
  }
  if (typeof d.with_driver === 'boolean') lines.push(d.with_driver ? 'With a driver' : `Self-drive${d.licence_confirmed ? ' (valid licence confirmed; check it at pick-up)' : ''}`);
  if (typeof d.deposit === 'number') lines.push(`Deposit at pick-up: ${d.deposit.toLocaleString('en-US')} ETB`);
  if (d.enquiry === 'viewing') lines.push('Wants to view or test-drive the vehicle');
  return lines;
}

// ── Tyre sizes (F-006) ────────────────────────────────────────────────────────

/** A tyre size in a name or description, e.g. "195/65 R15" → "195/65 R15". */
export const TYRE_SIZE_RE = /\b(\d{3})\s*\/\s*(\d{2})\s*Z?R\s*(\d{2})\b/i;
export function tyreSize(text: string): string | null {
  const m = TYRE_SIZE_RE.exec(text);
  return m ? `${m[1]}/${m[2]} R${m[3]}` : null;
}

// ── Parcel tracking (F-003) ───────────────────────────────────────────────────

export const TRACKING_STEPS = [
  { status: 'booked', label: 'Booked' },
  { status: 'picked_up', label: 'Picked up' },
  { status: 'on_the_way', label: 'On the way' },
  { status: 'delivered', label: 'Delivered' },
] as const;
export type TrackingStatus = typeof TRACKING_STEPS[number]['status'];
export const normaliseRef = (raw: string) => raw.replace(/[\s-]/g, '').toUpperCase();
export const REF_RE = /^[A-HJ-NP-Z2-9]{10}$/;
/** "ABCDE FGHJK": easier to read out on the phone. */
export const prettyRef = (ref: string) => (ref.length === 10 ? `${ref.slice(0, 5)} ${ref.slice(5)}` : ref);
