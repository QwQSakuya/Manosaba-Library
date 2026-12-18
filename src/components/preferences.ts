import { useEffect, useState } from 'react';
import { languages, type Locale } from '../i18n/interface';

export interface Preferences {
  locale: Locale;
  theme: 'dark' | 'light';
  mode: 'full' | 'fast';
  motion: boolean;
  protect: boolean;
  progress: number;
}

const key = 'manosaba.ui.v2';
const defaults: Preferences = {
  locale: 'zh-Hans', theme: 'dark', mode: 'full', motion: true, protect: true, progress: 0,
};

function restore(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      locale: Object.hasOwn(languages, saved.locale) ? saved.locale : defaults.locale,
      theme: saved.theme === 'light' ? 'light' : 'dark',
      mode: saved.mode === 'fast' ? 'fast' : 'full',
      motion: saved.motion !== false,
      protect: saved.protect !== false,
      progress: Number.isInteger(saved.progress) && saved.progress >= 0 && saved.progress <= 12
        ? saved.progress : 0,
    };
  } catch {
    return defaults;
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState(defaults);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    setPrefs(restore());
    setReady(true);
    return () => media.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      // Private browsing can restrict storage. Changes still apply to this tab.
    }
  }, [prefs, ready]);
  function update(change: Partial<Preferences>) {
    setPrefs(previous => ({ ...previous, ...change }));
  }
  return { prefs, update, reduced, animate: ready && prefs.motion && !reduced, ready };
}
