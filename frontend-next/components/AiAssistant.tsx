'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from "react";
import { X, Send, RotateCcw, Wifi, WifiOff, Compass, Square, Copy, Check, Package, Store, Globe, FileText, Sparkles } from "lucide-react";
import Link from "next/link";
import AssistantMarkdown, { isSafeAppHref } from "@/components/ai/AssistantMarkdown";
import client from "@/lib/api/client";
import { streamAiChat, StreamFailedError } from "@/lib/ai/streamChat";
import { offlineAnswer } from "@/lib/aiOffline";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/AuthContext";
import { usePathname } from "next/navigation";
import { apiErrorBody, apiErrorMessage } from '@/lib/apiErrorMessage';
import { BRAND } from '@/lib/brandAssets';
import QuickActions from '@/components/QuickActions';
import { LAUNCHER_RING } from '@/lib/launcherStyle';
import { tx } from '@/lib/tx';

interface AssistantSourceLink {
  label: string;
  href: string;
  kind: "product" | "business" | "site" | "order" | "page";
}

interface Message {
  role: "user" | "assistant";
  content: string;
  offline?: boolean; // true if answered by local engine
  ts: number;        // timestamp for display
  /** App pages the reply cites (from the server's workspace data). */
  sources?: AssistantSourceLink[];
  /** Follow-up questions offered as chips under the latest reply. */
  suggestions?: string[];
  /** True while the reply is still arriving (never persisted). */
  streaming?: boolean;
}

const SOURCE_ICONS = { product: Package, business: Store, site: Globe, order: FileText, page: FileText } as const;

/** The id or slug in the current URL for pages the assistant can read about. */
function getGuideEntityId(pathname: string): string | undefined {
  const match = pathname.match(/^\/(?:products|showrooms|showroom)\/([A-Za-z0-9-]{1,80})$/);
  return match && match[1] !== "create" && match[1] !== "edit" ? match[1] : undefined;
}

const STORAGE_KEY = "nodbusiness_ai_history";
const MAX_STORED = 60;
const ASSISTANT_BUTTON_SIZE = 56;

function getAssistantViewportSize() {
  return {
    width: Math.max(1, Math.min(window.innerWidth, window.visualViewport?.width ?? window.innerWidth)),
    height: Math.max(1, Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight)),
  };
}

function readSafeAreaBottom(): number {
  try {
    const probe = document.createElement('div');
    probe.dataset.aiSafeAreaProbe = 'true';
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)';
    document.body.appendChild(probe);
    const inset = Number.parseFloat(window.getComputedStyle(probe).paddingBottom);
    probe.remove();
    return Number.isFinite(inset) ? inset : 0;
  } catch {
    return 0;
  }
}

/** The app's sticky top bar (AppLayout header, h-14). */
const APP_HEADER_HEIGHT = 56;
/** The page-guide launcher sits this far above the assistant button. */
const GUIDE_LAUNCHER_OFFSET = 72;

export function clampAssistantPosition(position: { x: number; y: number }, viewportWidth: number, viewportHeight: number, safeAreaBottom = 0) {
  const edgeMargin = 8;
  // Never on top of the top bar (owner, 15 Nov 2026: the assistant covered the
  // logo): the guide launcher above the button must clear it too.
  const minY = APP_HEADER_HEIGHT + edgeMargin + GUIDE_LAUNCHER_OFFSET;
  // On screens narrower than md (768px) the mobile bottom nav bar is 64px tall.
  // Reserve that space so the button never lands behind it.
  const mobileNavHeight = viewportWidth < 768 ? 64 : 0;
  const maxX = Math.max(0, viewportWidth - ASSISTANT_BUTTON_SIZE - edgeMargin);
  const maxY = Math.max(0, viewportHeight - ASSISTANT_BUTTON_SIZE - safeAreaBottom - mobileNavHeight - edgeMargin);
  return {
    x: Math.min(Math.max(edgeMargin, position.x), maxX),
    y: Math.min(Math.max(minY, position.y), Math.max(minY, maxY)),
  };
}

function getGuidePage(pathname: string): string {
  const dynamicRoutes: Array<[RegExp, string]> = [
    [/^\/products\/[^/]+$/, "/products/[id]"],
    [/^\/profile\/[^/]+$/, "/profile/[id]"],
    [/^\/p\/[^/]+$/, "/p/[username]"],
    [/^\/showrooms\/[^/]+$/, "/showrooms/[id]"],
    [/^\/showroom\/[^/]+(?:\/(?:shop|menu|services|work|about|contact))?$/, "/showroom/[slug]"],
    [/^\/hashtag\/[^/]+$/, "/hashtag/[name]"],
    [/^\/messages\/[^/]+$/, "/messages/[id]"],
  ];
  return dynamicRoutes.find(([pattern]) => pattern.test(pathname))?.[1]
    ?? (pathname.length <= 80 ? pathname : "current app page");
}

