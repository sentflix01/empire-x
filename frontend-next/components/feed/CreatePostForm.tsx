'use client'
import { userInitial } from '@/lib/userInitial';
import React, { useRef, useState } from "react";
import { usePageAction } from "@/lib/usePageAction";
import { TEXT_LIMITS } from "@/lib/textLimits";
import NextImage from 'next/image';
import { entities, type Post } from "@/lib/api/entities";
import type { AuthUser } from "@/lib/AuthContext";
import StoryRing from "@/components/stories/StoryRing";
import { useStories } from "@/components/stories/StoriesProvider";
import { Image, Send, X } from "lucide-react";
import { uploadFile } from "@/lib/uploadFile";
import { useTranslation } from 'react-i18next';

interface CreatePostFormProps {
  user: AuthUser | null;
  onPostCreated: (post: Post) => void;
}

export default function CreatePostForm({ user, onPostCreated }: CreatePostFormProps) {
  const stories = useStories();
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  // Quick actions → Create a post: the box is in view and ready to type in.
  usePageAction('post', () => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.scrollIntoView({ block: 'center' });
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
  };

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setPosting(true);
    try {
      let image_url = "";
      if (imageFile) {
        image_url = await uploadFile(imageFile);
      }
      const post = await entities.Post.create({
        author_id: user?.id || "",
        author_name: user?.full_name || t('reactions.member'),
        content: content.trim(),
        image_url,
        post_type: image_url ? "image" : "text",
      });
      setContent("");
      handleRemoveImage();
      onPostCreated(post);
    } catch (err) {
      console.error("Post creation failed:", err);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="bg-card rounded-2xl border border-border/50 px-4 py-3">
      {/* Image preview (shown above input when selected) */}
      {imagePreview && (
        <div className="relative mb-2">
          <NextImage src={imagePreview} alt={t('composer.preview')} width={600} height={160} className="rounded-xl max-h-40 object-cover w-full" unoptimized />
          <button
            type="button"
            onClick={handleRemoveImage}
            className="absolute top-2 right-2 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center text-white hover:bg-black/70 transition-colors"
            aria-label={t('editPost.removePhoto')}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Single row: avatar + input with icons inside */}
      <div className="flex items-center gap-2">
        {/* User avatar, with "+" to add a story and a ring when you have one (DECISIONS 2026-12-25). */}
        {(() => {
          const avatar = (
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white font-semibold text-xs shrink-0 overflow-hidden">
              {user?.avatar_url
                ? <NextImage src={user.avatar_url} alt={`${user.full_name || 'User'}'s avatar`} width={32} height={32} className="w-full h-full object-cover" unoptimized />
                : userInitial(user)}
            </div>
          );
          const mine = stories?.addKind === 'personal' ? stories.forUser(user?.id) : null;
          return <StoryRing group={mine} name={user?.full_name || 'User'} fallback={avatar} addable>{avatar}</StoryRing>;
        })()}

        {/* Input with icons inside on the right */}
        <div className="flex-1 min-w-0 flex items-center bg-secondary/50 rounded-full px-3 py-1.5 gap-2 border border-border/30 focus-within:border-primary/30 transition-colors">
          <input
            ref={inputRef}
            value={content}
            maxLength={TEXT_LIMITS.content}
            onChange={e => setContent(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSubmit()}
            placeholder={t('feed.whatsHappening')}
            className="flex-1 min-w-0 text-sm bg-transparent outline-none placeholder:text-muted-foreground/60"
          />
          {/* Photo icon */}
          <label
            className="tap-target shrink-0 cursor-pointer rounded-full text-muted-foreground hover:text-primary transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
            title={t('editPost.addPhoto')}
          >
            <Image className="w-4 h-4" aria-hidden="true" />
            {/* Visually hidden but focusable, so keyboard users can add a photo. */}
            <input type="file" accept="image/*" aria-label={t('editPost.addPhoto')} className="sr-only" onChange={handleImageSelect} />
          </label>
          {/* Send icon */}
          <button
            onClick={handleSubmit}
            disabled={!content.trim() || posting}
            aria-label={t('common.post')}
            className="tap-target shrink-0 text-primary disabled:opacity-30 hover:text-primary transition-colors"
          >
            {posting
              ? <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

