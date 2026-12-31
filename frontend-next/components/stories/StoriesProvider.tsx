'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import client from '@/lib/api/client';
import { postStory, STORY_ADDED_EVENT } from '@/lib/postStory';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { useAuth } from '@/lib/AuthContext';
import { loadOwnerBusinesses } from '@/lib/api/batchedLookups';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import StoryViewer, { type Story, type StoryGroup } from './StoryViewer';
import BusinessStoryPicker, { type OwnedBusiness } from './BusinessStoryPicker';

/**
 * Stories on profile pictures (owner, 25 Dec 2026; DECISIONS 2026-12-25). The feed no longer has a
 * row of stories: a person's stories show as a ring on their picture in the Social feed, a
 * business's on its picture in the Business feed, and your own picture has a "+" to add one.
 *
 * This provider loads the live stories once (personal ones only when signed in, business ones for
 * everyone), groups them by person and by business, opens the viewer and adds stories. In the
 * Business feed "+" adds a story for your business (an owner of several picks which one first,
 * owner 25 Dec 2026); in the Social feed, a personal one.
 */
interface StoriesValue {
  enabled: boolean;
  forUser: (userId?: string | null) => StoryGroup | null;
  forBusiness: (businessId?: string | null) => StoryGroup | null;
  /** The first business story group of this owner, for posts shown as the business. */
  forOwnerBusiness: (ownerId?: string | null) => StoryGroup | null;
  open: (group: StoryGroup) => void;
  /** Opens the file picker; the story is added for the current feed (personal or business). */
  add: () => void;
  canAdd: boolean;
  adding: boolean;
  /** 'business' when "+" adds a story for your business. */
  addKind: 'personal' | 'business';
}

const StoriesContext = createContext<StoriesValue | null>(null);

function group(rows: Story[], kind: 'user' | 'business'): Map<string, StoryGroup> {
  const out = new Map<string, StoryGroup>();
  for (const s of rows) {
    const id = kind === 'user' ? s.user_id : s.business_id;
    if (!id) continue;
    let g = out.get(id);
    if (!g) {
      g = kind === 'user'
        ? { key: `user:${id}`, user_id: s.user_id, display_name: s.display_name, avatar_url: s.avatar_url, stories: [] }
        : { key: `business:${id}`, user_id: s.user_id, business_id: id, display_name: s.business_name ?? s.display_name, avatar_url: s.business_logo_url ?? undefined, stories: [] };
      out.set(id, g);
    }
    g.stories.push(s);
  }
  // Oldest first inside a group, so the viewer plays them in order.
  for (const g of out.values()) g.stories.reverse();
  return out;
}

export function StoriesProvider({ mode, children }: { mode: 'personal' | 'business'; children: React.ReactNode }) {
  const { user } = useAuth();
  const enabled = useFeatureFlag('stories', true);
  const [personal, setPersonal] = useState<Map<string, StoryGroup>>(new Map());
  const [business, setBusiness] = useState<Map<string, StoryGroup>>(new Map());
  const [myBusinesses, setMyBusinesses] = useState<OwnedBusiness[]>([]);
  const [picking, setPicking] = useState(false);
  // The business the next upload is for, chosen in the picker (or the only one).
  const targetBusiness = useRef<string | null>(null);
  const pickerOpener = useRef<HTMLElement | null>(null);
  const [viewing, setViewing] = useState<StoryGroup | null>(null);
  const [adding, setAdding] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!enabled) { setPersonal(new Map()); setBusiness(new Map()); return; }
    const [p, b] = await Promise.all([
      user ? client.get<Story[]>('/api/stories', { params: { kind: 'personal' } }).then((r) => r.data).catch(() => []) : Promise.resolve([] as Story[]),
      client.get<Story[]>('/api/stories', { params: { kind: 'business' } }).then((r) => r.data).catch(() => [] as Story[]),
    ]);
    setPersonal(group(Array.isArray(p) ? p : [], 'user'));
    setBusiness(group(Array.isArray(b) ? b : [], 'business'));
  }, [enabled, user]);

  useEffect(() => { void load(); }, [load]);
  // A story added from the quick actions menu.
  useEffect(() => {
    const reload = () => { void load(); };
    window.addEventListener(STORY_ADDED_EVENT, reload);
    return () => window.removeEventListener(STORY_ADDED_EVENT, reload);
  }, [load]);

  useEffect(() => {
    if (!user?.id) { setMyBusinesses([]); return; }
    let cancelled = false;
    (loadOwnerBusinesses(user.id) as unknown as Promise<Array<Partial<OwnedBusiness>>>)
      .then((rows) => {
        if (cancelled) return;
        setMyBusinesses((rows ?? []).filter((b): b is OwnedBusiness => typeof b.id === 'string' && Boolean(b.id)));
      })
      .catch(() => { if (!cancelled) setMyBusinesses([]); });
    return () => { cancelled = true; };
  }, [user?.id]);

  const addKind: 'personal' | 'business' = mode === 'business' && myBusinesses.length > 0 ? 'business' : 'personal';

  const openFilePicker = () => fileRef.current?.click();
  const add = () => {
    if (addKind === 'business' && myBusinesses.length > 1) {
      pickerOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setPicking(true);
      return;
    }
    targetBusiness.current = addKind === 'business' ? myBusinesses[0].id : null;
    openFilePicker();
  };
  const pick = (businessId: string) => {
    targetBusiness.current = businessId;
    setPicking(false);
    // Still inside the click on the business, so the browser lets the file picker open.
    openFilePicker();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAdding(true);
    try {
      await postStory(file, targetBusiness.current);
      await load();
    } catch (error) {
      // For example 403 BUSINESS_NOT_LIVE: "Renew your plan to post stories for this business."
      toast.error(apiErrorMessage(error, 'Could not add your story.'));
    }
    setAdding(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const value = useMemo<StoriesValue>(() => ({
    enabled,
    forUser: (id) => (enabled && id ? personal.get(id) ?? null : null),
    forBusiness: (id) => (enabled && id ? business.get(id) ?? null : null),
    forOwnerBusiness: (ownerId) => {
      if (!enabled || !ownerId) return null;
      for (const g of business.values()) if (g.user_id === ownerId) return g;
      return null;
    },
    open: setViewing,
    add,
    canAdd: enabled && Boolean(user),
    adding,
    addKind,
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `add` reads state listed here
  }), [enabled, personal, business, user, adding, addKind, myBusinesses]);

  return (
    <StoriesContext.Provider value={value}>
      {children}
      {value.canAdd && <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={onFile} data-testid="story-file-input" />}
      <BusinessStoryPicker open={picking} businesses={myBusinesses} onPick={pick} onClose={() => setPicking(false)} returnFocusTo={pickerOpener} />
      {viewing && <StoryViewer group={viewing} onClose={() => setViewing(null)} />}
    </StoriesContext.Provider>
  );
}

/** Stories for the current feed; outside a provider (other pages) nothing shows. */
export function useStories(): StoriesValue | null {
  return useContext(StoriesContext);
}
