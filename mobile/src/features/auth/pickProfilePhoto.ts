import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

export async function pickProfilePhoto(): Promise<string | undefined> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled) return undefined;

  // Apply the picker crop, then re-encode only a small thumbnail without EXIF.
  const { uri } = result.assets[0];
  const context = ImageManipulator.manipulate(uri, { maxWidth: 1024, maxHeight: 1024 });
  try {
    const source = await context.renderAsync();
    const { width, height } = source;
    const side = Math.min(width, height);
    const thumbnail = await context.crop({
      originX: Math.floor((width - side) / 2),
      originY: Math.floor((height - side) / 2),
      width: side,
      height: side,
    }).resize({ width: 320, height: 320 }).renderAsync();
    const { base64 } = await thumbnail.saveAsync({
      format: SaveFormat.JPEG, compress: 0.85, base64: true,
    });
    if (!base64 || base64.length > 174764) throw new Error('Invalid photo');
    return base64;
  } finally {
    context.release();
  }
}
