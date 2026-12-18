import { useEffect, useMemo, useState } from 'react';
import type { Scene } from './scenes';
import { advance, collections, empty, playback, restoreReel, type Group } from './reel';

const key = 'manosaba.theatre.v2';

export function useTheatre(featured: Scene[], progress: number, ready: boolean) {
  const [catalog, setCatalog] = useState<Scene[]>(featured);
  const [reel, setReel] = useState(empty);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const library = useMemo(() => collections(
    featured.map(scene => catalog.find(s => s.id === scene.id) ?? scene), catalog, progress, reel.saved),
    [featured, catalog, progress, reel.saved]);
  const current = playback(reel, library);

  useEffect(() => {
    try { setReel(restoreReel(localStorage.getItem(key))); } catch { /* Session only. */ }
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setFailed(false);
    fetch(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'theatre.json', { signal: abort.signal })
      .then(response => {
        if (!response.ok) throw new Error('Missing theatre catalog');
        return response.json();
      })
      .then(data => {
        if (!Array.isArray(data) || !data.length) throw new Error('Empty theatre catalog');
        setCatalog(data);
      })
      .catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [attempt]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(key, JSON.stringify(reel)); } catch { /* Session only. */ }
  }, [ready, reel]);

  useEffect(() => {
    if (catalog === featured || !ready) return;
    if (reel.temporary && !current.temporary) setReel(prev =>
      prev.temporary === reel.temporary ? { ...prev, temporary: '' } : prev);
  }, [ready, catalog, featured, reel.temporary, current.temporary]);

  useEffect(() => {
    function onStory(event: Event) {
      const detail = (event as CustomEvent).detail;
      const scene = library.stills.find(s => s.id === detail?.id && s.nodes.includes(detail.node));
      if (scene) setReel(prev => ({ ...prev, temporary: scene.id }));
    }
    window.addEventListener('manosaba:story-cg', onStory);
    return () => window.removeEventListener('manosaba:story-cg', onStory);
  }, [library]);

  function choose(group: Group, selected: string) {
    setReel(prev => ({ ...prev, group, selected, temporary: '' }));
  }
  function preview(id: string) {
    setReel(prev => ({ ...prev, temporary: id }));
  }
  function move(offset: number) {
    setReel(prev => {
      const { list, index } = playback(prev, library);
      return advance(prev, list, index, offset);
    });
  }
  function toggle(id: string) {
    setReel(prev => ({ ...prev, saved: prev.saved.includes(id)
      ? prev.saved.filter(item => item !== id) : [...prev.saved, id] }));
  }
  function shift(id: string, direction: number) {
    const adjacent = library.saved[library.saved.findIndex(s => s.id === id) + direction];
    if (!adjacent) return;
    setReel(prev => {
      const saved = [...prev.saved];
      const a = saved.indexOf(id), b = saved.indexOf(adjacent.id);
      if (a < 0 || b < 0) return prev;
      [saved[a], saved[b]] = [saved[b], saved[a]];
      return { ...prev, saved };
    });
  }
  return { ...current, library, choose, preview, toggle, shift, move,
    failed, loading: catalog === featured && !failed, retry: () => retry(n => n + 1) };
}
export type TheatreState = ReturnType<typeof useTheatre>;
