/**
 * tours.ts — tours with departure dates and seats (Hospitality & Tourism audit
 * F-002): /api/businesses/:id/tours and POST /api/direct-orders/tour-bookings.
 */
import client from './client';

/** Visitors get seats_left only; owners also get seats, booked and active. */
export interface TourDeparture { id: string; start_date: string; seats_left: number; seats?: number; booked?: number; active?: boolean }

export interface Tour {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  itinerary: string | null;
  included: string | null;
  not_included: string | null;
  photo_url: string | null;
  days: number;
  price_per_person: number;
  currency: string;
  active: boolean;
  departures: TourDeparture[];
}

export type TourInput = Partial<Pick<Tour, 'name' | 'description' | 'itinerary' | 'included' | 'not_included' | 'photo_url' | 'days' | 'price_per_person' | 'active'>>;

export async function listTours(businessId: string): Promise<Tour[]> {
  const { data } = await client.get<{ tours: Tour[] }>(`/api/businesses/${businessId}/tours`);
  return data?.tours ?? [];
}

export async function createTour(businessId: string, input: TourInput): Promise<Tour> {
  const { data } = await client.post<{ tour: Tour }>(`/api/businesses/${businessId}/tours`, input);
  return data.tour;
}

export async function updateTour(businessId: string, tourId: string, input: TourInput): Promise<Tour> {
  const { data } = await client.put<{ tour: Tour }>(`/api/businesses/${businessId}/tours/${tourId}`, input);
  return data.tour;
}

export async function removeTour(businessId: string, tourId: string): Promise<{ deleted: boolean; hidden: boolean }> {
  const { data } = await client.delete(`/api/businesses/${businessId}/tours/${tourId}`);
  return data;
}

export async function addDeparture(businessId: string, tourId: string, start_date: string, seats: number): Promise<TourDeparture> {
  const { data } = await client.post<{ departure: TourDeparture }>(`/api/businesses/${businessId}/tours/${tourId}/departures`, { start_date, seats });
  return data.departure;
}

export async function updateDeparture(businessId: string, tourId: string, departureId: string, input: { seats?: number; active?: boolean }): Promise<TourDeparture> {
  const { data } = await client.put<{ departure: TourDeparture }>(`/api/businesses/${businessId}/tours/${tourId}/departures/${departureId}`, input);
  return data.departure;
}

export async function removeDeparture(businessId: string, tourId: string, departureId: string): Promise<{ deleted: boolean; hidden: boolean }> {
  const { data } = await client.delete(`/api/businesses/${businessId}/tours/${tourId}/departures/${departureId}`);
  return data;
}

export interface TourBookingRequest { departure_id: string; people: number; buyer_name: string; buyer_phone: string; buyer_email: string; notes?: string }

export async function requestTourBooking(body: TourBookingRequest): Promise<{ order: Record<string, unknown>; access_token: string; order_url: string }> {
  const { data } = await client.post('/api/direct-orders/tour-bookings', body);
  return data;
}
