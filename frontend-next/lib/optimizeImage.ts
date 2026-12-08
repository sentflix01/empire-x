/**
 * Shrink a photo in the browser before it is uploaded.
 *
 * Phone photos are often 4000 px wide and 5–12 MB. Shown as a 96 px logo or
 * a 1200 px cover, that is slow to upload on mobile data, slow for every
 * visitor to load, and over the 10 MB upload limit. This scales the image so
 * its longest side is at most `maxDimension`, applies the camera's rotation
 * (EXIF orientation), and re-encodes it as WebP (JPEG where the browser
 * cannot write WebP). Transparency is kept for WebP; a transparent PNG falls
 * back to PNG rather than losing it.
 *
 * The original file is returned untouched when it cannot be decoded here
 * (HEIC on most browsers, SVG), when it is an animated GIF, or when the
 * result would not be smaller. Never throws.
 */
export interface OptimizeImageOptions {
  /** Longest side in CSS pixels after resizing. */
  maxDimension?: number;
  /** Encoder quality for WebP/JPEG, 0–1. */
  quality?: number;
}

const DECODABLE = new Set(['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/webp', 'image/bmp']);

/** Target size that keeps the aspect ratio and never enlarges. */
export function fitWithin(width: number, height: number, maxDimension: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function replaceExtension(name: string, type: string): string {
  const ext = type === 'image/webp' ? '.webp' : type === 'image/png' ? '.png' : '.jpg';
  const base = name.replace(/\.[^./\\]+$/, '') || 'photo';
  return `${base}${ext}`;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => {
    try { canvas.toBlob(b => resolve(b), type, quality); } catch { resolve(null); }
  });
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void } | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch { /* fall back to <img> */ }
  }
  if (typeof Image === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('decode')); img.src = url; });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const { data } = ctx.getImageData(0, 0, width, height);
    for (let i = 3; i < data.length; i += 4 * 16) if (data[i] < 255) return true; // sample every 16th pixel
  } catch { /* tainted or too large: assume opaque */ }
  return false;
}

export async function optimizeImage(file: File, { maxDimension = 1920, quality = 0.82 }: OptimizeImageOptions = {}): Promise<File> {
  if (typeof document === 'undefined' || !DECODABLE.has((file.type || '').toLowerCase())) return file;
  const decoded = await decode(file);
  if (!decoded) return file;
  try {
    const { width, height } = fitWithin(decoded.width, decoded.height, maxDimension);
    if (!width || !height) return file;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let type = 'image/webp';
    if (!blob || blob.type !== 'image/webp') {
      // No WebP encoder (older Safari): JPEG, unless that would drop transparency.
      const transparent = file.type === 'image/png' && hasTransparency(ctx, width, height);
      type = transparent ? 'image/png' : 'image/jpeg';
      if (type === 'image/jpeg') {
        // JPEG has no alpha: paint transparent areas white, not black.
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      blob = await canvasToBlob(canvas, type, quality);
    }
    if (!blob) return file;
    const resized = width !== decoded.width || height !== decoded.height;
    // Keep the original when re-encoding gains nothing (already small and optimised).
    if (blob.size >= file.size && !resized) return file;
    return new File([blob], replaceExtension(file.name, type), { type, lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    decoded.close();
  }
}
