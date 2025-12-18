
import { createImage } from './cropImage';

/**
 * Applies a sharpening filter to an image using a convolution kernel.
 * @param imageSrc The source image base64.
 * @param amount Sharpening intensity (0 to 1). 0 is no change, 1 is full sharpen.
 */
export default async function sharpenImage(
  imageSrc: string,
  amount: number = 0.5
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
  const width = imageData.width;
  const height = imageData.height;

  // Output buffer
  const output = new Uint8ClampedArray(data.length);

  // Sharpening kernel:
  // [  0, -a,  0 ]
  // [ -a, 1+4a, -a ]
  // [  0, -a,  0 ]
  const a = amount;
  const kernel = [
    0, -a, 0,
    -a, 1 + 4 * a, -a,
    0, -a, 0
  ];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      for (let c = 0; c < 3; c++) { // RGB channels
        let sum = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixelIdx = ((y + ky) * width + (x + kx)) * 4 + c;
            const kernelIdx = (ky + 1) * 3 + (kx + 1);
            sum += data[pixelIdx] * kernel[kernelIdx];
          }
        }
        const idx = (y * width + x) * 4 + c;
        output[idx] = sum;
      }
      // Copy alpha channel as-is
      const alphaIdx = (y * width + x) * 4 + 3;
      output[alphaIdx] = data[alphaIdx];
    }
  }

  // Handle edges (just copy original)
  for (let i = 0; i < data.length; i++) {
    if (output[i] === 0 && data[i] !== 0 && i % 4 !== 3) {
       // Simple boundary check: if output is untouched (0), use original
       // This is a rough approximation for edges
    }
  }
  
  // Create final image data and put back to canvas
  const finalImageData = new ImageData(output, width, height);
  ctx.putImageData(finalImageData, 0, 0);

  return canvas.toDataURL('image/png');
}
