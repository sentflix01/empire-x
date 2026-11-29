'use client';
/**
 * ServiceCardBook — on a site's service card, "Book" for a service the
 * business takes bookings for (same name), opening the booking with that
 * service chosen; otherwise the card's usual price and Buy button
 * (Beauty & Personal Care audit F-007).
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import { matchService, useBookableServices } from '@/lib/useBookableServices';

interface Props {
  businessId: string | null;
  businessName?: string;
  itemName?: string;
  price?: string;
  preview?: boolean;
  textStyle?: React.CSSProperties;
  children: React.ReactNode;
}

export default function ServiceCardBook({ businessId, businessName, itemName, price, preview = false, textStyle, children }: Props) {
  const { t } = useTranslation();
  const services = useBookableServices(businessId, preview);
  const [open, setOpen] = useState(false);
  const service = matchService(services, itemName);
  if (!service || !businessId || !services) return <>{children}</>;
  return (
    <>
      {price ? <span className="biz-text text-sm font-bold" style={textStyle}>{price}</span> : <span />}
      <button type="button" data-testid="service-card-book" onClick={() => setOpen(true)}
        className="tap-target biz-text min-h-6 rounded-full border border-current px-3 py-1 text-xs font-semibold transition-opacity hover:opacity-80 active:scale-95" style={textStyle}>
        {t('appointments.bookService', 'Book')}
      </button>
      {open && <AppointmentSheet businessId={businessId} businessName={businessName} services={services} initialServiceId={service.id} onClose={() => setOpen(false)} />}
    </>
  );
}
