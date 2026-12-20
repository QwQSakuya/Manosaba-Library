import { useEffect, useState } from 'react';
import { useSetting } from '../features/personal/useSetting';
import { type Locale } from '../i18n/interface';

export interface Preferences {
  locale: Locale;
  theme: 'dark' | 'light';
  mode: 'full' | 'fast';
  motion: boolean;
  protect: boolean;
  progress: number;
}

const defaults: Preferences = {
  locale: 'zh-Hans', theme: 'dark', mode: 'full', motion: true, protect: true, progress: 0,
};

export function usePreferences() {
  const [prefs, setPrefs, ready] = useSetting('preferences', defaults);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  function update(change: Partial<Preferences>) {
    setPrefs(previous => ({ ...previous, ...change }));
  }
  return { prefs, update, reduced, animate: ready && prefs.motion && !reduced, ready };
}
