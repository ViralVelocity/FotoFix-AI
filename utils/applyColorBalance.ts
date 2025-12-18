
import { createImage } from './cropImage';

/**
 * Adjusts the color balance (temperature and tint) of an image.
 * @param imageSrc Base64 image source
 * @param temperature -100 (Cool) to 100 (Warm)
 * @param tint -100 (Green) to 100 (Magenta)
 */
export default async function applyColorBalance(
  imageSrc: string,
  temperature: number,
  tint: number
): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  canvas.width = image.width;
  canvas.height = image.height;
  ctx.drawImage(image, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Temperature shift (Yellow-Blue)
  // + Warm: Increases Red and Green, Decreases Blue
  // - Cool: Decreases Red and Green, Increases Blue
  const t = temperature / 2; 

  // Tint shift (Green-Magenta)
  // + Magenta: Increases Red and Blue, Decreases Green
  // - Green: Decreases Red and Blue, Increases Green
  const p = tint / 2;

  for (let i = 0; i < data.length; i += 4) {
    // Red
    data[i] = Math.min(255, Math.max(0, data[i] + t + p));
    // Green
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + t - p));
    // Blue
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] - t + p));
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}
