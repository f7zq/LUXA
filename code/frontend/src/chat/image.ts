// The team's chat images. The browser shrinks the picture before it goes up (the server and the bucket cap it at 2 MB
// anyway); the type and size checks here only spare a round trip.
export const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMG_MAX = 2 * 1024 * 1024;
const SIDE = 1280;

/** Returns a jpeg blob no larger than 1280 px on its long side, or null when the file is not a usable picture. */
export async function shrinkImage(file: File): Promise<Blob | null> {
  if (!IMG_TYPES.includes(file.type)) return null;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { return null; }
  const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  return out && out.size <= IMG_MAX ? out : null;
}
