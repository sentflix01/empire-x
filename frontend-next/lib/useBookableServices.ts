'use client';
/**
 * useBookableServices — a business's active bookable services, loaded once per
 * page for the booking section and every service card (Beauty audit F-007).
 * null while loading; [] when booking is off, the plan does not include it, the business lists none, or in
 * the Studio preview.
 */
import { useEffect, useState } from 'react';
import { listServices, type AppointmentService } from '@/lib/api/appointments';

const cache = new Map<string, Promise<AppointmentService[]>>();

function load(businessId: string): Promise<AppointmentService[]> {
  let p = cache.get(businessId);
  if (!p) {
    p = listServices(businessId)
      .then(({ enabled, planRequired, services }) => (enabled && !planRequired ? services.filter((s) => s.active) : []))
      .catch(() => { cache.delete(businessId); return []; });
    cache.set(businessId, p);
    // Fresh again on the next page view.
    setTimeout(() => cache.delete(businessId), 60_000);
  }
  return p;
}

export function useBookableServices(businessId: string | null, preview = false): AppointmentService[] | null {
  const [services, setServices] = useState<AppointmentService[] | null>(null);
  useEffect(() => {
    if (!businessId || preview) { setServices([]); return; }
    let live = true;
    void load(businessId).then((s) => { if (live) setServices(s); });
    return () => { live = false; };
  }, [businessId, preview]);
  return services;
}

/** The bookable service a section item stands for: same name, ignoring case and spaces. */
export function matchService(services: AppointmentService[] | null, name: string | undefined): AppointmentService | null {
  if (!services?.length || !name) return null;
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return services.find((s) => s.name.trim().toLowerCase().replace(/\s+/g, ' ') === key) ?? null;
}

/** Tests only. */
export function __resetBookableServicesCache() { cache.clear(); }
