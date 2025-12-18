
import { createImage } from './cropImage';

export type FilterType = 'None' | 'Vintage' | 'Grayscale' | 'Sepia' | 'Warm' | 'Cool';

export const FILTER_MAP: Record<FilterType, string> = {
  'None': 'none',
  'Grayscale': 'grayscale(100%)',
  'Sepia': 'sepia(100%)',
  'Vintage': 'sepia(40%) contrast(120%) brightness(110%) saturate(140%)',
  'Warm': 'sepia(30%) saturate(140%) brightness(105%)',
  'Cool': 'hue-rotate(180deg) saturate(110%) brightness(105%) opacity(0.9) grayscale(10%)'
};

export default async function applyPredefinedFilter(
  imageSrc: string,
  filterType: FilterType
): Promise<string> {
  if (filterType === 'None') return imageSrc;

  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get canvas context');
  }

  canvas.width = image.width;
  canvas.height = image.height;

  // Set the filter before drawing
  ctx.filter = FILTER_MAP[filterType];
  ctx.drawImage(image, 0, 0);

  return canvas.toDataURL('image/png');
}
