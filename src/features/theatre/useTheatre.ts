import { useEffect, useMemo, useState } from 'react';
import type { Scene } from './scenes';
import { advance, collections, empty, playback, type Group } from './reel';

import { useSetting } from '../personal/useSetting';

export function useTheatre(featured: Scene[], progress: number, ready: boolean) {
  const [catalog, setCatalog] = useState<Scene[]>(featured);
  const [reel, setReel, reelReady] = useSetting('theatre', empty);
  const [pending, queue] = useState<{node:string;id:string}|null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const library = useMemo(() => collections(
    featured.map(scene => catalog.find(s => s.id === scene.id) ?? scene), catalog, progress, reel.saved),
    [featured, catalog, progress, reel.saved]);
  const current = playback(reel, library);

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
    if (catalog === featured || !ready || !reelReady) return;
    if (reel.temporary && !current.temporary) setReel(prev =>
      prev.temporary === reel.temporary ? { ...prev, temporary: '' } : prev);
  }, [ready, reelReady, catalog, featured, reel.temporary, current.temporary, setReel]);

  useEffect(() => {
    function onStory(event: Event) {
      const detail = (event as CustomEvent).detail;
      queue(detail?.id && detail.node ? {id:detail.id,node:detail.node} : null);
    }
    window.addEventListener('manosaba:story-cg', onStory);
    return () => window.removeEventListener('manosaba:story-cg', onStory);
  }, []);

  useEffect(() => {
    if (!pending || !ready || !reelReady || catalog === featured) return;
    // Consume once, against the current spoiler-filtered library, including after a retry.
    const scene = library.stills.find(s => s.id === pending.id && s.nodes.includes(pending.node));
    if (scene) setReel(prev => ({...prev, temporary:scene.id}));
    queue(null);
  }, [pending, ready, reelReady, catalog, featured, library, setReel]);

  function choose(group: Group, selected: string) {
    queue(null);
    setReel(prev => ({ ...prev, group, selected, temporary: '' }));
  }
  function preview(id: string) {
    queue(null);
    setReel(prev => ({ ...prev, temporary: id }));
  }
  function move(offset: number) {
    queue(null);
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
