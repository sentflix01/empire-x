'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import type { DivIcon, DivIconOptions, Map as LeafletMap } from 'leaflet';
import type * as ReactLeaflet from 'react-leaflet';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, Eye, EyeOff, Loader2, Maximize2, Minimize2, Minus, Plus, Search, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { HEX, Z } from '@/lib/colorTokens';
import { addStylesheet, MARKER_CLUSTER_CSS, type PinColor } from '@/lib/leafletAssets';
import { friendPlaces, getSharing, type FriendPlace, type LocationSharing } from '@/lib/locationSharing';
import ProfilePeek from '@/components/profile/ProfilePeek';
import ProfilePin from '@/components/map/ProfilePin';
import BusinessMarker from '@/components/map/BusinessMarker';
import MapResultCard from '@/components/map/MapResultCard';
import { businessPicture, markerPrice, nearbyOffers, widerRadius, type NearbyOffers, type OfferBusiness } from '@/lib/nearbyOffers';

/** The Leaflet parts the page has already loaded (Leaflet runs in the browser only). */
export interface MapParts {
  MapContainer: typeof ReactLeaflet.MapContainer;
  TileLayer: typeof ReactLeaflet.TileLayer;
  Marker: typeof ReactLeaflet.Marker;
  Circle: typeof ReactLeaflet.Circle;
}
type Cluster = React.ComponentType<{ maxClusterRadius?: number; showCoverageOnHover?: boolean; children?: React.ReactNode }>;
type Filter = 'all' | 'businesses' | 'friends';
const FILTERS: Filter[] = ['all', 'businesses', 'friends'];

/** A friend's place is one square of about 1 km: the circle shows the area, not a spot. */
const FRIEND_AREA_M = 700;
const nothing = () => undefined;
const ROUND = 'flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-lg hover:bg-secondary';

const placeOf = (business: OfferBusiness): [number, number] => [Number(business.latitude), Number(business.longitude)];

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
 * The map over the whole screen. It shows the businesses near the viewer and the friends who share their location with
 * them. A search leaves only the businesses that offer it, one marker each, with the same list below, nearest first.
 * A CSS layer, not the browser's full-screen mode, which Safari on iPhone does not have.
 */
