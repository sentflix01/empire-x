'use client';
import React, { useMemo } from 'react';
import type { DivIcon, DivIconOptions } from 'leaflet';
import type { MarkerProps } from 'react-leaflet';
import { HEX } from '@/lib/colorTokens';
import { escapeHtml, markerLabelHtml } from '@/lib/mapLabel';
import { mapPinEvents } from '@/lib/mapPinEvents';

const nothing = () => undefined;

/** Names come from the database and this HTML is set with innerHTML, so every text is escaped (audit F-057). */
export function businessMarkerHtml(picture: string, name: string, price: string, selected: boolean): string {
  const [back, text] = selected ? [HEX.primary, HEX.white] : [HEX.white, HEX.inverse];
  return `<span aria-hidden="true" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:50%;background:${HEX.white};border:${selected ? 6 : 3}px solid ${HEX.primary};box-shadow:0 2px 8px rgba(0,0,0,.35);font-size:20px;line-height:1">${escapeHtml(picture)}</span>`
    + `<span style="position:absolute;top:46px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:2px 8px;border-radius:10px;background:${back};color:${text};box-shadow:0 1px 5px rgba(0,0,0,.3);font:600 11px/1.35 system-ui,sans-serif;text-align:center">${markerLabelHtml(name)}${price ? `<br><strong>${escapeHtml(price)}</strong>` : ''}</span>`;
}

/** One business on the full-screen map: a small picture with its name and, after a search, its price. */
export default function BusinessMarker({ Marker, divIcon, lat, lon, picture, name, price, selected, onSelect }: {
  Marker: React.ComponentType<MarkerProps>;
  divIcon: (options: DivIconOptions) => DivIcon;
  lat: number; lon: number; picture: string; name: string; price: string; selected: boolean; onSelect: () => void;
}) {
  // The same objects until something changes: a new icon makes Leaflet replace the marker (see ProfilePin).
  const position = useMemo<[number, number]>(() => [lat, lon], [lat, lon]);
  const icon = useMemo(() => divIcon({ className: '', html: businessMarkerHtml(picture, name, price, selected), iconSize: [44, 44], iconAnchor: [22, 22] }),
    [divIcon, picture, name, price, selected]);
  return <Marker position={position} icon={icon} zIndexOffset={selected ? 1000 : 0} eventHandlers={mapPinEvents({ open: onSelect, preview: nothing, hidePreview: nothing })} />;
}
