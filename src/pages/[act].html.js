const pages = ['act01','act02','gallery','workshop','player','records','evidence','audio','archive','credits'];

export function getStaticPaths() {
  return pages.map(act => ({ params:{act} }));
}

export function GET({params}) {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const page = params.act;
  const route = page.startsWith('act') ? 'story/' + page : page === 'player' ? 'audio/bgm' : page;
  return new Response(`<!doctype html><meta charset="utf-8"><title>Manosaba Library</title>
    <a href="${base}#${route}">Manosaba Library</a>
    <script>
      const dest = new URL(${JSON.stringify(base)}, location.origin);
      dest.search = location.search;
      const page = ${JSON.stringify(page)};
      let route = ${JSON.stringify(route)};
      const hash = location.hash.slice(1);
      const get = key => dest.searchParams.get(key);
      const open = get('open') || get('id');
      if (page.startsWith('act')) {
        const node = hash.match(/^node-([a-zA-Z0-9_]+)$/);
        if (node) route += '/' + node[1] + '/read';
      } else if (page === 'gallery' && (hash === 'workshop' || hash.startsWith('workshop/'))) {
        route = hash;
      } else if (page === 'gallery' && open) {
        route += (open.startsWith('Still_') ? '/stills/' : '/all/') + encodeURIComponent(open);
      } else if (page === 'player' && open) {
        route += '/' + encodeURIComponent(open);
      } else if (hash) {
        route = hash === route || hash.startsWith(route + '/') ? hash : route + '/' + hash;
      } else if (page === 'audio' && open) {
        route += '/bgm/' + encodeURIComponent(open);
      } else {
        const key = page === 'archive' ? get('type') : page === 'workshop' ? get('character') : open;
        if (key) route += '/' + encodeURIComponent(key);
      }
      dest.hash = route;
      location.replace(dest.href);
    </script>`, {headers:{'Content-Type':'text/html; charset=utf-8'}});
}