function getViewportClass(): "compact" | "medium" | "wide" {
  if (window.innerWidth < 640) return "compact";
  if (window.innerWidth < 1024) return "medium";
  return "wide";
}

function AssistantLogo({ size = "sm", animated = false }: { size?: "xs" | "sm" | "md"; animated?: boolean }) {
  const sizeClass = size === "md" ? "w-11 h-11" : size === "sm" ? "w-7 h-7" : "w-6 h-6";
  const imageClass = size === "md" ? "w-9 h-9" : size === "sm" ? "w-5 h-5" : "w-4 h-4";

  return (
    <span
      className={`${sizeClass} ai-logo-orb ${animated ? "ai-logo-orb-active" : ""} relative inline-flex items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-white/35`}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={BRAND.iconOnBlue} alt="" width={44} height={44} className={`${imageClass} rounded-full object-contain`} />
      {animated && <span className="ai-logo-blink" />}
    </span>
  );
}

/** The face of a floating button: its two words, always in view and still (owner, 29 Dec 2026). */
function LauncherWords({ first, second }: { first: string; second: string }) {
  return (
    <span data-launcher-words="" aria-hidden="true"
      className="flex h-full w-full flex-col items-center justify-center rounded-full bg-primary text-primary-foreground">
      {/* The space keeps the words apart, matching the button's name (WCAG 2.5.3 Label in Name). */}
      <span className="text-[13px] font-extrabold leading-none">{first}</span>{' '}
      <span className="mt-0.5 text-[10px] font-bold leading-none">{second}</span>
    </span>
  );
}

