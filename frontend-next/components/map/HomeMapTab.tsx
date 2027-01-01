'use client';
import { HEX, Z } from '@/lib/colorTokens';
import SafeImage from '@/components/ui/SafeImage';
import { formatPersonDistance } from '@/lib/personDistance';
import { markerLabelHtml } from "@/lib/mapLabel";
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { entities } from "@/lib/api/entities";
import client from "@/lib/api/client";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, X, Search, Navigation, Loader2 } from "lucide-react";
import ProfilePeek from "@/components/profile/ProfilePeek";
import { toast } from "sonner";
import DistanceRange from "@/components/ui/DistanceRange";
import type { MapSearchPerson } from "@/types/map-search";
import { BUSINESS_CATEGORIES } from "@/lib/businessTemplates";
import { themeTextStyle } from '@/lib/contrast';
import type * as Leaflet from "leaflet";
import type * as ReactLeaflet from "react-leaflet";
import type { DivIconOptions, LeafletMouseEvent, Map as LeafletMap } from "leaflet";
import ProfilePin from "@/components/map/ProfilePin";
import FullScreenMap, { FullScreenButton } from "@/components/map/FullScreenMap";
import { useTranslation } from "react-i18next";
import BusinessMarker from "@/components/map/BusinessMarker";
import MapResultCard from "@/components/map/MapResultCard";
import { businessPicture, markerPrice, nearbyOffers, widerRadius, type NearbyOffers, type OfferBusiness } from "@/lib/nearbyOffers";
import { addStylesheet, DEFAULT_MARKER_ICON, LEAFLET_CSS, MARKER_CLUSTER_CSS, pinIconUrl, type PinColor } from "@/lib/leafletAssets";

// Leaflet modules — assigned after dynamic import inside useEffect
// We CANNOT use require() or static import because Turbopack processes CSS imports at build time
// Instead we use dynamic import() which is truly deferred
let MapContainer: typeof ReactLeaflet.MapContainer | undefined;
let TileLayer: typeof ReactLeaflet.TileLayer | undefined;
let Marker: typeof ReactLeaflet.Marker | undefined;
let Circle: typeof ReactLeaflet.Circle | undefined;
let MarkerClusterGroup: React.ComponentType<{ maxClusterRadius?: number; showCoverageOnHover?: boolean; children?: React.ReactNode }> | undefined;
let L: typeof Leaflet | undefined;
let leafletLoaded = false;

