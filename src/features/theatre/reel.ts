import type { Scene } from './scenes';

export const groups = ['featured', 'all', 'background', 'stills', 'kari', 'ending', 'saved'] as const;
export type Group = typeof groups[number];
export type Reel = { group: Group; selected: string; saved: string[]; temporary: string };
export const empty: Reel = { group: 'featured', selected: '', saved: [], temporary: '' };

export function restoreReel(raw: string | null): Reel {
  try {
    const r = JSON.parse(raw ?? '{}');
    return {
      group: groups.includes(r.group) ? r.group : 'featured',
      selected: typeof r.selected === 'string' ? r.selected : '',
      saved: Array.isArray(r.saved) ? [...new Set<string>(r.saved.filter((id: unknown) => typeof id === 'string'))] : [],
      temporary: typeof r.temporary === 'string' ? r.temporary : '',
    };
  } catch {
    return empty;
  }
}

export function collections(featured: Scene[], catalog: Scene[], progress: number, saved: string[]) {
  const all = catalog.filter(s => s.featured || s.chapter <= progress);
  const byId = new Map(all.map(s => [s.id, s]));
  return {
    featured, all,
    background: all.filter(s => s.category === 'background'),
    stills: all.filter(s => s.category === 'stills'),
    kari: all.filter(s => s.category === 'kari'),
    ending: all.filter(s => s.category === 'ending'),
    saved: saved.flatMap(id => byId.get(id) ?? []),
  };
}

export function playback(reel: Reel, library: ReturnType<typeof collections>) {
  const group = library[reel.group].length ? reel.group : 'featured';
  const list = library[group];
  const index = Math.max(0, list.findIndex(s => s.id === reel.selected));
  const temporary = library.all.find(s => s.id === reel.temporary);
  return { group, list, index, temporary };
}

// A one-off scene never consumes a step, even if the user clicked a thumbnail.
export function advance(reel: Reel, list: Scene[], index: number, offset: number): Reel {
  if (reel.temporary) return { ...reel, temporary: '' };
  const next = list[(index + offset % list.length + list.length) % list.length];
  return { ...reel, selected: next.id };
}
