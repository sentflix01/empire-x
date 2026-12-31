'use client';
import React, { useMemo } from 'react';
import type { DivIcon, LeafletMouseEvent } from 'leaflet';
import type { MarkerProps } from 'react-leaflet';
import { mapPinEvents } from '@/lib/mapPinEvents';
import type { PinColor } from '@/lib/leafletAssets';

interface ProfilePinProps {
  /** Leaflet loads in the browser only, so the page hands its parts over. */
  Marker: React.ComponentType<MarkerProps>;
  makeIcon: (label: string, color: PinColor) => DivIcon | undefined;
  lat: number;
  lon: number;
  label: string;
  color: PinColor;
  open: () => void;
  preview: (e: LeafletMouseEvent) => void;
  hidePreview: () => void;
}

/**
 * A pin that is redrawn only when its place, name or colour changes. A new icon
 * or position object makes Leaflet replace the pin, and the pages update while
 * the mouse is over one: pins were replaced hundreds of times a second and lost clicks.
 */
export default function ProfilePin({ Marker, makeIcon, lat, lon, label, color, open, preview, hidePreview }: ProfilePinProps) {
  const position = useMemo<[number, number]>(() => [lat, lon], [lat, lon]);
  const icon = useMemo(() => makeIcon(label, color), [makeIcon, label, color]);
  return <Marker position={position} icon={icon} eventHandlers={mapPinEvents({ open, preview, hidePreview })} />;
}