async function loadLeaflet() {
  if (typeof window === "undefined") return;
  if (leafletLoaded && MapContainer && TileLayer && Marker && Circle && MarkerClusterGroup && L) return;
  leafletLoaded = true;
  try {

  // Inject Leaflet CSS via link tags (avoids Turbopack CSS factory issue); our own copy (F-068)
  for (const href of [LEAFLET_CSS, ...MARKER_CLUSTER_CSS]) addStylesheet(href);

  const [rl, leaflet, cluster] = await Promise.all([
    import("react-leaflet"),
    import("leaflet"),
    import("react-leaflet-cluster"),
  ]);

  MapContainer = rl.MapContainer;
  TileLayer = rl.TileLayer;
  Marker = rl.Marker;
  Circle = rl.Circle;
  MarkerClusterGroup = cluster.default as unknown as typeof MarkerClusterGroup;
  const leafletLib = leaflet.default;
  L = leafletLib;

  // Fix default marker icons
    delete (leafletLib.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
  leafletLib.Icon.Default.mergeOptions(DEFAULT_MARKER_ICON);

  } catch (error) {
    leafletLoaded = false;
    MapContainer = TileLayer = Marker = Circle = MarkerClusterGroup = L = undefined;
    throw error;
  }
}

function makeLabeledIcon(label: string, color: PinColor = "blue") {
  const accentColors: Record<string, string> = {
    gold: HEX.brandSecondary, red: HEX.destructive, blue: HEX.primary, green: HEX.success,
  };
  const accent = accentColors[color];
  // Escaped: names come from the database and this HTML is set with innerHTML (audit F-057).
  const truncated = markerLabelHtml(label);

  const bubbleHtml = `
    <div style="
      position:absolute;bottom:49px;left:50%;transform:translateX(-50%);
      background:#fff;color:${HEX.inverse};font-size:11px;font-weight:700;
      font-family:system-ui,sans-serif;white-space:nowrap;padding:5px 10px;
      border-radius:10px;box-shadow:0 3px 10px rgba(0,0,0,0.25);
      pointer-events:none;line-height:1.4;border:1.5px solid ${accent};z-index:2;
    ">
      ${truncated}
      <div style="position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);
        width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;
        border-top:9px solid ${accent};"></div>
      <div style="position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);
        width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;
        border-top:8px solid #fff;"></div>
    </div>`;

  const pinHtml = `
    <img loading="lazy" src="${pinIconUrl(color)}" alt="" width="25" height="41"
      style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);z-index:1;" />`;

  if (!L) return undefined;
  return new L.DivIcon({
    className: "",
    html: `<div style="position:relative;width:120px;height:41px;overflow:visible;">
      ${bubbleHtml}${pinHtml}</div>`,
    iconSize:   [120, 41],
    iconAnchor: [60, 41],
  });
}

/** Made once Leaflet is loaded. One stable function, so markers are not redrawn on every render. */
const makeDivIcon = (options: DivIconOptions) => L!.divIcon(options);
const placeOf = (business: OfferBusiness): [number, number] => [Number(business.latitude), Number(business.longitude)];

type NearbyPerson = MapSearchPerson;

/** Hover position: the pin's screen rectangle, or the pointer when it cannot be found. */
function pinPosition(e: LeafletMouseEvent): { x: number; y: number } {
  const target = e.originalEvent.target as Element | null;
  const rect = target?.closest?.(".leaflet-marker-icon")?.getBoundingClientRect();
  return { x: rect ? rect.left + rect.width / 2 : e.originalEvent.clientX, y: rect ? rect.top : e.originalEvent.clientY };
}

interface HoverData {
  ownerId: string;
  view: "personal" | "business";
  name: string;
  category?: string | null;
  avatarUrl?: string | null;
  distanceKm?: number;
  x: number;
  y: number;
}

function MarkerHoverCard({ data }: { data: HoverData }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      entities.UserProfile.filter({ user_id: data.ownerId }).catch(() => []),
      entities.Post.filter({ author_id: data.ownerId }, "-created_at", 3).catch(() => []),
    ]).then(([profiles, userPosts]) => {
      if (cancelled) return;
      if (profiles.length) setProfile(profiles[0]);
      setPosts(userPosts);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [data.ownerId]);

  const cardW = 230;
  const left = Math.min(Math.max(data.x - cardW / 2, 8), window.innerWidth - cardW - 8);
  const pinTipY = data.y + 41;
  const top = Math.max(pinTipY - 12 - 200, 8);

  const accentColor =
    data.view === "business" ? HEX.brandSecondary :
    data.view === "personal" ? HEX.primary : HEX.success;

  return createPortal(
    <div style={{ position: "fixed", left, top, width: cardW, zIndex: Z.overlay, pointerEvents: "none" }}>
      <motion.div
        initial={{ y: 8, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 4, scale: 0.95 }}
        transition={{ duration: 0.08 }}
        style={{ position: "relative", backgroundColor: "hsl(var(--card))", opacity: 1 }}
        className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl overflow-visible"
      >
        <div style={{ height: 3, background: accentColor, borderRadius: "12px 12px 0 0" }} />
        <div className="flex items-center gap-2.5 px-3 pt-2.5 pb-2">
          <div className="w-9 h-9 rounded-xl shrink-0 overflow-hidden flex items-center justify-center text-white font-bold text-sm"
            style={{ background: `linear-gradient(135deg, ${accentColor}cc, ${accentColor})` }}>
            {profile?.avatar_url
              ? <SafeImage fill={false} width={800} height={600} loading="lazy" src={profile.avatar_url} alt={`${data.name || 'User'}'s avatar`} className="w-full h-full object-cover" />
              : (data.name?.charAt(0) ?? "?")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate leading-tight">{data.name}</p>
            {data.category && <p className="text-[10px] text-muted-foreground truncate">{data.category}</p>}
            {data.distanceKm != null && (
              <p className="biz-text text-[10px] font-semibold" style={{ ...themeTextStyle(accentColor) }}>
                📍 {data.distanceKm < 1 ? `${Math.round(data.distanceKm * 1000)}m` : `${data.distanceKm.toFixed(1)} km`} away
              </p>
            )}
          </div>
        </div>
        {loading ? (
          <div className="px-3 pb-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <div className="w-3 h-3 border border-t-primary rounded-full animate-spin"
              style={{ borderColor: `${accentColor}44`, borderTopColor: accentColor }} />
            Loading feed…
          </div>
        ) : posts.length > 0 ? (
          <div className="border-t border-border/40 px-3 py-2 space-y-1">
            {posts.slice(0, 2).map((p: any) => (
              <p key={p.id} className="text-[10px] text-muted-foreground leading-relaxed line-clamp-2">
                {p.content?.slice(0, 80)}{(p.content?.length ?? 0) > 80 ? "…" : ""}
              </p>
            ))}
          </div>
        ) : (
          <div className="px-3 pb-3 text-[10px] text-muted-foreground">No posts yet</div>
        )}
        <div className="px-3 pb-2 text-[9px] text-center text-muted-foreground">
          Double-click to open full profile
        </div>
        <div style={{ position:"absolute",bottom:-8,left:"50%",transform:"translateX(-50%)",
          width:0,height:0,borderLeft:"9px solid transparent",borderRight:"9px solid transparent",
          borderTop:"9px solid hsl(var(--border))" }} />
        <div style={{ position:"absolute",bottom:-6,left:"50%",transform:"translateX(-50%)",
          width:0,height:0,borderLeft:"8px solid transparent",borderRight:"8px solid transparent",
          borderTop:"8px solid hsl(var(--card))" }} />
      </motion.div>
    </div>,
    document.body
  );
}

const DEFAULT_CENTER: [number, number] = [9.005401, 38.763611];
/** The kinds of business offered as a one-tap search. The saved word finds them all; "other" would find nothing useful. */
const KINDS = BUSINESS_CATEGORIES.filter(({ value }) => value !== "other")
  .map(({ value, label, icon }) => ({ value, label, Icon: icon, words: value === "realestate" ? "real estate" : value }));

/** "@hana" or "people near me" looks for people instead of businesses. */
const PEOPLE_SEARCH = /^@|^(people|person|user|profile|find person)\b/i;

// Nearby person card for people search results
function NearbyPersonCard({ person, onOpenProfile }: { person: NearbyPerson; onOpenProfile: () => void }) {
  const accentColor = HEX.success;
  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-success flex items-center justify-center text-white font-bold text-sm">
          {person.avatar_url
            ? <SafeImage fill={false} width={800} height={600} loading="lazy" src={person.avatar_url} alt="" className="w-full h-full object-cover" />
            : (person.display_name?.charAt(0) ?? "U")}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate">{person.display_name}</p>
          {person.headline && <p className="text-xs text-muted-foreground truncate">{person.headline}</p>}
          {formatPersonDistance(person.distance_km) && (
            <p className="biz-text text-xs font-semibold" style={{ ...themeTextStyle(accentColor) }}>
              📍 {formatPersonDistance(person.distance_km)}
            </p>
          )}
        </div>
        <button
          onClick={onOpenProfile}
          className="px-3 py-1.5 rounded-full bg-success text-white text-xs font-semibold hover:bg-success/90 transition-colors shrink-0"
        >
          View
        </button>
      </div>
    </div>
  );
}

