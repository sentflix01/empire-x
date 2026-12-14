'use client';
/**
 * TripFields — where from, where to, passengers, bags and an optional flight
 * for a ride booking (Transport & Logistics audit F-002), and VehicleFields —
 * the customer's vehicle type and plate for a wash or repair (F-006), and
 * ShipmentFields — from, to and what is carried on a courier or moving quote (F-003). Builder A.
 */
import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FLIGHT_RE, HOME_SIZES, VEHICLE_KINDS, type Shipment, type Trip, type Vehicle } from '@/lib/transport';

const select = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm';

export function TripFields({ value, onChange, idPrefix = 'trip' }: { value: Trip; onChange: (t: Trip) => void; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const badFlight = !!value.flight.trim() && !FLIGHT_RE.test(value.flight.trim());
  return (
    <fieldset className="space-y-3" data-testid="trip-fields">
      <legend className="text-sm font-medium">Your trip</legend>
      <div><Label htmlFor={id('pickup')}>Pick-up place</Label><Input id={id('pickup')} value={value.pickup} maxLength={200} placeholder="For example: Bole airport, terminal 2" onChange={(e) => onChange({ ...value, pickup: e.target.value })} className="mt-1 h-11" /></div>
      <div><Label htmlFor={id('dropoff')}>Drop-off place</Label><Input id={id('dropoff')} value={value.dropoff} maxLength={200} placeholder="For example: Kazanchis, near the UNECA gate" onChange={(e) => onChange({ ...value, dropoff: e.target.value })} className="mt-1 h-11" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={id('passengers')}>Passengers</Label>
          <select id={id('passengers')} value={value.passengers} onChange={(e) => onChange({ ...value, passengers: Number(e.target.value) })} className={select}>
            {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor={id('bags')}>Bags</Label>
          <select id={id('bags')} value={value.bags} onChange={(e) => onChange({ ...value, bags: Number(e.target.value) })} className={select}>
            {Array.from({ length: 21 }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>
      <div>
        <Label htmlFor={id('flight')}>Flight number (optional)</Label>
        <Input id={id('flight')} value={value.flight} maxLength={10} placeholder="ET 302" aria-invalid={badFlight || undefined} aria-describedby={id('flight-hint')}
          onChange={(e) => onChange({ ...value, flight: e.target.value })} className="mt-1 h-11" />
        <p id={id('flight-hint')} className={`mt-1 text-xs ${badFlight ? 'text-destructive' : 'text-muted-foreground'}`}>
          {badFlight ? 'Enter a flight number like ET 302.' : 'For airport pick-ups: the driver follows your flight if it is late.'}
        </p>
      </div>
    </fieldset>
  );
}

export function VehicleFields({ value, onChange, idPrefix = 'vehicle' }: { value: Vehicle; onChange: (v: Vehicle) => void; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <fieldset className="grid grid-cols-2 gap-3" data-testid="vehicle-fields">
      <legend className="col-span-2 text-sm font-medium">Your vehicle (optional)</legend>
      <div>
        <Label htmlFor={id('type')}>Vehicle type</Label>
        <select id={id('type')} value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value })} className={select}>
          <option value="">Choose…</option>
          {VEHICLE_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>
      <div><Label htmlFor={id('plate')}>Plate</Label><Input id={id('plate')} value={value.plate} maxLength={15} placeholder="AA 3-B12345" autoComplete="off" onChange={(e) => onChange({ ...value, plate: e.target.value })} className="mt-1 h-11" /></div>
    </fieldset>
  );
}

/** From, to and what is carried: weight and size for a parcel; home size, floors and lifts for a move (F-003). */
export function ShipmentFields({ value, onChange, mode, idPrefix = 'shipment' }: { value: Shipment; onChange: (s: Shipment) => void; mode: 'parcel' | 'move'; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const floors = Array.from({ length: 31 }, (_, i) => i);
  const floorSelect = (key: 'floorFrom' | 'floorTo', label: string) => (
    <div>
      <Label htmlFor={id(key)}>{label}</Label>
      <select id={id(key)} value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })} className={select}>
        <option value="">Choose…</option>
        {floors.map((n) => <option key={n} value={n}>{n === 0 ? 'Ground floor' : `Floor ${n}`}</option>)}
      </select>
    </div>
  );
  const lift = (key: 'liftFrom' | 'liftTo', label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} /> {label}</label>
  );
  return (
    <fieldset className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2" data-testid="shipment-fields">
      <legend className="mb-1 text-sm font-medium sm:col-span-2">{mode === 'move' ? 'Your move' : 'Your delivery'}</legend>
      <div><Label htmlFor={id('from')}>{mode === 'move' ? 'Moving from' : 'Collect from'}</Label><Input id={id('from')} value={value.from} maxLength={200} placeholder="Area, street or landmark" onChange={(e) => onChange({ ...value, from: e.target.value })} className="mt-1 h-11" /></div>
      <div><Label htmlFor={id('to')}>{mode === 'move' ? 'Moving to' : 'Deliver to'}</Label><Input id={id('to')} value={value.to} maxLength={200} placeholder={mode === 'move' ? 'Area, street or landmark' : 'Area or city'} onChange={(e) => onChange({ ...value, to: e.target.value })} className="mt-1 h-11" /></div>
      {mode === 'parcel' ? (
        <>
          <div><Label htmlFor={id('weight')}>Weight in kg (optional)</Label><Input id={id('weight')} type="number" inputMode="decimal" min={0.1} max={100000} step="0.1" value={value.weight} onChange={(e) => onChange({ ...value, weight: e.target.value })} className="mt-1 h-11" /></div>
          <div><Label htmlFor={id('size')}>Size (optional)</Label><Input id={id('size')} value={value.size} maxLength={80} placeholder="For example: 2 boxes, 40 × 30 cm" onChange={(e) => onChange({ ...value, size: e.target.value })} className="mt-1 h-11" /></div>
        </>
      ) : (
        <>
          <div className="sm:col-span-2">
            <Label htmlFor={id('home')}>What are you moving?</Label>
            <select id={id('home')} value={value.homeSize} onChange={(e) => onChange({ ...value, homeSize: e.target.value })} className={select}>
              <option value="">Choose…</option>
              {HOME_SIZES.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
          {floorSelect('floorFrom', 'Floor you move from')}
          {floorSelect('floorTo', 'Floor you move to')}
          {lift('liftFrom', 'Lift where you move from')}
          {lift('liftTo', 'Lift where you move to')}
        </>
      )}
    </fieldset>
  );
}
