/**
 * appointments.ts — bookable services, free times and bookings (Health &
 * Medical audit 2026-11-28, backend/routes/businessAppointments.ts and
 * POST /api/direct-orders/appointments). Times are ISO strings; the server
 * works in Addis Ababa local time (UTC+3).
 */
import client from './client';

export interface StaffChoice { id: string; display_name: string }
export interface AppointmentService {
  id: string; business_id: string; name: string; description: string | null;
  duration_minutes: number; buffer_minutes: number; price: number | null; currency: string; capacity: number; active: boolean;
  /** Beauty audit F-004: null = pay at the visit. */
  deposit_amount?: number | null; deposit_hold_hours?: number;
  /** Food audit F-005: a free booking (a table), confirmed straight away. */
  is_free?: boolean;
  /** Hospitality audit F-003: fixed start times ('09:00'); empty = any time in the hours. */
  start_times?: string[] | null;
  /** Beauty audit F-003: who does this service (display names only); empty = no choice. */
  staff?: StaffChoice[];
  /** Professional Services audit F-003: how the meeting can take place; empty = not asked. */
  meeting_modes?: Array<'in_person' | 'phone' | 'video'> | null;
  /** Education audit (owner decision 9 Dec 2026): the most weeks a visitor can book at the same weekly time; null = one time only. */
  weekly_max_weeks?: number | null;
}
export interface StaffMember { id: string; display_name: string; active: boolean; sort_order: number; service_ids: string[]; rules: AvailabilityRule[] }
export interface Slot { starts_at: string; ends_at: string }
export interface AvailabilityRule { weekday: number; from: string; to: string }
export interface Availability { parallel: number; rules: AvailabilityRule[]; blocks: Array<{ id: string; starts_at: string; ends_at: string; note: string | null }> }

const base = (businessId: string) => `/api/businesses/${encodeURIComponent(businessId)}`;

export async function listServices(businessId: string): Promise<{ enabled: boolean; planRequired: boolean; services: AppointmentService[] }> {
  const { data } = await client.get(`${base(businessId)}/services`);
  return { enabled: data?.enabled === true, planRequired: data?.plan_required === true, services: Array.isArray(data?.services) ? data.services : [] };
}

export async function fetchSlots(businessId: string, serviceId: string, date: string, party = 1, staffId?: string | null): Promise<Slot[]> {
  const params: Record<string, string> = { date, party: String(party) };
  if (staffId) params.staff_id = staffId;
  const { data } = await client.get(`${base(businessId)}/services/${encodeURIComponent(serviceId)}/slots`, { params });
  return Array.isArray(data?.slots) ? data.slots : [];
}

export async function bookAppointment(body: { service_id: string; starts_at: string; party_size?: number; staff_id?: string; meeting_mode?: 'in_person' | 'phone' | 'video'; weeks?: number; for_child?: boolean; learner_name?: string; learner_age?: string; guardian_consent?: boolean; buyer_name: string; buyer_phone: string; buyer_email: string; notes?: string }) {
  const { data } = await client.post('/api/direct-orders/appointments', body);
  return data as { access_token: string; order: Record<string, unknown>; series?: Array<{ order: Record<string, unknown>; access_token: string }> };
}

export async function cancelBookingByLink(token: string) {
  const { data } = await client.post(`/api/direct-orders/link/${encodeURIComponent(token)}/cancel`);
  return data;
}

// Owner
export async function createService(businessId: string, body: Partial<AppointmentService>) {
  const { data } = await client.post(`${base(businessId)}/services`, body);
  return data.service as AppointmentService;
}
export async function updateService(businessId: string, id: string, body: Partial<AppointmentService>) {
  const { data } = await client.put(`${base(businessId)}/services/${encodeURIComponent(id)}`, body);
  return data.service as AppointmentService;
}
export async function deleteService(businessId: string, id: string): Promise<{ hidden: boolean }> {
  const { data } = await client.delete(`${base(businessId)}/services/${encodeURIComponent(id)}`);
  return { hidden: data?.hidden === true };
}
export async function getAvailability(businessId: string): Promise<Availability> {
  const { data } = await client.get(`${base(businessId)}/availability`);
  return data as Availability;
}
export async function saveAvailability(businessId: string, body: { parallel: number; rules: AvailabilityRule[] }): Promise<Availability> {
  const { data } = await client.put(`${base(businessId)}/availability`, body);
  return data as Availability;
}

export async function listStaff(businessId: string): Promise<StaffMember[]> {
  const { data } = await client.get(`${base(businessId)}/staff`);
  return Array.isArray(data?.staff) ? data.staff : [];
}
export async function createStaff(businessId: string, body: { display_name: string; service_ids?: string[]; rules?: AvailabilityRule[] }) {
  const { data } = await client.post(`${base(businessId)}/staff`, body);
  return data.staff as StaffMember;
}
export async function updateStaff(businessId: string, id: string, body: Partial<Pick<StaffMember, 'display_name' | 'active' | 'service_ids' | 'rules'>>) {
  const { data } = await client.put(`${base(businessId)}/staff/${encodeURIComponent(id)}`, body);
  return data.staff as StaffMember;
}
export async function deleteStaff(businessId: string, id: string) {
  await client.delete(`${base(businessId)}/staff/${encodeURIComponent(id)}`);
}

/** The next `count` dates (YYYY-MM-DD) in Addis Ababa, starting today. */
export function nextDates(count = 14, now = new Date()): string[] {
  const start = now.getTime() + 3 * 3600_000;
  return Array.from({ length: count }, (_, i) => new Date(start + i * 86400_000).toISOString().slice(0, 10));
}

/** "Mon 1 Dec" for a YYYY-MM-DD date; "09:30" for an ISO time (Addis Ababa). */
export const dayLabel = (date: string) => new Date(`${date}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'short', day: 'numeric', month: 'short' });
export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit' });
