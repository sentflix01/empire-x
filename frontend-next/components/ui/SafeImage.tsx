'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { resolveMediaUrl } from '@/lib/media';
import { skipImageOptimizer } from '@/lib/imageHosts';

type SafeImageProps = Omit<React.ComponentPropsWithoutRef<'img'>, 'src' | 'onError' | 'width' | 'height'> & {
  src?: unknown;
  fallback?: React.ReactNode;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  onError?: React.ReactEventHandler<HTMLImageElement>;
};

/**
 * Safe wrapper around next/image with fallback support.
 * Uses `fill` by default for responsive sizing inside relative containers.
 * Renders `fallback` when src is invalid/unresolvable or fails to load.
 * Only images on our storage hosts go through the optimizer; any other host is
 * loaded directly (`unoptimized`), see lib/imageHosts.ts (audit NB-058).
 *
 * If an optimized image fails (for example the free Vercel plan's monthly
 * transformation quota is used up and the optimizer answers 402), it is tried
 * once more straight from storage before the fallback shows (audit NB-328).
 * Pass `sizes` with `fill` so phones download a small rendition. `priority`
 * (the LCP image) maps to `loading="eager"` and `fetchPriority="high"`: Next 16
 * deprecates next/image's own `priority` prop.
 */
export default function SafeImage({
  src,
  fallback = null,
  fill = true,
  width,
  height,
  sizes,
  priority = false,
  onError,
  className,
  alt,
  style,
  ...props
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [direct, setDirect] = useState(false);
  const resolvedSrc = resolveMediaUrl(src);

  useEffect(() => { setFailed(false); setDirect(false); }, [resolvedSrc]);

  if (!resolvedSrc || failed) return <>{fallback}</>;

  const unoptimized = direct || skipImageOptimizer(resolvedSrc);
  const handleError: React.ReactEventHandler<HTMLImageElement> = (event) => {
    if (!unoptimized) { setDirect(true); return; }
    setFailed(true);
    onError?.(event);
  };

  // When fill=false, use width/height for intrinsic sizing
  if (!fill) {
    return (
      <Image
        src={resolvedSrc}
        alt={alt || ''}
        width={width ?? 800}
        height={height ?? 450}
        sizes={sizes}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        onError={handleError}
        className={className}
        style={style}
        unoptimized={unoptimized}
        {...props}
      />
    );
  }

  return (
    <Image
      src={resolvedSrc}
      alt={alt || ''}
      fill={fill}
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      onError={handleError}
      className={className}
      style={style}
      unoptimized={unoptimized}
      {...props}
    />
  );
}
