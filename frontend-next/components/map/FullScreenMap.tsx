'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import type { DivIcon, Map as LeafletMap } from 'leaflet';
import type * as ReactLeaflet from 'react-leaflet';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Loader2, Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { HEX, Z } from '@/lib/colorTokens';
import { addStylesheet, MARKER_CLUSTER_CSS, type PinColor } from '@/lib/leafletAssets';
import { friendPlaces, getSharing, type FriendPlace, type LocationSharing } from '@/lib/locationSharing';
import ProfilePeek from '@/components/profile/ProfilePeek';
import ProfilePin from '@/components/map/ProfilePin';

/** The Leaflet parts the page has already loaded (Leaflet runs in the browser only). */
export interface MapParts {
  MapContainer: typeof ReactLeaflet.MapContainer;
  TileLayer: typeof ReactLeaflet.TileLayer;
  Marker: typeof ReactLeaflet.Marker;
  Circle: typeof ReactLeaflet.Circle;
}
type Cluster = React.ComponentType<{ maxClusterRadius?: number; showCoverageOnHover?: boolean; children?: React.ReactNode }>;
type Filter = 'all' | 'businesses' | 'friends';
interface NearbyBusiness { id: string; owner_id: string; business_name?: string | null; latitude: string | number; longitude: string | number }
interface NearbyProduct { id: string; seller_id: string; title?: string | null; latitude: string | number; longitude: string | number }

/** A friend's place is one square of about 1 km: the circle shows the area, not a spot. */
const FRIEND_AREA_M = 700;
const nothing = () => undefined;
const ROUND = 'flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-lg hover:bg-secondary';

/** The icon on a map that opens it full screen. */
export function FullScreenButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onClick} data-page-guide="map-full-screen" aria-label={t('fullMap.open')} title={t('fullMap.open')}
      className={`absolute right-2 top-2 z-raised ${ROUND}`}>
      <Maximize2 className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

/**
 * The map over the whole screen: businesses and products near the viewer, and the friends who share their location
 * with them. A CSS layer, not the browser's full-screen mode, which Safari on iPhone does not have.
 */