/** Load persisted messages from localStorage */
function loadHistory(storageKey: string): Message[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Save messages to localStorage, keeping the last MAX_STORED */
function saveHistory(storageKey: string, messages: Message[]) {
  try {
    const settled = messages.filter((m) => !m.streaming || m.content).map(({ streaming: _streaming, ...m }) => m);
    localStorage.setItem(storageKey, JSON.stringify(settled.slice(-MAX_STORED)));
  } catch {}
}

/** Format a timestamp as "Today HH:MM" or "DD/MM HH:MM" */
function fmtTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return time;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${time}`;
}

/**
 * On the landing page the floating Page guide and assistant buttons stay out of
 * the hero (owner, 2026-11-14; audit F-061): on phones they covered "Try demo".
 * They appear once less than 40% of the hero's height is on screen.
 */
export function useHiddenOverLandingHero(pathname: string | null): boolean {
  const onLanding = pathname === '/landing' || pathname === '/';
  const [hidden, setHidden] = useState(onLanding);
  useEffect(() => {
    if (!onLanding) { setHidden(false); return; }
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.querySelector('[data-testid="landing-hero"]');
      if (!hero) { setHidden(false); return; }
      const r = hero.getBoundingClientRect();
      const shown = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
      setHidden(shown >= r.height * 0.4);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [onLanding]);
  return hidden;
}

/** Phones: below Tailwind's `md`, where the page margin is 20 px and the buttons sit over the text. */
const PHONE_MAX_WIDTH = 767;
/** How far the page moves down before the buttons tuck: first a longer way, so their words are seen. */
const TUCK_AFTER_SHOWN = 160;
const TUCK_AFTER = 8;

/**
 * On the landing page on phones the floating buttons covered the ends of lines.
 * They tuck into the page's side margin while the visitor scrolls down and come
 * back on scrolling up (decision 2026-12-29, "On phones the landing page's
 * floating buttons tuck aside while you scroll down").
 */
function useTuckedWhileScrollingDown(active: boolean) {
  const [tucked, setTucked] = useState(false);
  // `turn` is the highest point since the buttons came out, or the lowest since they tucked.
  const track = useRef({ tucked: false, turn: 0, after: TUCK_AFTER_SHOWN, height: 0 });
  const show = useCallback(() => {
    track.current = { tucked: false, turn: window.scrollY, after: TUCK_AFTER_SHOWN, height: document.documentElement.scrollHeight };
    setTucked(false);
  }, []);
  useEffect(() => {
    if (!active) return;
    show();
    const onScroll = () => {
      const now = track.current;
      if (window.innerWidth > PHONE_MAX_WIDTH) { if (now.tucked) show(); return; }
      // Without the clamp, Safari's bounce at the end of the page counts as scrolling up.
      const height = document.documentElement.scrollHeight;
      const y = Math.max(0, Math.min(window.scrollY, height - window.innerHeight));
      // When something above gets shorter, the browser moves the page up by as much to keep the
      // reader's place (scroll anchoring), in this event or the next. That is not scrolling up.
      const shrunk = Math.max(0, now.height - height);
      now.height = height;
      now.turn = now.tucked ? Math.max(now.turn, y) - shrunk : Math.min(now.turn, y);
      const change = now.tucked ? y < now.turn - TUCK_AFTER : y > now.turn + now.after;
      if (!change) return;
      track.current = { tucked: !now.tucked, turn: y, after: TUCK_AFTER, height };
      setTucked(!now.tucked);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [active, show]);
  return { tucked: active && tucked, show };
}

/** Leaves 18 px in view, inside the 20 px margin. The invisible strip makes the tap area 24 px wide
 *  (WCAG 2.5.8), a swipe that starts on it scrolls the page, and keyboard focus brings the button out. */
const TUCKED_CLASS = 'touch-auto translate-x-[58px] focus-visible:translate-x-0 before:absolute before:inset-y-0 before:-left-1.5 before:w-6';

function AiAssistantWidget() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const pathname = usePathname();
  const historyKey = `${STORAGE_KEY}:${user?.id ?? "guest"}:${user?.is_demo ? "demo" : "real"}`;
  const historyKeyRef = useRef(historyKey);
  historyKeyRef.current = historyKey;
  // Signed-in people get prompts that use their own data; guests get the
  // general how-to questions (the online guide needs sign-in).
  const SUGGESTIONS = user
    ? [t('ai.smartSuggestion1'), t('ai.smartSuggestion2'), t('ai.smartSuggestion3'), t('ai.smartSuggestion4')]
    : [t('ai.suggestion1'), t('ai.suggestion2'), t('ai.suggestion3'), t('ai.suggestion4')];
  const [copiedTs, setCopiedTs] = useState<number | null>(null);
  const copyReply = (m: Message) => {
    void navigator.clipboard?.writeText(m.content).then(() => {
      setCopiedTs(m.ts);
      setTimeout(() => setCopiedTs((current) => (current === m.ts ? null : current)), 1500);
    }).catch(() => undefined);
  };
  const [open, setOpen] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [historyReadyKey, setHistoryReadyKey] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(true);
  const [tourActive, setTourActive] = useState(false);
  const tourActiveRef = useRef(false);
  const previousPathname = useRef(pathname);
  const hiddenOverHero = useHiddenOverLandingHero(pathname);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Draggable position state
  const STORAGE_POS_KEY = "nodbusiness_ai_pos";
  const defaultPos = { x: -1, y: -1 }; // -1 means "use CSS default"
  const [pos, setPos] = useState(defaultPos);
  // posReady prevents applying a saved position until the layout effect has
  // clamped it to the current viewport — avoids a flash where the button
  // is briefly off-screen on a smaller viewport than where it was saved.
  const [posReady, setPosReady] = useState(false);
  const dragging = useRef(false);
  const didDrag = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragOrigin = useRef({ x: 0, y: 0 });
  const posRef = useRef(pos);
  const safeAreaBottomRef = useRef(0);
  posRef.current = pos;
  const btnRef = useRef<HTMLButtonElement>(null);
  // A button someone dragged elsewhere stays where they put it.
  const { tucked, show: showButtons } = useTuckedWhileScrollingDown(
    (pathname === '/landing' || pathname === '/') && !hiddenOverHero && !open && posReady && pos.x < 0,
  );
  const pressedTucked = useRef(false);
  /** The first tap on a tucked button only brings the buttons back. */
  const tapBroughtBack = () => {
    if (!pressedTucked.current) return false;
    pressedTucked.current = false;
    showButtons();
    return true;
  };

  // Track whether the Page Guide feature is enabled.
  // Start false (safe for SSR), then read localStorage after mount so we pick
  // up whatever PageGuide already persisted, and keep in sync via the custom
  // event for future changes.  This removes the timing dependency: it doesn't
  // matter which component mounts first — the localStorage read wins if
  // PageGuide's effect already fired, and the event wins if it fires later.
  const [pageGuideEnabled, setPageGuideEnabled] = useState(false);
  useEffect(() => {
    // Sync from storage first (covers: PageGuide ran its effect before us).
    try {
      if (localStorage.getItem('nodbusiness_page_guide_enabled') === 'true') {
        setPageGuideEnabled(true);
      }
    } catch {}
    // Keep in sync via the live event (covers: PageGuide fires after us).
    const handler = (e: Event) => {
      const val = (e as CustomEvent<{ enabled: boolean }>).detail?.enabled ?? false;
      setPageGuideEnabled(val);
    };
    window.addEventListener('nodbusiness:page-guide-enabled', handler);
    return () => window.removeEventListener('nodbusiness:page-guide-enabled', handler);
  }, []);
  // Pages that hide the floating launcher (Studio on phones) open the chat from their own menu.
  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener('nodbusiness:open-assistant', openChat);
    return () => window.removeEventListener('nodbusiness:open-assistant', openChat);
  }, []);

  // Load saved position
  useLayoutEffect(() => {
    try {
      safeAreaBottomRef.current = readSafeAreaBottom();
      const saved = localStorage.getItem(STORAGE_POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { x?: unknown; y?: unknown };
        if (typeof parsed.x === 'number' && Number.isFinite(parsed.x) && typeof parsed.y === 'number' && Number.isFinite(parsed.y)) {
          const viewport = getAssistantViewportSize();
          const next = clampAssistantPosition({ x: parsed.x, y: parsed.y }, viewport.width, viewport.height, safeAreaBottomRef.current);
          posRef.current = next;
          setPos(next);
          localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(next));
        }
      }
    } catch {}
    // Mark position as ready — from this point on it's safe to apply inline
    // left/top styles because the position has been clamped to the current viewport.
    setPosReady(true);
  }, []);

  // A position saved on a large viewport can be outside a smaller window.
  // Keep the draggable launcher reachable after resize, rotation, or docking DevTools.
  useEffect(() => {
    const keepLauncherVisible = () => {
      safeAreaBottomRef.current = readSafeAreaBottom();
      const viewport = getAssistantViewportSize();
      setViewportSize(viewport);
      setPos(current => {
        if (current.x < 0 || current.y < 0) return current;
        const next = clampAssistantPosition(current, viewport.width, viewport.height, safeAreaBottomRef.current);
        posRef.current = next;
        if (next.x !== current.x || next.y !== current.y) {
          try { localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(next)); } catch {}
        }
        return next;
      });
    };
    window.addEventListener('resize', keepLauncherVisible);
    window.visualViewport?.addEventListener('resize', keepLauncherVisible);
    return () => {
      window.removeEventListener('resize', keepLauncherVisible);
      window.visualViewport?.removeEventListener('resize', keepLauncherVisible);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    pressedTucked.current = tucked;
    if (tucked || open || e.button !== 0) return;
    dragging.current = true;
    didDrag.current = false;
    dragOrigin.current = { x: e.clientX, y: e.clientY };
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragging.current) return;
      if (Math.hypot(e.clientX - dragOrigin.current.x, e.clientY - dragOrigin.current.y) > 4) didDrag.current = true;
      if (!didDrag.current) return;
      e.preventDefault();
      const viewport = getAssistantViewportSize();
      const { x: newX, y: newY } = clampAssistantPosition(
        { x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y },
        viewport.width,
        viewport.height,
        safeAreaBottomRef.current,
      );
      const next = { x: newX, y: newY };
      posRef.current = next;
      setPos(next);
    };
    const onUp = (cancelled = false) => {
      if (dragging.current) {
        dragging.current = false;
        try {
          if (posRef.current.x >= 0 && posRef.current.y >= 0) {
            localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(posRef.current));
          }
        } catch {}
        if (cancelled) didDrag.current = false;
      }
    };
    const onPointerUp = () => onUp();
    const onPointerCancel = () => onUp(true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  // Compute button style based on drag position.
  // Only apply inline left/top after posReady — this prevents a flash where a
  // position saved on a large screen is rendered off-screen before the layout
  // effect clamps it to the current (smaller) viewport.
  const btnStyle: React.CSSProperties = posReady && pos.x >= 0 && pos.y >= 0
    ? { position: 'fixed', left: pos.x, top: pos.y, bottom: 'auto', right: 'auto', width: 56, height: 56, paddingInline: 0 }
    : { width: 56, height: 56, paddingInline: 0 };

  // Chat panel position — above the button. The sizes match the panel's own (max-w-md, 620 px), so it stays on screen.
  const panelStyle: React.CSSProperties = useMemo(() => {
    if (!posReady || pos.x < 0 || pos.y < 0) return {};
    const viewport = viewportSize ?? getAssistantViewportSize();
    const panelWidth = Math.min(448, Math.max(0, viewport.width - 32));
    const panelHeight = Math.min(620, Math.max(0, viewport.height - 168));
    const left = Math.max(8, Math.min(pos.x + ASSISTANT_BUTTON_SIZE - panelWidth, viewport.width - panelWidth - 8));
    const top = Math.max(8, Math.min(pos.y - panelHeight - 16, viewport.height - panelHeight - 8));
    return { position: 'fixed', left, top, bottom: 'auto', right: 'auto' };
  }, [pos, posReady, viewportSize]);

  // Track online/offline and load persisted history after mount
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  // Conversations are private to the signed-in identity and demo/real mode.
  useEffect(() => {
    setMessages(loadHistory(historyKey));
    setHistoryReadyKey(historyKey);
    setInput("");
    setLoading(false);
  }, [historyKey]);

  // Persist history whenever messages change (client-only)
  useEffect(() => {
    if (typeof window !== "undefined" && historyReadyKey === historyKey) {
      saveHistory(historyKey, messages);
    }
  }, [historyKey, historyReadyKey, messages]);

  // Scroll to bottom on new messages or open
  const visibleMessages = useMemo(
    () => historyReadyKey === historyKey ? messages : [],
    [historyKey, historyReadyKey, messages],
  );
  useEffect(() => {
    if (open) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }, [visibleMessages, open]);

  // Focus input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);

  const addMessage = useCallback((msg: Message, expectedKey: string) => {
    if (historyKeyRef.current === expectedKey) setMessages(prev => [...prev, msg]);
  }, []);

  /** Updates the message created at `ts` (the streaming reply). */
  const updateMessage = useCallback((ts: number, update: (m: Message) => Message | null, expectedKey: string) => {
    if (historyKeyRef.current !== expectedKey) return;
    setMessages(prev => prev.flatMap((m) => {
      if (m.ts !== ts || m.role !== "assistant") return [m];
      const next = update(m);
      return next ? [next] : [];
    }));
  }, []);

  // Stop button: aborts the streaming request (the server stops the provider too).
  const streamAbortRef = useRef<AbortController | null>(null);
  const stopStreaming = () => streamAbortRef.current?.abort();
  useEffect(() => () => streamAbortRef.current?.abort(), []);

  useEffect(() => {
    if (previousPathname.current !== pathname && tourActive) {
      tourActiveRef.current = false;
      setTourActive(false);
      addMessage({ role: "assistant", content: t("ai.tourPageChanged"), ts: Date.now() }, historyKey);
    }
    previousPathname.current = pathname;
  }, [addMessage, historyKey, pathname, t, tourActive]);

  useEffect(() => {
    tourActiveRef.current = false;
    setTourActive(false);
  }, [historyKey]);

  const sendMessage = async (text?: string, options?: { tourMode?: boolean }) => {
    const content = (text || input).trim();
    if (!content || loading) return;
    setInput("");

    const endsTour = tourActive && /^(please\s+)?(end|stop|finish|exit|cancel)(\s+the)?\s+(guided\s+)?tour[.!?]*$/i.test(content)
      || (tourActive && /^(ጉብኝቱን\s*(ጨርስ|አቁም))[።.!?]*$/u.test(content));
    if (endsTour) {
      tourActiveRef.current = false;
      setTourActive(false);
      setMessages(prev => [...prev,
        { role: "user", content, ts: Date.now() },
        { role: "assistant", content: t("ai.tourEnded"), ts: Date.now() },
      ]);
      return;
    }

    const userMsg: Message = { role: "user", content, ts: Date.now() };
    const requestHistoryKey = historyKey;
    const requestPath = pathname;
    const isTourRequest = options?.tourMode ?? tourActive;
    const next = [...visibleMessages, userMsg];
    setMessages(next);
    setLoading(true);

    // 1. Keep offline answers limited to neutral greeting/identity copy.
    const guideLanguage = (i18n.resolvedLanguage ?? i18n.language).startsWith("am") ? "am" : "en";
    if (!online) {
      const localAnswer = offlineAnswer(content, guideLanguage);
      setTimeout(() => {
        addMessage({
          role: "assistant",
          content: localAnswer ?? t("ai.offlineFallback"),
          offline: true,
          ts: Date.now(),
        }, requestHistoryKey);
        setLoading(false);
      }, 300); // small delay feels more natural
      return;
    }

    // The server chat endpoint requires authentication. Explain that clearly
    // instead of showing an unhelpful API fallback for guests.
    if (!user) {
      addMessage({ role: "assistant", content: t("ai.signInRequired"), ts: Date.now() }, requestHistoryKey);
      setLoading(false);
      return;
    }

    // 2. Send the conversation and minimal page/device context to the server.
    const requestBody = {
      messages: next.slice(-20).filter(m => m.content.trim()).map(m => ({ role: m.role, content: m.content })),
      context: {
        page: getGuidePage(pathname ?? "/"),
        entityId: getGuideEntityId(pathname ?? "/"),
        viewport: getViewportClass(),
        language: guideLanguage,
        tourMode: isTourRequest,
      },
    };
    const tourMovedOn = () => isTourRequest && (!tourActiveRef.current || previousPathname.current !== requestPath);

    // 2a. Stream the reply so it appears as it is written. The placeholder
    // message shows the typing dots until the first words arrive.
    const replyTs = Date.now() + 1;
    const controller = new AbortController();
    streamAbortRef.current = controller;
    let streamedAny = false;
    addMessage({ role: "assistant", content: "", ts: replyTs, streaming: true }, requestHistoryKey);
    try {
      const result = await streamAiChat(requestBody, {
        signal: controller.signal,
        onDelta: (text) => {
          streamedAny = true;
          updateMessage(replyTs, (m) => ({ ...m, content: m.content + text }), requestHistoryKey);
        },
      });
      if (tourMovedOn()) { updateMessage(replyTs, () => null, requestHistoryKey); setLoading(false); return; }
      updateMessage(replyTs, (m) => ({
        ...m,
        content: result.reply || m.content || "Sorry, I couldn't get a response.",
        sources: result.sources.length ? result.sources : undefined,
        suggestions: result.suggestions.length ? result.suggestions : undefined,
        streaming: false,
      }), requestHistoryKey);
      setLoading(false);
      return;
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        // Stopped by the user: keep what arrived, or drop the empty bubble.
        updateMessage(replyTs, (m) => (m.content ? { ...m, streaming: false } : null), requestHistoryKey);
        setLoading(false);
        return;
      }
      if (err instanceof StreamFailedError) {
        // The server answered and reported a provider error (busy, timed out).
        // Asking again through /api/ai/chat would only repeat the wait, so
        // keep what arrived and say so.
        updateMessage(replyTs, (m) => ({
          ...m,
          content: streamedAny ? `${m.content}\n\n${t('ai.apiFallback')}` : t('ai.apiFallback'),
          streaming: false,
          ...(streamedAny ? {} : { offline: true }),
        }), requestHistoryKey);
        setLoading(false);
        return;
      }
      // Nothing streamed (StreamUnavailableError: older server, buffering
      // proxy, expired token, network): drop the placeholder and use the
      // regular request below, which also handles token refresh.
      updateMessage(replyTs, () => null, requestHistoryKey);
    } finally {
      if (streamAbortRef.current === controller) streamAbortRef.current = null;
    }

    // 2b. Regular request (fallback).
    try {
      const { data } = await client.post("/api/ai/chat", requestBody);
      if (tourMovedOn()) {
        setLoading(false);
        return;
      }
      addMessage({
        role: "assistant",
        content: data.reply || data.text || "Sorry, I couldn't get a response.",
        ts: Date.now(),
        sources: Array.isArray(data.sources) ? data.sources.slice(0, 6) : undefined,
        suggestions: Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : undefined,
      }, requestHistoryKey);
      setLoading(false);
      return;
    } catch (err) {
      // The hourly or monthly number is used up: say so, instead of "try again".
      const refused = apiErrorBody(err);
      if (refused?.status === 429 && !tourMovedOn()) {
        addMessage({ role: "assistant", content: apiErrorMessage(err, t('ai.apiFallback')), ts: Date.now() }, requestHistoryKey);
        setLoading(false);
        return;
      }
      // API failed — fall through to the localized fallback.
    }

    if (isTourRequest && (!tourActiveRef.current || previousPathname.current !== requestPath)) {
      setLoading(false);
      return;
    }

    // 3. API-failed fallback
    addMessage({
      role: "assistant",
      content: online
        ? t('ai.apiFallback')
        : t('ai.offlineFallback'),
      offline: true,
      ts: Date.now(),
    }, requestHistoryKey);
    setLoading(false);
  };

  const reset = () => {
    setMessages([]);
    localStorage.removeItem(historyKey);
  };

  const startTour = () => {
    if (!user || !online || loading) return;
    tourActiveRef.current = true;
    setTourActive(true);
    void sendMessage(t("ai.startTourRequest"), { tourMode: true });
  };

  const endTour = () => {
    tourActiveRef.current = false;
    setTourActive(false);
    addMessage({ role: "assistant", content: t("ai.tourEnded"), ts: Date.now() }, historyKey);
  };

  // Signed-in people get the quick actions button here, with the Page guide inside its menu (DECISIONS 2026-12-30).
  // Not on the landing page, nor in Studio, where a link out of the menu would lose unsaved changes.
  const quickActionsHere = Boolean(user) && !['/', '/landing', '/showroom/create'].includes(pathname);
  const dragged = posReady && pos.x >= 0 && pos.y >= 0;
  const upperButtonStyle: React.CSSProperties = dragged
    ? { position: 'fixed', left: pos.x, top: pos.y - GUIDE_LAUNCHER_OFFSET, bottom: 'auto', right: 'auto', width: 56, height: 56, paddingInline: 0 }
    : { width: 56, height: 56, paddingInline: 0 };
  const guideButton = (
        <button
          type="button"
          onClick={() => {
            if (tapBroughtBack()) return;
            if (didDrag.current) { didDrag.current = false; return; }
            window.dispatchEvent(new Event('nodbusiness:open-page-guide'));
          }}
          onPointerDown={handlePointerDown}
          className={`fixed bottom-[calc(env(safe-area-inset-bottom)+10.5rem)] right-5 md:bottom-24 md:right-6 z-guide-launcher rounded-full ${LAUNCHER_RING} flex items-center justify-center transition-transform duration-200 cursor-grab active:cursor-grabbing bg-primary hover:scale-110 ${tucked ? TUCKED_CLASS : 'touch-none'}`}
          style={upperButtonStyle}
          title={tx('tours.launcherMove', 'Page guide (drag to move)')}
          aria-label={tx('tours.launcher', 'Page guide')}
          data-floating-launcher=""
          data-tucked={tucked || undefined}
        >
          <LauncherWords first={tx('tours.launcherTop', 'Page')} second={tx('tours.launcherBottom', 'Guide')} />
        </button>
  );

  // AI Assistant is visible on ALL pages — including the showroom builder
  return (
    <>
      {/* Quick actions, or the Page Guide button — stacked above the AI Assistant, shares drag position */}
      {pageGuideEnabled && !(hiddenOverHero && !open) && (quickActionsHere && user
        ? (
          <QuickActions
            user={user}
            buttonStyle={upperButtonStyle}
            anchor={dragged ? pos : null}
            onPointerDown={handlePointerDown}
            wasDragged={() => { const was = didDrag.current; didDrag.current = false; return was; }}
            fallback={guideButton}
          />
        )
        : guideButton)}

      {/* Floating button — draggable (kept out of the landing hero, see useHiddenOverLandingHero) */}
      {!(hiddenOverHero && !open) && <button
        ref={btnRef}
        onClick={() => {
          if (tapBroughtBack()) return;
          if (didDrag.current) { didDrag.current = false; return; }
          setOpen(value => !value);
        }}
        onPointerDown={handlePointerDown}
        className={`fixed bottom-[calc(env(safe-area-inset-bottom)+6rem)] right-5 md:bottom-6 md:right-6 z-assistant rounded-full ${LAUNCHER_RING} flex items-center justify-center gap-1.5 transition-transform duration-200 cursor-grab active:cursor-grabbing
          ${open ? "bg-inverse rotate-6 scale-95"
            : "bg-primary hover:scale-110"
          } ${tucked ? TUCKED_CLASS : 'touch-none'}`}
        style={btnStyle}
        title={`${t('ai.title')} ${tx('shell.dragToMove', '(drag to move)')}`}
        // The name holds the button's visible words "AI Assistant" (WCAG 2.5.3 Label in Name), and stays the same
        // when open; aria-expanded says whether the chat is open.
        aria-label={t('ai.launcher')}
        aria-expanded={open}
        aria-controls={open ? 'ai-assistant-panel' : undefined}
        data-floating-launcher=""
        data-tucked={tucked || undefined}>
        {open ? <X className="w-5 h-5 text-white" /> : <LauncherWords first="AI" second="Assistant" />}
        {!open && visibleMessages.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-success border-2 border-background" />
        )}
      </button>}

      {/* Chat panel */}
      {open && (
        <div
          data-testid="ai-assistant-panel"
          id="ai-assistant-panel"
          className="fixed bottom-40 right-4 md:bottom-20 md:right-6 z-assistant
            w-[calc(100vw-2rem)] max-w-md bg-primary-subtle border border-primary/30 rounded-2xl shadow-2xl shadow-foreground/10
            flex flex-col overflow-hidden"
          style={{ ...(panelStyle.left !== undefined ? panelStyle : {}), height: "min(620px, calc(100dvh - 10.5rem))" }}
        >
          <div className="flex items-center gap-2.5 px-4 py-3 bg-inverse shrink-0">
            <AssistantLogo size="sm" animated />
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-none">{t('ai.title')}</p>
              <div className="flex items-center gap-1 mt-0.5">
                {online
                  ? <><Wifi className="w-2.5 h-2.5 text-white/70" /><p className="text-white/70 text-[10px]">{t('ai.online')}</p></>
                  : <><WifiOff className="w-2.5 h-2.5 text-white/60" /><p className="text-white/60 text-[10px]">{t('ai.offlineMode')}</p></>
                }
              </div>
            </div>
            {tourActive && (
              <button
                onClick={endTour}
                title={t("ai.endTour")}
                aria-label={t("ai.endTour")}
                className="min-h-11 min-w-11 shrink-0 rounded-full border border-white/35 px-2 text-[11px] font-medium text-white hover:bg-white/10 transition-colors"
              >
                <span className="flex items-center justify-center gap-1.5"><Square className="h-3.5 w-3.5 shrink-0" /><span className="hidden sm:inline">{t("ai.endTour")}</span></span>
              </button>
            )}
            <button onClick={reset} title={t('ai.clearHistory')} aria-label={t('ai.clearHistory')} className="min-h-11 min-w-11 flex items-center justify-center text-white/70 hover:text-white transition-colors">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setOpen(false)} title={t('ai.close')} aria-label={t('ai.close')} className="min-h-11 min-w-11 flex items-center justify-center text-white/70 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-primary-subtle/70" aria-live="polite" aria-busy={loading}>
            {visibleMessages.length === 0 ? (
              /* Welcome screen */
              <div className="space-y-3 pt-1">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0"><AssistantLogo size="sm" animated /></span>
                  <div className="bg-white border border-primary/30 rounded-2xl rounded-tl-sm px-3 py-2.5 max-w-[88%] shadow-sm">
                    <p className="text-sm text-foreground leading-relaxed">
                      {t(user ? 'ai.welcomeMessage' : 'ai.welcomeGuest')}
                    </p>
                  </div>
                </div>
                <div className="pl-9 flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map(s => (
                    <button
                      key={s}
                      onClick={() => sendMessage(s)}
                      className="px-2.5 py-1 rounded-full border border-primary/30 text-primary text-[11px] font-medium hover:bg-primary-subtle transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {user && online && (
                  <div className="pl-9">
                    <button
                      type="button"
                      onClick={startTour}
                      disabled={loading}
                      className="min-h-11 w-full rounded-xl border border-primary/30 bg-white px-3 py-2 text-left text-sm font-semibold text-primary-subtle-foreground shadow-sm transition-colors hover:bg-primary-subtle disabled:opacity-50"
                    >
                      <span className="flex items-center gap-2"><Compass className="h-4 w-4 shrink-0" />{t("ai.startTour")}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              visibleMessages.filter(m => !(m.streaming && !m.content)).map((m, i, shown) => {
                const isAssistant = m.role === "assistant";
                const isLatest = i === shown.length - 1;
                return (
                <div key={i} className={`flex items-end gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                  {isAssistant && (
                    <span className="mb-4 shrink-0"><AssistantLogo size="xs" /></span>
                  )}
                  <div className="flex flex-col gap-1" style={{ maxWidth: isAssistant ? "88%" : "80%", alignItems: m.role === "user" ? "flex-end" : "flex-start" }}>
                    <div className={`px-3 py-2.5 rounded-2xl text-sm leading-relaxed
                      ${m.role === "user"
                        ? "bg-primary text-white rounded-br-sm whitespace-pre-wrap"
                        : "bg-white text-foreground border border-primary/30 rounded-bl-sm shadow-sm"
                      }`}>
                      {isAssistant ? <AssistantMarkdown text={m.content} /> : m.content}
                      {m.streaming && <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-primary/60 align-baseline" aria-hidden="true" />}
                    </div>
                    {/* Pages the answer is based on */}
                    {isAssistant && m.sources && m.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1" aria-label={t('ai.sources')}>
                        {m.sources.filter((source) => isSafeAppHref(String(source.href))).map((source) => {
                          const Icon = SOURCE_ICONS[source.kind] ?? FileText;
                          return (
                            <Link key={source.href} href={source.href}
                              className="inline-flex max-w-[11rem] items-center gap-1 rounded-full border border-primary/25 bg-white px-2 py-0.5 text-[11px] text-primary-subtle-foreground hover:bg-primary-subtle">
                              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{source.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                    {/* Timestamp, offline badge, copy */}
                    <div className="flex items-center gap-1 px-1">
                      <span className="text-[10px] text-muted-foreground/60">{fmtTime(m.ts)}</span>
                      {m.offline && isAssistant && (
                        <span className="text-[9px] text-muted-foreground/50 flex items-center gap-0.5">
                          <WifiOff className="w-2 h-2" /> {t('ai.offline')}
                        </span>
                      )}
                      {isAssistant && !m.offline && !m.streaming && (
                        <button type="button" onClick={() => copyReply(m)}
                          aria-label={copiedTs === m.ts ? t('ai.copied') : t('ai.copy')} title={copiedTs === m.ts ? t('ai.copied') : t('ai.copy')}
                          className="ml-1 inline-flex h-6 items-center gap-1 rounded-full px-1.5 text-[10px] text-muted-foreground hover:bg-secondary hover:text-foreground">
                          {copiedTs === m.ts ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                          {copiedTs === m.ts ? t('ai.copied') : t('ai.copy')}
                        </button>
                      )}
                    </div>
                    {/* Follow-up questions, under the latest reply only */}
                    {isAssistant && isLatest && !loading && m.suggestions && m.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {m.suggestions.map((q) => (
                          <button key={q} type="button" onClick={() => sendMessage(q)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-white/80 px-2.5 py-1 text-left text-[11px] font-medium text-primary hover:bg-primary-subtle">
                            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />{q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                );
              })
            )}

            {/* Typing indicator (until the first streamed words arrive) */}
            {loading && !visibleMessages.some(m => m.streaming && m.content) && (
              <div className="flex items-end gap-2">
                <span className="shrink-0"><AssistantLogo size="xs" animated /></span>
                <div className="bg-white border border-primary/30 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    {[0, 1, 2].map(i => (
                      <div key={i} className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="shrink-0 px-3 py-3 border-t border-primary/30 bg-white/95 flex items-center gap-2">
            <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={online ? t('ai.placeholder') : t('ai.placeholderOffline')}
              aria-label={online ? t('ai.placeholder') : t('ai.placeholderOffline')}
              disabled={loading}
              className="flex-1 bg-primary-subtle border border-primary/30 rounded-full px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary/45 disabled:opacity-50"
            />
            {visibleMessages.some(m => m.streaming) ? (
            <button
              type="button"
              onClick={stopStreaming}
              aria-label={t('ai.stop')}
              title={t('ai.stop')}
              className="w-9 h-9 rounded-full bg-inverse hover:opacity-90 flex items-center justify-center text-white transition-all shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            </button>
            ) : (
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              aria-label={t('ai.send')}
              title={t('ai.send')}
              className="w-9 h-9 rounded-full bg-primary hover:bg-primary-hover flex items-center justify-center text-white disabled:opacity-40 transition-all shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Keep the floating assistant mounted across routes so navigation does not
 * remove and recreate its launcher. */
export default function AiAssistant() {
  return <AiAssistantWidget />;
}
