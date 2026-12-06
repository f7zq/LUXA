/* Read a picked photo's own size, so a confirmation step can show it in the shape it really has
   instead of forcing it into a frame. The object URL belongs to the caller and is revoked there. */
export function loadPhoto(file: File): Promise<{ url: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ url, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

/* Draw the square the reader framed in the adjust step, at 256px, so the saved avatar is exactly the part they
   chose rather than a crop decided here. `sx`/`sy`/`side` are in the picture's own pixels. */
export function renderAvatar(url: string, crop: { sx: number; sy: number; side: number }): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      c.getContext('2d')!.drawImage(img, crop.sx, crop.sy, crop.side, crop.side, 0, 0, size, size);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('image'));
    img.src = url;
  });
}

/* Square-crop and shrink a picked photo to a 256px JPEG data URL, so the stored avatar stays small
   enough for localStorage and previews instantly without a server. */
export function downscaleAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const side = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}
