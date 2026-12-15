/**
 * classes.ts — courses and classes with a start date and seats (Education
 * audit F-002/F-003): /api/businesses/:id/classes, POST
 * /api/direct-orders/enrolments, /:id/offer-place and /school-application.
 */
import client from './client';

/** Visitors get seats_left; owners also get seats_held and waiting. */
export interface SchoolClass {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  starts_on: string;
  schedule_text: string | null;
  weeks: number | null;
  price: number | null;
  is_free: boolean;
  currency: string;
  capacity: number;
  for_children: boolean;
  active: boolean;
  seats_left: number;
  seats_held?: number;
  waiting?: number;
}

export type ClassInput = Partial<Pick<SchoolClass, 'name' | 'description' | 'starts_on' | 'schedule_text' | 'weeks' | 'price' | 'is_free' | 'capacity' | 'for_children' | 'active'>>;

export async function listClasses(businessId: string): Promise<SchoolClass[]> {
  const { data } = await client.get<{ classes: SchoolClass[] }>(`/api/businesses/${businessId}/classes`);
  return data?.classes ?? [];
}

export async function createClass(businessId: string, input: ClassInput): Promise<SchoolClass> {
  const { data } = await client.post<{ class: SchoolClass }>(`/api/businesses/${businessId}/classes`, input);
  return data.class;
}

export async function updateClass(businessId: string, classId: string, input: ClassInput): Promise<SchoolClass> {
  const { data } = await client.put<{ class: SchoolClass }>(`/api/businesses/${businessId}/classes/${classId}`, input);
  return data.class;
}

export async function removeClass(businessId: string, classId: string): Promise<{ deleted: boolean; hidden: boolean }> {
  const { data } = await client.delete(`/api/businesses/${businessId}/classes/${classId}`);
  return data;
}

/** Who the place is for: the visitor, or their child (first name, age and consent). */
export interface LearnerFields { for_child?: boolean; learner_name?: string; learner_age?: string; guardian_consent?: boolean }

export interface Contact { buyer_name: string; buyer_phone: string; buyer_email: string; notes?: string }

export type EnrolmentRequest = Contact & LearnerFields & ({ class_id: string } | { showroom_id: string; item_title: string; item_date?: string });

export async function enrol(body: EnrolmentRequest): Promise<{ order: Record<string, unknown>; access_token: string; order_url: string; waitlisted: boolean }> {
  const { data } = await client.post('/api/direct-orders/enrolments', body);
  return data;
}

export async function offerPlace(orderId: string): Promise<Record<string, unknown>> {
  const { data } = await client.post(`/api/direct-orders/${orderId}/offer-place`, {});
  return data;
}

export interface SchoolApplication extends Contact {
  showroom_id: string;
  program: string;
  child_first_name: string;
  child_birth_date: string;
  start_term: string;
  guardian_consent: boolean;
  note?: string;
}

export async function applyForPlace(body: SchoolApplication): Promise<{ order: Record<string, unknown>; access_token: string; order_url: string }> {
  const { data } = await client.post('/api/direct-orders/school-application', body);
  return data;
}
