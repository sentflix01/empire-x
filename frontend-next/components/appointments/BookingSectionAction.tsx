'use client';
/**
 * BookingSectionAction — the button of the "Book or request" section.
 * When the business lists bookable services and online booking is on
 * (flag appointment_booking), it opens AppointmentSheet: a real booking with
 * a free time, as a guest (Health & Medical audit F-003). Otherwise a
 * signed-in visitor can send a request message (onRequest) and a guest goes
 * to the contact details, never to a sign-in wall (Beauty audit F-010).
 * The Studio preview never books.
 */
import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import { useAuth } from '@/lib/AuthContext';
import { useBookableServices } from '@/lib/useBookableServices';

interface Props {
  businessId: string | null;
  businessName?: string;
  label: string;
  color: string;
  preview?: boolean;
  onRequest?: () => void;
  businessType?: string | null;
  /** Where the contact details are; they can be on another page of the website. */
  contactHref?: string;
}

export default function BookingSectionAction({ businessId, businessName, label, color, preview = false, onRequest, businessType, contactHref = '#section-contact' }: Props) {
  const services = useBookableServices(businessId, preview);
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const bookable = !!businessId && !!services && services.length > 0;
  const content = <><CalendarCheck className="w-4 h-4 mr-1" aria-hidden="true" /> {label}</>;
  if (!bookable && (!onRequest || !user)) {
    return (
      <a href={contactHref} data-testid="booking-contact" className="inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-medium text-white" style={{ backgroundColor: color }}>
        {content}
      </a>
    );
  }
  return (
    <>
      <Button type="button" data-testid={bookable ? 'book-appointment' : 'request-booking'} onClick={() => (bookable ? setOpen(true) : onRequest?.())} className="rounded-full text-white px-6" style={{ backgroundColor: color }}>
        {content}
      </Button>
      {open && businessId && services && <AppointmentSheet businessId={businessId} businessName={businessName} services={services} businessType={businessType} onClose={() => setOpen(false)} />}
    </>
  );
}
