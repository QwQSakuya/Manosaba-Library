import { galleryItems } from './gallery-data';

// During development Vite serves the files directly. Importing every URL module
// in the browser would stall the first visit with thousands of tiny requests.
const photos: Record<string,string> = import.meta.env.DEV
  ? Object.fromEntries(Object.keys(import.meta.glob('../../../assets/cg/**/*.webp')).map(key=>[
      key,import.meta.env.BASE_URL.replace(/\/?$/, '/')+key.slice('../../../'.length).split('/').map(encodeURIComponent).join('/'),
    ]))
  : (await import('./photos')).default;
export function photoUrl(relative: string) {
  return photos['../../../assets/cg/' + relative];
}
export const availableItems = galleryItems.filter(item => photoUrl(item.file) && photoUrl(item.thumb));
