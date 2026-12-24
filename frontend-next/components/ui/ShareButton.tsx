// @ts-check
import React, { useState } from "react";
import { Share2, Check, Link as LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from 'react-i18next';

/**
 * Universal share button using Web Share API on mobile,
 * with clipboard copy fallback on desktop.
 *
 * Props:
 *   title    – Share title text
 *   text     – Share body text (description)
 *   url      – URL to share (defaults to current page)
 *   size     – "sm" | "md" (default "sm")
 *   label    – Optional text label next to icon
 */
interface ShareButtonProps {
  title?: string;
  text?: string;
  url?: string;
  size?: "sm" | "md";
  label?: string;
}

export default function ShareButton({ title, text, url, size = "sm", label }: ShareButtonProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const canNativeShare = typeof navigator !== "undefined" && !!navigator.share;

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Read the page address on click: window does not exist while the server renders.
    const shareUrl = url || window.location.href;

    if (canNativeShare) {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch (err) {
        // User cancelled or error — fall through to clipboard
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    // Clipboard fallback
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(t('common.linkCopied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('common.linkCopyFailed'));
    }
  };

  const iconSize = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const btnClass = `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm transition-all ${
    copied
      ? "text-success bg-success-subtle"
      : "text-muted-foreground hover:bg-secondary"
  }`;

  return (
    <button onClick={handleShare} className={btnClass} title={t('common.share')} aria-label={t('common.share')}>
      {copied ? (
        <Check className={iconSize} />
      ) : canNativeShare ? (
        <Share2 className={iconSize} />
      ) : (
        <LinkIcon className={iconSize} />
      )}
      {label && <span className="font-medium">{copied ? t('common.copied') : label}</span>}
    </button>
  );
}