export default function FullScreenMap({ parts, makeIcon, center, me, radiusKm, onClose }: {
  parts: MapParts;
  makeIcon: (label: string, color: PinColor) => DivIcon | undefined;
  center: [number, number];
  /** The viewer's own place, seen only by them here. */
  me: { lat: number; lon: number } | null;
  radiusKm: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const [filter, setFilter] = useState<Filter>('all');
  const [businesses, setBusinesses] = useState<NearbyBusiness[]>([]);
  const [products, setProducts] = useState<NearbyProduct[]>([]);
  const [friends, setFriends] = useState<FriendPlace[]>([]);
  const [sharing, setSharing] = useState<LocationSharing | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [profile, setProfile] = useState<{ ownerId: string; view: 'personal' | 'business' } | null>(null);
  const [cluster, setCluster] = useState<{ Group: Cluster } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [lat, lon] = center;

  useEffect(() => {
    let live = true;
    for (const href of MARKER_CLUSTER_CSS) addStylesheet(href);
    // Friends in the same area share one spot, so pins must be able to spread apart.
    import('react-leaflet-cluster').then((m) => { if (live) setCluster({ Group: m.default as unknown as Cluster }); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const near = (type: string) => client.get('/api/maps/nearby', { params: { lat, lon, radius: radiusKm, type, limit: 200 } });
    Promise.allSettled([
      near('businesses').then(({ data }) => { if (live) setBusinesses(data?.businesses ?? []); }),
      near('products').then(({ data }) => { if (live) setProducts(data?.products ?? []); }),
      ...(userId ? [
        friendPlaces().then((list) => { if (live) setFriends(list); }),
        getSharing().then((mine) => { if (live) setSharing(mine); }),
      ] : []),
    ]).then((results) => {
      if (!live) return;
      setLoading(false);
      setFailed(results.some((r) => r.status === 'rejected'));
    });
    return () => { live = false; };
  }, [lat, lon, radiusKm, userId]);

  // Focus goes in, stays in, and returns to the icon that opened the map. The page behind does not scroll.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { document.body.style.overflow = overflow; before?.focus?.(); };
  }, []);
  // The profile panel on top has the keyboard while it is open. Listening first (capture) means its own Esc handler
  // has not closed it yet, so one Esc never closes both.
  const profileOpen = useRef(false);
  profileOpen.current = Boolean(profile);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (profileOpen.current) return;
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey ? at <= 0 : at === -1 || at === items.length - 1) {
        event.preventDefault();
        items[event.shiftKey ? items.length - 1 : 0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const choose = (next: Filter) => {
    setFilter(next);
    // Friends can be far away, so their button moves the map to them.
    if (next === 'friends' && friends.length) {
      mapRef.current?.fitBounds([...friends.map((f): [number, number] => [f.latitude, f.longitude]), ...(me ? [[me.lat, me.lon] as [number, number]] : [])], { padding: [70, 70], maxZoom: 14 });
    } else if (next !== 'friends') mapRef.current?.setView([lat, lon], 13);
  };

  const pins = useMemo(() => [
    ...(filter === 'friends' ? [] : [
      ...businesses.map((b) => ({ key: `b-${b.id}`, lat: Number(b.latitude), lon: Number(b.longitude), label: b.business_name || t('fullMap.business'), color: 'red' as PinColor, ownerId: b.owner_id, view: 'business' as const })),
      ...products.map((p) => ({ key: `p-${p.id}`, lat: Number(p.latitude), lon: Number(p.longitude), label: p.title || t('fullMap.product'), color: 'blue' as PinColor, ownerId: p.seller_id, view: 'business' as const })),
    ]),
    ...(filter === 'businesses' ? [] : friends.map((f) => ({ key: `f-${f.user_id}`, lat: f.latitude, lon: f.longitude, label: f.display_name || t('locationSharing.member'), color: 'green' as PinColor, ownerId: f.user_id, view: 'personal' as const }))),
  ], [filter, businesses, products, friends, t]);

  const closeProfile = useCallback(() => setProfile(null), []);
  const viewers = !sharing || sharing.audience === 'private' ? 0 : sharing.audience === 'friends' ? sharing.friends.length : sharing.friends.filter((f) => f.selected).length;
  const filters: Filter[] = userId ? ['all', 'businesses', 'friends'] : ['all'];
  const empty = !loading && !failed && (
    filter === 'friends' ? !friends.length && t('fullMap.noFriends')
      : filter === 'businesses' ? !businesses.length && !products.length && t('fullMap.noBusinesses', { km: radiusKm })
      : !pins.length && t('fullMap.nothing', { km: radiusKm }));

  return createPortal(
    <>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t('fullMap.title')} className="fixed inset-0 bg-background" style={{ zIndex: Z.overlay }}>
        <parts.MapContainer className="isolate" center={center} zoom={13} zoomControl={false} doubleClickZoom={false} style={{ height: '100%', width: '100%' }} ref={mapRef}>
          <parts.TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {me && <ProfilePin Marker={parts.Marker} makeIcon={makeIcon} lat={me.lat} lon={me.lon} label={t('fullMap.you')} color="gold"
            open={() => { if (userId) setProfile({ ownerId: userId, view: 'personal' }); }} preview={nothing} hidePreview={nothing} />}
          {filter !== 'businesses' && friends.map((f) => (
            <parts.Circle key={f.user_id} center={[f.latitude, f.longitude]} radius={FRIEND_AREA_M} interactive={false}
              pathOptions={{ color: HEX.success, fillColor: HEX.success, fillOpacity: 0.12, weight: 1 }} />
          ))}
          {cluster && (
            <cluster.Group key={filter} maxClusterRadius={50} showCoverageOnHover={false}>
              {pins.map((pin) => (
                <ProfilePin key={pin.key} Marker={parts.Marker} makeIcon={makeIcon} lat={pin.lat} lon={pin.lon} label={pin.label} color={pin.color}
                  open={() => setProfile({ ownerId: pin.ownerId, view: pin.view })} preview={nothing} hidePreview={nothing} />
              ))}
            </cluster.Group>
          )}
        </parts.MapContainer>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-raised flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {filters.length > 1 ? (
            <div role="group" aria-label={t('fullMap.show')} className="pointer-events-auto flex min-w-0 rounded-full border border-border bg-card p-1 shadow-lg">
              {filters.map((value) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => choose(value)}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold sm:px-4 sm:text-sm ${filter === value ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-secondary'}`}>
                  {t(`fullMap.${value}`)}
                </button>
              ))}
            </div>
          ) : <span />}
          <div className="pointer-events-auto flex shrink-0 flex-col gap-2">
            <button ref={closeRef} type="button" onClick={onClose} aria-label={t('fullMap.close')} title={t('fullMap.close')} className={ROUND}>
              <Minimize2 className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => mapRef.current?.zoomIn()} aria-label={t('fullMap.zoomIn')} className={ROUND}><Plus className="h-5 w-5" aria-hidden="true" /></button>
            <button type="button" onClick={() => mapRef.current?.zoomOut()} aria-label={t('fullMap.zoomOut')} className={ROUND}><Minus className="h-5 w-5" aria-hidden="true" /></button>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-raised flex flex-col items-center gap-2 p-3 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <div role="status">
            {(loading || failed || empty) && (
              <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-center text-sm shadow-lg">
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? t('fullMap.loading') : failed ? t('fullMap.failed') : empty}
              </p>
            )}
          </div>
          {sharing && (
            <Link href="/privacy#location" onClick={onClose}
              className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium shadow-lg hover:bg-secondary">
              {viewers ? <Eye className="h-4 w-4 shrink-0 text-success" aria-hidden="true" /> : <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>{viewers ? t('fullMap.seenBy', { count: viewers }) : t('fullMap.hidden')} <span className="font-semibold text-primary underline underline-offset-2">{t('fullMap.change')}</span></span>
            </Link>
          )}
        </div>
      </div>
      {profile && <ProfilePeek key={`${profile.ownerId}-${profile.view}`} authorId={profile.ownerId} initialView={profile.view} onClose={closeProfile} />}
    </>,
    document.body,
  );
}
