import { fitSize } from '@/domain/body/body';

/**
 * Optimised private copy of a progress photo: decoded with its EXIF orientation applied, scaled so the
 * longest edge is at most 1600 px and re-encoded (WebP, JPEG fallback). Re-encoding also drops EXIF
 * metadata such as location. Browser only.
 */
export async function optimizePhoto(file: Blob): Promise<{ blob: Blob; width: number; height: number; mime: 'image/webp' | 'image/jpeg' }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const size = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const encode = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  const webp = await encode('image/webp', 0.82);
  if (webp && webp.type === 'image/webp') return { blob: webp, ...size, mime: 'image/webp' };
  const jpeg = await encode('image/jpeg', 0.85);
  if (!jpeg) throw new Error('encode_failed');
  return { blob: jpeg, ...size, mime: 'image/jpeg' };
}
