'use client';
import React from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStories } from './StoriesProvider';
import type { StoryGroup } from './StoryViewer';

/**
 * A profile picture with stories (DECISIONS 2026-12-25, "Stories on profile pictures"). With live
 * stories the picture gets a blue ring and opens them; otherwise `fallback` renders (usually the
 * picture as a link to the profile). `addable` puts a "+" on your own picture to add a story.
 */
export default function StoryRing({ group, name, fallback, children, addable = false, className = '', square = false }: {
  group: StoryGroup | null;
  name: string;
  /** What to render when there is no story (e.g. the avatar inside its profile link). */
  fallback: React.ReactNode;
  /** The bare avatar, shown inside the ring when there is a story. */
  children: React.ReactNode;
  addable?: boolean;
  className?: string;
  /** A rounded square (business logos) instead of a circle. */
  square?: boolean;
}) {
  const { t } = useTranslation();
  const stories = useStories();
  const add = addable && stories?.canAdd;
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {group && stories ? (
        <button
          type="button"
          onClick={() => stories.open(group)}
          aria-label={String(t('stories.viewOf', { name }))}
          className={`${square ? 'rounded-2xl' : 'rounded-full'} p-[2px] ring-2 ring-primary ring-offset-2 ring-offset-card focus-visible:outline-none focus-visible:ring-4`}
          data-testid="story-ring"
        >
          {children}
        </button>
      ) : fallback}
      {add && (
        <button
          type="button"
          onClick={stories!.add}
          disabled={stories!.adding}
          aria-label={String(t(stories!.addKind === 'business' ? 'stories.addBusiness' : 'stories.addPersonal'))}
          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground disabled:opacity-60"
          data-testid="story-add"
        >
          <Plus className="h-3 w-3" aria-hidden />
        </button>
      )}
    </span>
  );
}
