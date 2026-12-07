/**
 * Photos are resized in the browser before upload (business logo and cover,
 * product photos). jsdom has no image decoder, so the encoder path is checked
 * with a stubbed canvas; the size maths and the pass-through cases are real.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitWithin, optimizeImage } from '@/lib/optimizeImage';
import { uploadErrorMessage } from '@/components/ui/ImageUpload';

const file = (type: string, size = 5_000_000, name = 'IMG_0001.jpg') =>
  new File([new Uint8Array(size)], name, { type });

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('fitWithin', () => {
  it('caps the longest side and keeps the aspect ratio', () => {
    expect(fitWithin(4032, 3024, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitWithin(3024, 4032, 512)).toEqual({ width: 384, height: 512 });
  });
  it('never enlarges a small photo', () => {
    expect(fitWithin(300, 200, 1920)).toEqual({ width: 300, height: 200 });
  });
});

describe('optimizeImage', () => {
  it('leaves files it cannot or should not re-encode untouched', async () => {
    for (const type of ['image/heic', 'image/gif', 'image/svg+xml', 'application/pdf']) {
      const f = file(type);
      expect(await optimizeImage(f)).toBe(f);
    }
  });

  it('resizes a large phone photo and re-encodes it as WebP', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 4032, height: 3024, close })));
    const drawImage = vi.fn();
    const canvas = {
      width: 0, height: 0,
      getContext: () => ({ drawImage, imageSmoothingQuality: 'low' }),
      toBlob: (cb: (b: Blob) => void, type: string) => cb(new Blob([new Uint8Array(300_000)], { type })),
    };
    vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLElement);

    const out = await optimizeImage(file('image/jpeg'), { maxDimension: 1920 });

    expect(canvas.width).toBe(1920);
    expect(canvas.height).toBe(1440);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1920, 1440);
    expect(out.type).toBe('image/webp');
    expect(out.name).toBe('IMG_0001.webp');
    expect(out.size).toBe(300_000);
    expect(close).toHaveBeenCalled();
  });

  it('keeps the original when it cannot be decoded', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('corrupt'); }));
    vi.stubGlobal('Image', undefined);
    const f = file('image/png');
    expect(await optimizeImage(f)).toBe(f);
  });
});

describe('uploadErrorMessage', () => {
  it('says why an upload was refused', () => {
    expect(uploadErrorMessage({ status: 413 })).toMatch(/under 10 MB/);
    expect(uploadErrorMessage({ status: 415 })).toMatch(/JPG, PNG or WebP/);
    expect(uploadErrorMessage({ isTimeout: true })).toMatch(/took too long/);
    expect(uploadErrorMessage(new Error('x'))).toBe('Upload failed. Try again.');
  });
});
