export function getStaticPaths() {
  return ['act01','act02'].map(act => ({ params:{act} }));
}

export function GET({params}) {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const path = base + '#story/' + params.act;
  return new Response(`<!doctype html><meta charset="utf-8"><title>Manosaba Library</title>
    <a href="${path}">劇情圖譜</a>
    <script>
      const node = location.hash.match(/^#node-([a-zA-Z0-9_]+)$/);
      location.replace(${JSON.stringify(path)} + (node ? '/' + node[1] + '/read' : ''));
    </script>`, {headers:{'Content-Type':'text/html; charset=utf-8'}});
}
