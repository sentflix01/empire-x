/**
 * deliveries.ts — the owner's parcel tracking numbers
 * (/api/businesses/:id/deliveries; Transport & Logistics audit F-003).
 */
import client from './client';
import type { TrackingStatus } from '@/lib/transport';

export interface Delivery {
  id: string; ref: string; order_id: string | null; label: string | null; status: TrackingStatus;
  events: Array<{ status: TrackingStatus; at: string }>; created_at: string; updated_at: string;
}

export async function listDeliveries(businessId: string): Promise<Delivery[]> {
  const { data } = await client.get<{ deliveries: Delivery[] }>(`/api/businesses/${businessId}/deliveries`);
  return data?.deliveries ?? [];
}

export async function createDelivery(businessId: string, input: { label?: string | null; order_id?: string }): Promise<Delivery> {
  const { data } = await client.post<{ delivery: Delivery }>(`/api/businesses/${businessId}/deliveries`, input);
  return data.delivery;
}

export async function updateDelivery(businessId: string, id: string, input: { status?: TrackingStatus; label?: string | null }): Promise<Delivery> {
  const { data } = await client.put<{ delivery: Delivery }>(`/api/businesses/${businessId}/deliveries/${id}`, input);
  return data.delivery;
}

export async function removeDelivery(businessId: string, id: string): Promise<void> {
  await client.delete(`/api/businesses/${businessId}/deliveries/${id}`);
}
