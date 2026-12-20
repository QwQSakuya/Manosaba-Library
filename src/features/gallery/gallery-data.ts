import raw from '../../../data/gallery-manifest.json';

export type GalleryCategory = { id: string; label: string };
export type GalleryItem = {
  id: string;
  file: string;
  thumb: string;
  category: string;
  title: string;
  w: number;
  h: number;
  original: string | null;
};

export const galleryCategories = raw.categories as GalleryCategory[];
export const galleryItems = raw.items as GalleryItem[];
export const galleryById = new Map(galleryItems.map(item => [item.id, item]));
