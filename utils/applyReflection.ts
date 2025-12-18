
import { createImage } from './cropImage';

/**
 * Adds a subtle reflection to the bottom of an image.
 * This bakes the reflection into the image file itself.
 */
export default async function applyReflection(
  imageSrc: string,
  reflectionOpacity: number = 0.3,
  reflectionHeightFactor: number = 0.4
): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  const reflectionHeight = Math.round(image.height * reflectionHeightFactor);
  canvas.width = image.width;
  canvas.height = image.height + reflectionHeight;

  // 1. Draw original image
  ctx.drawImage(image, 0, 0);

  // 2. Prepare the reflection
  ctx.save();
  
  // Move to the start of the reflection area
  ctx.translate(0, image.height + reflectionHeight);
  // Flip vertically
  ctx.scale(1, -1);
  
  // Create a temporary canvas for the flipped image to apply a fade
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = image.width;
  tempCanvas.height = reflectionHeight;
  const tempCtx = tempCanvas.getContext('2d');
  
  if (tempCtx) {
    // Draw only the bottom part of the image for the reflection
    tempCtx.drawImage(
      image, 
      0, image.height - reflectionHeight, image.width, reflectionHeight, 
      0, 0, image.width, reflectionHeight
    );
    
    // Apply linear gradient fade
    tempCtx.globalCompositeOperation = 'destination-in';
    const gradient = tempCtx.createLinearGradient(0, 0, 0, reflectionHeight);
    gradient.addColorStop(0, `rgba(0, 0, 0, ${reflectionOpacity})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    tempCtx.fillStyle = gradient;
    tempCtx.fillRect(0, 0, image.width, reflectionHeight);
    
    // Draw the faded reflection onto main canvas
    ctx.drawImage(tempCanvas, 0, 0);
  }

  ctx.restore();

  return canvas.toDataURL('image/png');
}
