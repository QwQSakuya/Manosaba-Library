import { useEffect, useState } from 'react';

export function useBook<T>(path: string) {
  const [value, setValue] = useState<{path:string; data?: T; error?: boolean}>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'story/' + path + '.json', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(path);
        return response.json();
      }).then(data => {
        if (!controller.signal.aborted) setValue({ path, data });
      }).catch(() => {
        if (!controller.signal.aborted) setValue({ path, error: true });
      });
    return () => controller.abort();
  }, [path, attempt]);
  return { ...(value?.path === path && value), retry: () => { setValue(undefined); retry(n => n + 1); } };
}
