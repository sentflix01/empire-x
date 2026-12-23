'use client';
/**
 * Which paid tools the owner has now, answered by the server
 * (GET /api/subscriptions/features), so the screens never keep their own copy
 * of the levels. Until the answer arrives, or when it cannot be loaded,
 * nothing is locked here: the server checks every use again.
 */
import { useEffect, useState } from 'react';
import client from '@/lib/api/client';
import type { PlanLevel } from '@/lib/planLevel';

export type PlanTool = 'bulk_import' | 'live_location_tracking' | 'analytics' | 'report_download' | 'coupons' | 'spotlight_choice'
  | 'staff_booking' | 'booking_deposits' | 'partner_sales';
export type BookingKind = 'appointments' | 'rooms' | 'tours' | 'rentals' | 'classes';

interface Answer { tier: PlanLevel; features: Record<string, boolean>; bookings?: Partial<Record<BookingKind, boolean>> }

/** `businessId`: whose plan counts. undefined = any of the caller's businesses; null or '' = not chosen yet. */
export function usePlanFeatures(businessId?: string | null) {
  const [answer, setAnswer] = useState<{ for: string | null | undefined; data: Answer | null } | null>(null);
  useEffect(() => {
    if (businessId === null || businessId === '') return;
    let live = true;
    client.get('/api/subscriptions/features', { params: businessId ? { business_id: businessId } : {} })
      .then(({ data }) => { if (live) setAnswer({ for: businessId, data: data as Answer }); })
      .catch(() => { if (live) setAnswer({ for: businessId, data: null }); });
    return () => { live = false; };
  }, [businessId]);
  const current = answer && answer.for === businessId ? answer : null;
  return {
    loading: !current,
    tier: current?.data?.tier ?? ('freemium' as PlanLevel),
    /** The server said no: show the lock and the plan that has it. */
    locked: (tool: PlanTool) => current?.data?.features?.[tool] === false,
    /** Visitors cannot book this kind online with the business's plan. */
    bookingClosed: (kind: BookingKind) => current?.data?.bookings?.[kind] === false,
  };
}
