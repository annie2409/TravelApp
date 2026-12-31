export type Crop = {
  image: HTMLImageElement;
  zoom: number;
  x: number;
  y: number;
};

export async function loadPhoto(file: File): Promise<Crop> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a photo under 10 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return { image, zoom: 1, x: 0, y: 0 };
  } catch {
    throw new Error('Could not open this photo. Try a different image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Offsets are fractions of the visible square. Clamp them so the crop stays
// inside the source image, even when zooming back out after dragging.
export function clampCrop({ image, zoom, x, y }: Crop): Crop {
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height) / zoom;
  const clamp = (value: number, size: number) => {
    const limit = (size / side - 1) / 2;
    return Math.max(-limit, Math.min(limit, value));
  };
  return { image, zoom, x: clamp(x, width), y: clamp(y, height) };
}

export function drawCrop(canvas: HTMLCanvasElement, { image, zoom, x, y }: Crop) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height) / zoom;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the photo in this browser.');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 320, 320);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, (width - side) / 2 - x * side, (height - side) / 2 - y * side, side, side, 0, 0, 320, 320);
}

// Encode only on Save, never on every pointer move.
export function encodePhoto(crop: Crop) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  drawCrop(canvas, crop);
  const jpeg = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  if (!jpeg || jpeg.length > 174764) throw new Error('Could not prepare this photo. Try a different image.');
  return jpeg;
}
