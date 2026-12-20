import { useCallback, useEffect, useRef, useState } from 'react';
import { getSetting, setSetting, watchLibrary, type Backup } from './personal-store';

type Key = 'preferences'|'theatre'|'audio';

// Hydration and notifications are reads, never writes. Only explicit changes persist.
export function useSetting<K extends Key>(key: K, initial: NonNullable<Backup[K]>) {
  type Value = NonNullable<Backup[K]>;
  const [value, display] = useState<Value>(initial);
  const [ready, loaded] = useState(false);
  const local = useRef(initial);
  const revision = useRef(0);
  useEffect(() => {
    let mounted = true;
    function refresh() {
      const ticket = ++revision.current;
      void getSetting(key).then(saved => {
        if (!mounted || revision.current !== ticket) return;
        local.current = saved ?? initial;
        display(local.current);
      }).catch(() => { /* Session-only when browser storage is unavailable. */ })
        .finally(() => { if (mounted) loaded(true); });
    }
    const stop = watchLibrary(key, refresh);
    refresh();
    return () => { mounted = false; stop(); };
  }, [key,initial]);
  const change = useCallback((action: (previous:Value)=>Value) => {
    const next = action(local.current);
    if (next === local.current) return;
    ++revision.current;
    local.current = next;
    display(next);
    void setSetting(key,next).catch(() => { /* Keep the session value. */ });
  }, [key]);
  return [value, change, ready] as const;
}
