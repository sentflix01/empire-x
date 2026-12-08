import SafeImage from '@/components/ui/SafeImage';
// @ts-check
/**
 * ImageUpload — reusable image picker + uploader.
 *
 * Single image usage (avatar, cover, logo):
 *   <ImageUpload value={url} onChange={setUrl} />
 *
 * Multiple images (product gallery):
 *   <ImageUpload multiple value={urls} onChange={setUrls} max={5} />
 *
 * The component shows a live preview and uploads to the backend on file select.
 * Photos are resized in the browser first (lib/optimizeImage.ts): the longest
 * side is capped at `maxDimension` and they are re-encoded as WebP, so a 10 MB
 * phone photo uploads as a few hundred KB.
 */
import React, { useState, useRef } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import { uploadFile, uploadFiles } from '@/lib/uploadFile';
import { optimizeImage } from '@/lib/optimizeImage';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
  value?: string | string[]
  onChange: (value: string | string[]) => void
  multiple?: boolean
  max?: number
  accept?: string
  className?: string
  placeholder?: string
  aspectRatio?: string
  /** Longest side, in pixels, the photo is resized to before upload. */
  maxDimension?: number
  /** Told when an upload starts and ends, so a form can wait before saving. */
  onUploadingChange?: (uploading: boolean) => void
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** A short reason the person can act on, from the upload API's answer. */
export function uploadErrorMessage(err: unknown): string {
  const status = err && typeof err === 'object' ? (err as { status?: unknown }).status : undefined;
  if (status === 413) return 'This photo is too large. Choose one under 10 MB.';
  if (status === 415) return 'This file is not a supported image. Use JPG, PNG or WebP.';
  if (status === 401) return 'Your session has ended. Sign in again, then retry.';
  if (err && typeof err === 'object' && (err as { isTimeout?: unknown }).isTimeout) return 'The upload took too long. Check your connection and try again.';
  return 'Upload failed. Try again.';
}

export default function ImageUpload({
  value,
  onChange,
  multiple = false,
  max = 10,
  accept = 'image/*',
  className,
  placeholder,
  aspectRatio,
  maxDimension = 1920,
  onUploadingChange,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const urls = multiple
    ? (Array.isArray(value) ? value : value ? [value] : [])
    : [];
  const singleValue = !multiple ? (Array.isArray(value) ? value[0] : value) : undefined;

  const setBusy = (busy: boolean) => {
    setUploading(busy);
    onUploadingChange?.(busy);
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []) as File[];
    if (!picked.length) return;
    setError('');
    setBusy(true);
    try {
      const batch = multiple ? picked.slice(0, Math.max(0, max - urls.length)) : picked.slice(0, 1);
      // Resize first: the size limit applies to what is actually sent.
      const files = await Promise.all(batch.map(f => optimizeImage(f, { maxDimension })));
      if (files.some(f => f.size > MAX_UPLOAD_BYTES)) {
        setError('This photo is too large. Choose one under 10 MB.');
        return;
      }
      if (multiple) {
        const newUrls = await uploadFiles(files);
        onChange([...urls, ...newUrls]);
      } else {
        onChange(await uploadFile(files[0]));
      }
    } catch (err) {
      setError(uploadErrorMessage(err));
      console.error('Upload error:', err);
    } finally {
      setBusy(false);
      // Reset input so same file can be re-selected
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removeUrl = (idx: number) => {
    const removed = multiple ? urls[idx] : singleValue;
    if (removed) setFailedUrls(current => current.filter(url => url !== removed));
    if (multiple) {
      onChange(urls.filter((_, i) => i !== idx));
    } else {
      onChange('');
    }
  };

  // ── Single image ───────────────────────────────────────────────────────────
  if (!multiple) {
    return (
      <div className={cn('relative', className)}>
        <label className={cn(
          'flex flex-col items-center justify-center w-full rounded-xl border-2 border-dashed border-border',
          'cursor-pointer hover:bg-secondary/30 transition-colors overflow-hidden',
          aspectRatio || 'aspect-square',
          value && 'border-solid border-border/30'
        )}>
          {singleValue && !failedUrls.includes(singleValue) ? (
            <SafeImage fill={false} width={800} height={600} loading="lazy"
              src={singleValue}
              alt="upload preview"
              className="w-full h-full object-cover"
              onError={() => setFailedUrls(current => current.includes(singleValue) ? current : [...current, singleValue])}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground p-4">
              {uploading
                ? <Loader2 className="w-6 h-6 animate-spin text-primary" />
                : <Upload className="w-6 h-6" />
              }
              <span className="text-xs text-center">
                {singleValue ? 'Image unavailable. Click to replace it.' : (placeholder || 'Click to upload')}
              </span>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="hidden"
            onChange={handleChange}
            disabled={uploading}
          />
        </label>

        {singleValue && (
          <button
            type="button"
            onClick={() => removeUrl(0)}
            className="absolute top-2 right-2 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            aria-label="Remove image"
          >
            <X className="w-3 h-3" />
          </button>
        )}

        {uploading && singleValue && (
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center rounded-xl">
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          </div>
        )}

        {error && <p className="text-xs text-destructive mt-1">{error}</p>}
      </div>
    );
  }

  // ── Multiple images ────────────────────────────────────────────────────────
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex gap-2 flex-wrap">
        {urls.map((url, i) => (
          <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border border-border/50 shrink-0">
            {failedUrls.includes(url) ? (
              <div className="w-full h-full flex items-center justify-center bg-secondary p-1 text-center text-[10px] text-muted-foreground">
                Image unavailable
              </div>
            ) : (
              <SafeImage fill={false} width={800} height={600} loading="lazy"
                src={url}
                alt=""
                className="w-full h-full object-cover"
                onError={() => setFailedUrls(current => current.includes(url) ? current : [...current, url])}
              />
            )}
            <button
              type="button"
              onClick={() => removeUrl(i)}
              className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center text-white hover:bg-black/80 transition-colors"
              aria-label="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {urls.length < max && (
          <label className="w-20 h-20 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center cursor-pointer hover:bg-secondary/30 transition-colors shrink-0">
            {uploading
              ? <Loader2 className="w-5 h-5 text-primary animate-spin" />
              : (
                <>
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground mt-1">Add</span>
                </>
              )
            }
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              multiple={max > 1}
              className="hidden"
              onChange={handleChange}
              disabled={uploading}
            />
          </label>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

