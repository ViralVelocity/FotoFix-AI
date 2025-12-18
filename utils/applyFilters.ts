
import { createImage } from './cropImage';

export default async function applyFilters(
  imageSrc: string,
  brightness: number,
  contrast: number
): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  canvas.width = image.width;
  canvas.height = image.height;

  // Apply filters via canvas context
  // CSS filter format: brightness(100%) contrast(100%)
  // Note: Canvas filter support is good in modern browsers
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
  ctx.drawImage(image, 0, 0);

  return canvas.toDataURL('image/png');
}
