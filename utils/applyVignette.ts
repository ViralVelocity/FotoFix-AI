
import { createImage } from './cropImage';

/**
 * Applies a radial vignette effect to an image.
 * @param imageSrc The source image base64.
 * @param intensity Intensity of the vignette (0 to 1).
 */
export default async function applyVignette(
  imageSrc: string,
  intensity: number = 0.5
): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  const w = image.width;
  const h = image.height;
  canvas.width = w;
  canvas.height = h;

  // 1. Draw the original image
  ctx.drawImage(image, 0, 0);

  // 2. Create the vignette overlay
  ctx.save();
  
  const centerX = w / 2;
  const centerY = h / 2;
  // Radius to cover the corners
  const outerRadius = Math.sqrt(Math.pow(centerX, 2) + Math.pow(centerY, 2));
  
  // We use a radial gradient to create the vignette
  const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, outerRadius);
  
  // Transparent in the middle
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  // Start darkening around 60% of the way out
  gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  // Darkest at the edges based on intensity
  gradient.addColorStop(1, `rgba(0, 0, 0, ${intensity * 0.8})`);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  
  ctx.restore();

  return canvas.toDataURL('image/png');
}