export interface HomeMapTabProps {
  user: any;
}

export default function HomeMapTab({ user }: HomeMapTabProps) {
  const { t } = useTranslation();
  const [leafletReady, setLeafletReady] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [nearbyRadius, setNearbyRadius] = useState(10);
  const locationRequested = useRef(false);

  const [text, setText] = useState("");
  /** What was asked for: `turn` lets the same words be searched again after a failure. */
  const [search, setSearch] = useState({ query: "", turn: 0 });
  const [found, setFound] = useState<NearbyOffers | null>(null);
  const [people, setPeople] = useState<NearbyPerson[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const mapBoxRef = useRef<HTMLDivElement>(null);
  const [locating, setLocating] = useState(false);

  const [selectedMarker, setSelectedMarker] = useState<{ ownerId: string; view: "personal" | "business" } | null>(null);
  const [hoverCard, setHoverCard] = useState<HoverData | null>(null);
  const [fullScreen, setFullScreen] = useState(false);
  const closeFullScreen = useCallback(() => setFullScreen(false), []);

  // Load Leaflet async — only runs client-side, sets leafletReady when done
  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then(() => { if (!cancelled) setLeafletReady(true); })
      .catch(() => { if (!cancelled) setNearbyError("Map failed to load. Check your connection and try again."); });
    return () => { cancelled = true; };
  }, []);

  const requestLocation = useCallback(() => {
    setNearbyError(null);
    setLocating(true);
    if (!navigator.geolocation) {
      setNearbyError("Location not supported by your browser.");
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLocation(loc);
        setLocating(false);
        toast.success("Location found!");
      },
      () => {
        const loc = { lat: 9.0192, lon: 38.7525 };
        setUserLocation(loc);
        setLocating(false);
        setNearbyError("Unable to detect location. Please enable location access.");
      },
      { timeout: 8000 }
    );
  }, []);

  useEffect(() => {
    if (!locationRequested.current) {
      locationRequested.current = true;
      requestLocation();
    }
  }, [requestLocation]);

  const [lat, lon] = userLocation ? [userLocation.lat, userLocation.lon] : DEFAULT_CENTER;
  const { query } = search;
  const isPeopleSearch = PEOPLE_SEARCH.test(query);
  const peopleWords = query.replace(/^@/, "").trim();

  /** Moves the map so these places, with the names under them, are inside it. */
  const show = useCallback((places: Array<[number, number]>, maxZoom: number) => {
    mapRef.current?.fitBounds(places, { paddingTopLeft: [60, 60], paddingBottomRight: [60, 65], maxZoom });
  }, []);

  // A place that was just found, or found again with "Locate me", is brought to the middle.
  useEffect(() => {
    if (userLocation) mapRef.current?.setView([userLocation.lat, userLocation.lon], 13);
  }, [userLocation]);

  // One search for the whole app's maps: the same businesses as the full-screen map (GET /api/maps/nearby/offers).
  // It runs again when the distance or the place changes, and an older answer never replaces a newer one.
  useEffect(() => {
    setFound(null);
    setPeople(null);
    setChosen(null);
    setSearchFailed(false);
    setSearchLoading(Boolean(query));
    if (!query) return undefined;
    let live = true;
    const run = isPeopleSearch
      // People are listed with a rounded distance only; they get no map pins.
      ? client.get("/api/search", { params: { q: peopleWords, type: "users", lat, lon, radius_km: nearbyRadius, limit: 30 } })
        .then((res) => { if (live) setPeople(Array.isArray(res.data?.users) ? res.data.users : []); })
      : nearbyOffers({ q: query, lat, lon, radiusKm: nearbyRadius }).then((data) => {
        if (!live) return;
        setFound(data);
        // The nearest ones and the viewer. One far away would make the others too small to see.
        show([[lat, lon], ...data.businesses.slice(0, 8).map(placeOf)], data.businesses.length ? 15 : 13);
      });
    run.catch(() => { if (live) setSearchFailed(true); }).finally(() => { if (live) setSearchLoading(false); });
    return () => { live = false; };
  }, [search, query, isPeopleSearch, peopleWords, lat, lon, nearbyRadius, show]);

  // On a phone the map is mostly below the screen, so the answer would appear out of sight.
  useEffect(() => {
    if (search.query) mapBoxRef.current?.scrollIntoView?.({ block: "start" });
  }, [search]);

  const startSearch = (words: string) => {
    setText(words);
    setSearch((now) => ({ query: words.trim(), turn: now.turn + 1 }));
  };
  const clearSearch = () => {
    startSearch("");
    mapRef.current?.setView([lat, lon], 13);
  };

  const businesses = useMemo(() => found?.businesses ?? [], [found]);
  const selected = businesses.find((b) => b.id === chosen) ?? null;
  const select = (business: OfferBusiness) => {
    setChosen(business.id);
    if (business.latitude != null) show([placeOf(business)], Math.max(mapRef.current?.getZoom() ?? 15, 15));
  };
  const marker = (business: OfferBusiness, Marker: typeof ReactLeaflet.Marker) => (
    <BusinessMarker key={business.id} Marker={Marker} divIcon={makeDivIcon} lat={Number(business.latitude)} lon={Number(business.longitude)}
      picture={businessPicture(business)} name={business.business_name || t("fullMap.business")} price={markerPrice(business, t)}
      selected={business.id === chosen} onSelect={() => select(business)} />
  );
  const card = (business: OfferBusiness) => (
    <MapResultCard key={business.id} business={business} selected={business.id === chosen}
      onSelect={() => { if (business.id === chosen) setChosen(null); else select(business); }}
      onOpen={() => setSelectedMarker({ ownerId: business.owner_id, view: "business" })} />
  );
  const wider = widerRadius(nearbyRadius);

  // The map parts, once Leaflet has loaded (local names keep the narrowing inside callbacks).
  const map = leafletReady && MapContainer && TileLayer && Marker && Circle && MarkerClusterGroup
    ? { MapContainer, TileLayer, Marker, Circle, MarkerClusterGroup }
    : null;
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="nearby"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="space-y-3"
      >
        {/* ── Search bar ── */}
        <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); startSearch(text); }}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            enterKeyHint="search"
            maxLength={120}
            aria-label={t("fullMap.searchLabel")}
            placeholder={t("fullMap.searchHint")}
            value={text}
            onChange={e => setText(e.target.value)}
            className="w-full pl-9 pr-24 h-11 rounded-full border border-border/60 bg-card text-base sm:text-sm outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
          />
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {(text || query) && (
              <button type="button" onClick={clearSearch} aria-label={t("fullMap.clear")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary text-muted-foreground transition-colors">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button type="submit" aria-label={t("fullMap.search")} className="flex h-9 w-11 items-center justify-center bg-primary hover:bg-primary-hover text-primary-foreground rounded-full transition-colors">
              {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Search className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </form>

        {/* ── Radius + Re-locate row ── */}
        <div className="flex items-center gap-2 flex-wrap">
          <DistanceRange id="map-distance" value={nearbyRadius} onChange={(km) => setNearbyRadius(km ?? 10)} className="min-w-0 flex-1 basis-56" />
          <button
            onClick={requestLocation}
            disabled={locating}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border/50 text-xs font-medium text-muted-foreground hover:bg-secondary transition-all"
          >
            {locating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
            Locate me
          </button>
        </div>

        {/* ── Kinds of business: one tap searches for it ── */}
        {!query && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {KINDS.map(({ value, label, Icon, words }) => (
              <button
                key={value}
                type="button"
                onClick={() => startSearch(words)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all bg-card border border-border/50 text-muted-foreground hover:bg-secondary"
              >
                <Icon className="w-3 h-3" aria-hidden="true" />
                {t(`businessType.older.${value}`, { defaultValue: label })}
              </button>
            ))}
          </div>
        )}

        {nearbyError && (
          <p className="text-xs text-muted-foreground px-1 flex items-center gap-1">
            <MapPin className="w-3 h-3" /> {nearbyError}
          </p>
        )}

        {/* ── Embedded Map ── */}
        <div ref={mapBoxRef} className="scroll-mt-32 rounded-2xl overflow-hidden border border-border/50 shadow-sm relative" style={{ height: "340px" }}>
          {/* A business marker opens its card below, so this is only true before a search. */}
          {!query && <div className="absolute top-2 left-1/2 -translate-x-1/2 z-raised pointer-events-none">
            <span
              className="flex items-center gap-1.5 px-3 py-1 bg-card text-card-foreground border border-border text-[11px] font-medium rounded-full shadow-lg whitespace-nowrap"
              style={{ backgroundColor: "hsl(var(--card))", opacity: 1 }}
            >
              <span className="text-primary" aria-hidden="true">👆</span> {t("nearby.pinHint")}
            </span>
          </div>}

          {map && <FullScreenButton onClick={() => { setHoverCard(null); setFullScreen(true); }} />}

          {!map ? (
            <div className="w-full h-full flex items-center justify-center bg-secondary/30">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
          <map.MapContainer
            ref={mapRef}
            className="isolate"
            center={[lat, lon]}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
            doubleClickZoom={false}
          >
            <map.TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {userLocation && user && (
              <>
                <ProfilePin
                  Marker={map.Marker}
                  makeIcon={makeLabeledIcon}
                  lat={userLocation.lat}
                  lon={userLocation.lon}
                  label={user.full_name ?? "You"}
                  color="gold"
                  open={() => { setSelectedMarker({ ownerId: user.id, view: "personal" }); }}
                  hidePreview={() => setHoverCard(null)}
                  preview={(e) => {
                    setHoverCard({ ownerId: user.id, view: "personal", name: user.full_name ?? "You", ...pinPosition(e) });
                  }}
                />
                <map.Circle
                  center={[userLocation.lat, userLocation.lon]}
                  radius={nearbyRadius * 1000}
                  pathOptions={{ color: HEX.primary, fillColor: HEX.primary, fillOpacity: 0.06, weight: 1.5, dashArray: "6" }}
                />
              </>
            )}

            <map.MarkerClusterGroup key={`${search.turn}-${nearbyRadius}`} maxClusterRadius={24} showCoverageOnHover={false}>
              {businesses.filter((b) => b.id !== chosen).map((b) => marker(b, map.Marker))}
            </map.MarkerClusterGroup>
            {/* Outside the group, so the chosen one is never hidden inside a number. */}
            {selected && marker(selected, map.Marker)}
          </map.MapContainer>
          )}
        </div>

        {map && fullScreen && <FullScreenMap parts={map} makeIcon={makeLabeledIcon} center={[lat, lon]} me={userLocation} radiusKm={nearbyRadius}
          initialQuery={isPeopleSearch ? "" : query} onClose={closeFullScreen} />}

        {/* ProfilePeek modal */}
        {selectedMarker && (
          <ProfilePeek
            key={selectedMarker.ownerId}
            authorId={selectedMarker.ownerId}
            initialView={selectedMarker.view}
            onClose={() => setSelectedMarker(null)}
          />
        )}

        {/* Hover card */}
        <AnimatePresence>
          {hoverCard && <MarkerHoverCard data={hoverCard} />}
        </AnimatePresence>

        {/* ── What was found ── */}
        <p role="status" className={query ? "break-words px-1 text-sm font-semibold" : "sr-only"}>
          {!query ? "" : searchLoading ? t("fullMap.searching") : searchFailed ? t("fullMap.searchFailed")
            : people ? t("homeMap.people", { count: people.length, query: peopleWords, km: nearbyRadius })
            : found ? t("fullMap.found", { count: businesses.length, query, km: nearbyRadius }) : ""}
        </p>

        {people?.map(u => (
          <NearbyPersonCard key={u.user_id} person={u} onOpenProfile={() => setSelectedMarker({ ownerId: u.user_id, view: "personal" })} />
        ))}

        {query && !searchLoading && (found ? !businesses.length : people && !people.length) && (
          <div className="rounded-2xl border border-border/50 bg-card p-4">
            {found && <p className="text-sm text-muted-foreground">{t("fullMap.tryOther")}</p>}
            {wider && (
              <button type="button" onClick={() => setNearbyRadius(wider)}
                className="mt-2 min-h-11 w-full rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t("fullMap.lookFurther", { km: wider })}</button>
            )}
          </div>
        )}

        {found && (businesses.length > 0 || found.unplaced.length > 0) && (
          <section aria-label={t("fullMap.results")} className="rounded-2xl border border-border/50 bg-card p-2">
            <ul className="space-y-1">{businesses.map(card)}</ul>
            {found.unplaced.length > 0 && (
              <>
                <h2 className="px-2 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{t("fullMap.unplaced")}</h2>
                <ul className="space-y-1">{found.unplaced.map((b) => (
                  <MapResultCard key={b.id} business={b} selected={b.id === chosen} onSelect={() => setChosen(b.id === chosen ? null : b.id)}
                    onOpen={() => setSelectedMarker({ ownerId: b.owner_id, view: "business" })} />
                ))}</ul>
              </>
            )}
          </section>
        )}

        {/* ── Before a search ── */}
        {!query && (
          <div className="text-center px-4 py-12 bg-card rounded-2xl border border-border/50">
            <MapPin className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-lg font-bold">{t("homeMap.emptyTitle")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("homeMap.emptyBody")}</p>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
