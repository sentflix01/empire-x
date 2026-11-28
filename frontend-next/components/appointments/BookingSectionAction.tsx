'use client';
/**
 * BookingSectionAction — the button of the "Book or request" section.
 * When the business lists bookable services and online booking is on
 * (flag appointment_booking), it opens AppointmentSheet: a real booking with
 * a free time, as a guest (Health & Medical audit F-003). Otherwise it keeps
 * the older behaviour: a request message (onGetQuote) or a jump to contact.
 * The Studio preview never books.
 */
import React, { useEffect, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import { listServices, type AppointmentService } from '@/lib/api/appointments';

interface Props {
  businessId: string | null;
  businessName?: string;
  label: string;
  color: string;
  preview?: boolean;
  onRequest?: () => void;
}

export default function BookingSectionAction({ businessId, businessName, label, color, preview = false, onRequest }: Props) {
  const [services, setServices] = useState<AppointmentService[] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!businessId || preview) { setServices([]); return; }
    let live = true;
    listServices(businessId)
      .then(({ enabled, services: list }) => { if (live) setServices(enabled ? list.filter((s) => s.active) : []); })
      .catch(() => { if (live) setServices([]); });
    return () => { live = false; };
  }, [businessId, preview]);

  const bookable = !!businessId && !!services && services.length > 0;
  const content = <><CalendarCheck className="w-4 h-4 mr-1" aria-hidden="true" /> {label}</>;
  if (!bookable && !onRequest) {
    return (
      <a href="#section-contact" className="inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-medium text-white" style={{ backgroundColor: color }}>
        {content}
      </a>
    );
  }
  return (
    <>
      <Button type="button" data-testid={bookable ? 'book-appointment' : 'request-booking'} onClick={() => (bookable ? setOpen(true) : onRequest?.())} className="rounded-full text-white px-6" style={{ backgroundColor: color }}>
        {content}
      </Button>
      {open && businessId && services && <AppointmentSheet businessId={businessId} businessName={businessName} services={services} onClose={() => setOpen(false)} />}
    </>
  );
}
