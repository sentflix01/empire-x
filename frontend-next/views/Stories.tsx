'use client'
import { token } from '@/lib/colorTokens';
import React, { useState, useEffect, useRef } from 'react';
import { entities } from '@/lib/api/entities';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { uploadFile } from '@/lib/uploadFile';
import { Plus, Clock } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import ErrorBoundary from '@/components/ErrorBoundary';
import StoryViewer, { expiryLabel, type Story, type StoryGroup } from '@/components/stories/StoryViewer';

interface HexStoryProps {
  group: StoryGroup | null;
  onClick: () => void;
  isAdd?: boolean;
  uploading?: boolean;
}

function HexStory({ group, onClick, isAdd = false, uploading = false }: HexStoryProps) {
  const name = isAdd ? 'Add Story' : (group?.display_name ?? 'User');
  const thumbUrl = !isAdd ? group?.stories?.[0]?.media_url : undefined;
  const expiry = !isAdd ? expiryLabel(group?.stories?.[0]?.expires_at) : null;
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  useEffect(() => { setThumbnailFailed(false); }, [thumbUrl]);

  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 shrink-0 group">
      <div className="relative">
        <div
          className="clip-hexagon-outer flex items-center justify-center"
          style={{
            width: 70, height: 76,
            background: isAdd
              ? token.muted
              : token.primary,
          }}
        >
          <div
            className="clip-hexagon bg-card flex items-center justify-center"
            style={{ width: 64, height: 70 }}
          >
            <div className="relative clip-hexagon overflow-hidden" style={{ width: 60, height: 66 }}>
              {isAdd ? (
                <div className="w-full h-full bg-primary-subtle flex items-center justify-center">
                  {uploading
                    ? <div className="w-5 h-5 border-2 border-primary/40 border-t-primary rounded-full animate-spin" />
                    : <Plus className="w-6 h-6 text-primary" />}
                </div>
              ) : thumbUrl && !thumbnailFailed ? (
                <SafeImage src={thumbUrl} alt={name} sizes="64px" className="absolute inset-0 h-full w-full object-cover" onError={() => setThumbnailFailed(true)}
                  fallback={<SafeImage src={group?.avatar_url} alt={name} sizes="64px" className="absolute inset-0 h-full w-full object-cover" fallback={<StoryInitial name={name} />} />} />
              ) : group?.avatar_url && !thumbnailFailed ? (
                <SafeImage src={group.avatar_url} alt={name} sizes="64px" className="absolute inset-0 h-full w-full object-cover" onError={() => setThumbnailFailed(true)} fallback={<StoryInitial name={name} />} />
              ) : (
                <StoryInitial name={name} />
              )}
            </div>
          </div>
        </div>

        {/* Expiry badge */}
        {expiry && (
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-black/70 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap">
            <Clock className="w-2.5 h-2.5" />
            {expiry}
          </div>
        )}
      </div>
      <span className="text-[10px] text-muted-foreground max-w-[70px] truncate text-center mt-1">
        {name}
      </span>
    </button>
  );
}

function StoryInitial({ name }: { name: string }) {
  return <div className="w-full h-full flex items-center justify-center text-white font-bold text-lg" style={{ background: token.primary }}>{name.charAt(0).toUpperCase()}</div>;
}

function Stories() {
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [open, setOpen] = useState<StoryGroup | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { loadStories(); }, []);

  const loadStories = async () => {
    const data = (await entities.Story.list('-created_at', 200).catch(() => [])) as unknown as Story[];
    const grouped: Record<string, StoryGroup> = {};
    data.forEach(s => {
      if (!grouped[s.user_id]) {
        grouped[s.user_id] = {
          key: `user:${s.user_id}`,
          user_id: s.user_id,
          display_name: s.display_name,
          avatar_url: s.avatar_url,
          stories: [],
        };
      }
      grouped[s.user_id].stories.push(s);
    });
    setStories(Object.values(grouped));
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFile(file);
      await entities.Story.create({
        media_url: url,
        media_type: file.type.startsWith('video') ? 'video' : 'image',
      });
      await loadStories();
    } catch { /* ignore */ }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  // The viewer is shared with the profile-picture stories (components/stories/StoryViewer.tsx).
  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide px-0.5">
        <HexStory isAdd group={null} uploading={uploading} onClick={() => fileRef.current?.click()} />
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleUpload} />
        {stories.map(g => <HexStory key={g.user_id} group={g} onClick={() => setOpen(g)} />)}
      </div>
      {open && <StoryViewer group={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function useStoriesEnabled(): boolean {
  return useFeatureFlag('stories', true);
}

export default function StoriesPage() {
  const enabled = useStoriesEnabled();
  if (!enabled) return null;
  return <ErrorBoundary><Stories /></ErrorBoundary>;
}