export default function FullScreenMap({ parts, makeIcon, center, me, radiusKm, initialQuery = '', onClose }: {
  parts: MapParts;
  makeIcon: (label: string, color: PinColor) => DivIcon | undefined;
  center: [number, number];
  /** The viewer's own place, seen only by them here. */
  me: { lat: number; lon: number } | null;
  radiusKm: number;
  /** What the person already searched for on the page. */
  initialQuery?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const [filter, setFilter] = useState<Filter>('all');
  const [text, setText] = useState(initialQuery);
  /** What to look for: `turn` lets the same words be searched again after a failure. */
  const [search, setSearch] = useState({ query: initialQuery.trim(), km: radiusKm, turn: 0 });
  const [found, setFound] = useState<NearbyOffers | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [friends, setFriends] = useState<FriendPlace[]>([]);
  const [sharing, setSharing] = useState<LocationSharing | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [profile, setProfile] = useState<{ ownerId: string; view: 'personal' | 'business' } | null>(null);
  const [cluster, setCluster] = useState<{ Group: Cluster; divIcon: (options: DivIconOptions) => DivIcon } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [lat, lon] = center;

  useEffect(() => {
    let live = true;
    for (const href of MARKER_CLUSTER_CSS) addStylesheet(href);
    // Friends in the same area share one spot, so pins must be able to spread apart.
    Promise.all([import('react-leaflet-cluster'), import('leaflet')])
      .then(([m, leaflet]) => { if (live) setCluster({ Group: m.default as unknown as Cluster, divIcon: (options) => leaflet.default.divIcon(options) }); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!userId) return undefined;
    let live = true;
    friendPlaces().then((list) => { if (live) setFriends(list); }).catch(() => { if (live) setFailed(true); });
    getSharing().then((mine) => { if (live) setSharing(mine); }).catch(() => undefined); // the line about me is left out
    return () => { live = false; };
  }, [userId]);

  /** Moves the map so these places are in the part the list does not cover. */
  const show = useCallback((places: Array<[number, number]>, maxZoom: number) => {
    const map = mapRef.current;
    if (!map || !places.length) return;
    const wide = window.innerWidth >= 640;
    map.fitBounds(places, { paddingTopLeft: [wide ? 420 : 60, 95], paddingBottomRight: [70, wide ? 90 : Math.round(window.innerHeight * 0.45) + 75], maxZoom });
  }, []);

  const { query, km } = search;
  const searching = query !== '';
  useEffect(() => {
    let live = true;
    setLoading(true);
    setFailed(false);
    setChosen(null);
    nearbyOffers({ q: query, lat, lon, radiusKm: km }).then((data) => {
      if (!live) return;
      setFound(data);
      setListOpen(true);
      // The nearest ones and the viewer. One far away would make the others too small to see.
      if (query && data.businesses.length) show([[lat, lon], ...data.businesses.slice(0, 8).map(placeOf)], 15);
      else if (query) show([[lat, lon]], 13);
    }).catch(() => { if (live) { setFound(null); setFailed(true); } }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [search, query, km, lat, lon, show]);

  const clear = useCallback(() => {
    setText('');
    setSearch((now) => (now.query ? { query: '', km: radiusKm, turn: now.turn + 1 } : now));
    mapRef.current?.setView([lat, lon], 13);
  }, [radiusKm, lat, lon]);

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
  // Esc goes one step back: the search first, then the map.
  const searchOpen = useRef(false);
  searchOpen.current = searching || text !== '';
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (profileOpen.current) return;
      if (event.key === 'Escape') { event.preventDefault(); if (searchOpen.current) clear(); else onClose(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex="0"]')];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey ? at <= 0 : at === -1 || at === items.length - 1) {
        event.preventDefault();
        items[event.shiftKey ? items.length - 1 : 0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, clear]);

  const choose = (next: Filter) => {
    setFilter(next);
    setChosen(null);
    // Friends can be far away, so their button moves the map to them.
    if (next === 'friends' && friends.length) {
      mapRef.current?.fitBounds([...friends.map((f): [number, number] => [f.latitude, f.longitude]), ...(me ? [[me.lat, me.lon] as [number, number]] : [])], { padding: [70, 70], maxZoom: 14 });
    } else if (next !== 'friends') mapRef.current?.setView([lat, lon], 13);
  };

  const businesses = useMemo(() => (filter === 'friends' && !searching ? [] : found?.businesses ?? []), [filter, searching, found]);
  // A search is about businesses: friends come back when it is cleared.
  const people = useMemo(() => (searching || filter === 'businesses' ? [] : friends), [searching, filter, friends]);
  const selected = businesses.find((b) => b.id === chosen) ?? null;
  const select = useCallback((business: OfferBusiness) => {
    setChosen(business.id);
    setListOpen(true);
    if (business.latitude != null) show([placeOf(business)], Math.max(mapRef.current?.getZoom() ?? 15, 15));
  }, [show]);
  const marker = (business: OfferBusiness) => cluster && (
    <BusinessMarker key={business.id} Marker={parts.Marker} divIcon={cluster.divIcon} lat={Number(business.latitude)} lon={Number(business.longitude)}
      picture={businessPicture(business)} name={business.business_name || t('fullMap.business')} price={markerPrice(business, t)}
      selected={business.id === chosen} onSelect={() => select(business)} />
  );
  const openPanel = (business: OfferBusiness) => setProfile({ ownerId: business.owner_id, view: 'business' });
  const card = (business: OfferBusiness) => (
    <MapResultCard key={business.id} business={business} selected={business.id === chosen}
      onSelect={() => { if (business.id === chosen) setChosen(null); else select(business); }} onOpen={() => openPanel(business)} />
  );
  const wider = widerRadius(km);
  const unplaced = searching ? found?.unplaced ?? [] : [];
  const results = searching && !loading && !failed && found;

  const closeProfile = useCallback(() => setProfile(null), []);
  const viewers = !sharing || sharing.audience === 'private' ? 0 : sharing.audience === 'friends' ? sharing.friends.length : sharing.friends.filter((f) => f.selected).length;
  const empty = !loading && !failed && (
    !searching && (filter === 'friends' ? !friends.length && t('fullMap.noFriends')
      : !businesses.length && (filter === 'businesses' || !friends.length) && t('fullMap.noBusinesses', { km })));

  return createPortal(
    <>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t('fullMap.title')} className="fixed inset-0 bg-background" style={{ zIndex: Z.overlay }}>
        <parts.MapContainer className="isolate" center={center} zoom={13} zoomControl={false} doubleClickZoom={false} style={{ height: '100%', width: '100%' }} ref={mapRef}>
          <parts.TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {me && <ProfilePin Marker={parts.Marker} makeIcon={makeIcon} lat={me.lat} lon={me.lon} label={t('fullMap.you')} color="gold"
            open={() => { if (userId) setProfile({ ownerId: userId, view: 'personal' }); }} preview={nothing} hidePreview={nothing} />}
          {people.map((f) => (
            <parts.Circle key={f.user_id} center={[f.latitude, f.longitude]} radius={FRIEND_AREA_M} interactive={false}
              pathOptions={{ color: HEX.success, fillColor: HEX.success, fillOpacity: 0.12, weight: 1 }} />
          ))}
          {cluster && (
            <cluster.Group key={`${filter}-${search.turn}-${query}-${km}`} maxClusterRadius={searching ? 24 : 50} showCoverageOnHover={false}>
              {businesses.filter((b) => b.id !== chosen).map(marker)}
              {people.map((f) => (
                <ProfilePin key={f.user_id} Marker={parts.Marker} makeIcon={makeIcon} lat={f.latitude} lon={f.longitude} label={f.display_name || t('locationSharing.member')} color="green"
                  open={() => setProfile({ ownerId: f.user_id, view: 'personal' })} preview={nothing} hidePreview={nothing} />
              ))}
            </cluster.Group>
          )}
          {/* Outside the group, so the chosen one is never hidden inside a number. */}
          {selected && marker(selected)}
        </parts.MapContainer>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-raised space-y-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-start justify-between gap-2">
            <form role="search" onSubmit={(event) => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); setSearch((now) => ({ query: text.trim(), km: radiusKm, turn: now.turn + 1 })); }}
              className="pointer-events-auto flex h-11 min-w-0 flex-1 items-center rounded-xl border border-border bg-card shadow-lg focus-within:ring-2 focus-within:ring-ring sm:max-w-96">
              <input type="text" enterKeyHint="search" value={text} onChange={(event) => setText(event.target.value)} maxLength={120}
                aria-label={t('fullMap.searchLabel')} placeholder={t('fullMap.searchHint')} className="h-full min-w-0 flex-1 rounded-xl bg-transparent px-3 text-base outline-none sm:text-sm" />
              {(text || searching) && (
                <button type="button" onClick={clear} aria-label={t('fullMap.clear')} className="flex h-full w-10 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" aria-hidden="true" /></button>
              )}
              <button type="submit" aria-label={t('fullMap.search')} className="flex h-full w-11 shrink-0 items-center justify-center rounded-r-xl bg-primary text-primary-foreground hover:bg-primary-hover"><Search className="h-5 w-5" aria-hidden="true" /></button>
            </form>
            <button ref={closeRef} type="button" onClick={onClose} aria-label={t('fullMap.close')} title={t('fullMap.close')} className={`pointer-events-auto shrink-0 ${ROUND}`}>
              <Minimize2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-start justify-between gap-2">
            {userId && !searching ? (
              <div role="group" aria-label={t('fullMap.show')} className="pointer-events-auto flex min-w-0 rounded-full border border-border bg-card p-1 shadow-lg">
                {FILTERS.map((value) => (
                  <button key={value} type="button" aria-pressed={filter === value} onClick={() => choose(value)}
                    className={`min-h-9 rounded-full px-3 text-xs font-semibold sm:px-4 sm:text-sm ${filter === value ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-secondary'}`}>
                    {t(`fullMap.${value}`)}
                  </button>
                ))}
              </div>
            ) : <span />}
            <div className="pointer-events-auto flex shrink-0 flex-col gap-2">
              <button type="button" onClick={() => mapRef.current?.zoomIn()} aria-label={t('fullMap.zoomIn')} className={ROUND}><Plus className="h-5 w-5" aria-hidden="true" /></button>
              <button type="button" onClick={() => mapRef.current?.zoomOut()} aria-label={t('fullMap.zoomOut')} className={ROUND}><Minus className="h-5 w-5" aria-hidden="true" /></button>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-raised flex flex-col items-center gap-2 p-3 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <div role="status">
            {(loading || failed || empty) && (
              <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-center text-sm shadow-lg">
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? t(searching ? 'fullMap.searching' : 'fullMap.loading') : failed ? t(searching ? 'fullMap.searchFailed' : 'fullMap.failed') : empty}
              </p>
            )}
            {results && <p className="sr-only">{t('fullMap.found', { count: businesses.length, query, km })}</p>}
          </div>
          {results || selected ? (
            <section aria-label={t('fullMap.results')} className="pointer-events-auto flex max-h-[45dvh] w-full flex-col rounded-2xl border border-border bg-card shadow-2xl sm:max-h-[65dvh] sm:w-96 sm:self-start">
              {results && (
                <div className="flex items-center justify-between gap-2 px-3 pt-2">
                  <p className="min-w-0 break-words text-sm font-semibold">{t('fullMap.found', { count: businesses.length, query, km })}</p>
                  <button type="button" onClick={() => setListOpen((open) => !open)} aria-expanded={listOpen} className="flex min-h-10 shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                    {t(listOpen ? 'fullMap.hideList' : 'fullMap.showList')} {listOpen ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              )}
              {(listOpen || !results) && (
                <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
                  {results && !businesses.length && (
                    <div className="px-1 pb-2">
                      <p className="text-sm text-muted-foreground">{t('fullMap.tryOther')}</p>
                      {wider && (
                        <button type="button" onClick={() => setSearch((now) => ({ ...now, km: wider, turn: now.turn + 1 }))}
                          className="mt-2 min-h-11 w-full rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('fullMap.lookFurther', { km: wider })}</button>
                      )}
                    </div>
                  )}
                  <ul className="space-y-1">{results ? businesses.map(card) : selected && card(selected)}</ul>
                  {unplaced.length > 0 && (
                    <>
                      <h2 className="px-2 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{t('fullMap.unplaced')}</h2>
                      <ul className="space-y-1">{unplaced.map((b) => (
                        <MapResultCard key={b.id} business={b} selected={b.id === chosen} onSelect={() => setChosen(b.id === chosen ? null : b.id)} onOpen={() => openPanel(b)} />
                      ))}</ul>
                    </>
                  )}
                </div>
              )}
            </section>
          ) : sharing && !searching && (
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
