import { useEffect, useMemo, useState } from 'react';
import type { Translate } from '../../i18n/interface';
import { archiveTypes, archiveUrl, formatBytes, unpack } from './archive-data';
import './archive.css';

const PAGE_SIZE = 100;

function readArchiveType() {
  if (typeof window === 'undefined') return 'all';
  const raw = window.location.hash.replace(/^#archive\/?/, '');
  if (!raw) return 'all';
  try {
    const value = decodeURIComponent(raw.split('/')[0]);
    return archiveTypes.includes(value) ? value : 'all';
  } catch {
    return 'all';
  }
}
function writeArchiveType(type: string) {
  if (typeof window === 'undefined' || !window.location.hash.startsWith('#archive')) return;
  window.history.replaceState(null, '', '#archive' + (type === 'all' ? '' : '/' + encodeURIComponent(type)));
}

let cached:ReturnType<typeof unpack>|undefined;

export default function Archive({ t }: { t: Translate }) {
  const [catalogue,set]=useState(cached);
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(cached){set(cached);return;}
    const controller=new AbortController();
    const url=import.meta.env.BASE_URL.replace(/\/?$/, '/')+'catalogue.json';
    fetch(url,{signal:controller.signal})
      .then(response=>{ if(!response.ok)throw Error('Missing catalogue'); return response.json(); })
      .then(data=>{ if(!controller.signal.aborted){cached=unpack(data);set(cached);} })
      .catch(()=>{ if(!controller.signal.aborted)fail(true); });
    return ()=>controller.abort();
  },[attempt]);
  if(!catalogue)return <div className="loading-leaf" role="status">
    {failed ? <button onClick={()=>{fail(false);retry(n=>n+1);}}>{t('missing')} · {t('retry')}</button> : t('loading')}
  </div>;
  return <CatalogueView t={t} catalogue={catalogue}/>;
}

function CatalogueView({t,catalogue}:{t:Translate;catalogue:ReturnType<typeof unpack>}) {
  const {files:archiveFiles,counts:archiveCounts,total:archiveTotalBytes}=catalogue;
  const [type, setType] = useState(readArchiveType);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const sync = () => { setType(readArchiveType()); setPage(1); };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const [sort,order]=useState<'path'|'bytes'|'original'>('original');
  const [copy,setCopy]=useState('');
  const [copyError,failure]=useState('');
  const [draft,edit]=useState<string>();
  async function copyPath(path:string) {
    failure('');
    try { await navigator.clipboard.writeText(path);setCopy(path); }
    catch { failure(path); }
  }
  useEffect(()=>{
    const timer=setTimeout(()=>setCopy(''),1600);
    return ()=>clearTimeout(timer);
  },[copy]);
  const term = query.trim().toLowerCase();
  const matches=useMemo(()=> {
    const words=term.split(/\s+/).filter(Boolean);
    return words.length?archiveFiles.filter(file=>{
      return words.every(w=>file.search.includes(w));
    }):archiveFiles;
  },[term,archiveFiles]);
  const counts=useMemo(()=>{
    if(!term)return archiveCounts;
    const count:Record<string,number>={};
    for(const f of matches)count[f.type]=(count[f.type]??0)+1;
    return count;
  },[matches,term,archiveCounts]);
  const filtered=useMemo(()=>{
    const list=matches.filter(file=>type==='all'||file.type===type);
    if(sort==='bytes')list.sort((a,b)=>b.bytes-a.bytes);
    if(sort==='path')list.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    return list;
  },[matches,type,sort]);
  const filteredBytes = useMemo(() => filtered.reduce((sum, file) => sum + file.bytes, 0), [filtered]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const slice = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const start = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(filtered.length, currentPage * PAGE_SIZE);

  const typeNames=['archiveImages','audioVoice','audioBgm','audioSfx','archiveSound','archiveVideo','archiveModel','archiveFont','archiveData'] as const;
  const nameOf=(id:string)=>id==='all'?t('any'):t(typeNames[archiveTypes.indexOf(id)]);
  function changeType(next: string) {
    setType(next);
    setPage(1);
    writeArchiveType(next);
  }
  function changeQuery(value: string) {
    document.getElementById('archive-results')?.scrollTo({top:0});
    setQuery(value);
    setPage(1);
  }
  function goPage(next: number) {
    setPage(Math.min(pages, Math.max(1, next)));
    edit(undefined);
    document.getElementById('archive-results')?.scrollTo({top:0});
  }

  return (
    <div className="archive-page">
      <aside className="archive-folio">
        <div className="archive-imprint">
          <h1>Index</h1><span>{t('archive')}</span>
          <p>{archiveFiles.length.toLocaleString()} {t('archiveFiles')}　·　{formatBytes(archiveTotalBytes)}</p>
        </div>
        <div className="catalogue-types" role="group" aria-label={t('archiveType')}>
          {['all',...archiveTypes].map((entry,i)=><button key={entry} aria-pressed={entry===type} onClick={()=>changeType(entry)}>
            <i>{String(i).padStart(2,'0')}</i><span>{nameOf(entry)}</span>
            <small>{(entry==='all'?matches.length:counts[entry]??0).toLocaleString()}</small>
          </button>)}
        </div>
      </aside>
      <div className="archive-ledger">
        <div className="archive-toolbar">
          <label className="archive-search">
            <i className="lens" aria-hidden="true" />
            <input type="search" value={query} onChange={event=>changeQuery(event.target.value)}
              aria-label={t('archiveSearch')} placeholder={t('archiveSearch')} autoComplete="off" spellCheck={false}/>
          </label>
          {query&&<button type="button" aria-label={t('clear')} onClick={()=>changeQuery('')}>×</button>}
        </div>
        <div className="archive-summary">
          <div aria-live="polite"><b>{nameOf(type)}</b>　{filtered.length.toLocaleString()}　·　{formatBytes(filteredBytes)}</div>
          <div className="archive-order">
            {(['path','bytes'] as const).map(k=><button key={k} onClick={()=>{order(sort===k?'original':k);setPage(1);}}
              aria-pressed={sort===k}>{k==='path'?t('archivePath')+' ↑':t('archiveSize')+' ↓'}</button>)}
          </div>
        </div>
        <div className="archive-results" id="archive-results" key={type+sort+currentPage}>
          {!filtered.length?<div className="archive-empty">
            <p>{t('archiveEmpty')}</p>
            <button onClick={()=>{changeType('all');changeQuery('');}}>{t('clear')}　↺</button>
          </div>:<ol className="archive-list" start={start}>
            {slice.map(file=>{
              const split=file.path.lastIndexOf('/')+1;
              const name=file.path.slice(split);
              return <li className="archive-row" key={file.path}>
                <i className="extension" aria-label={nameOf(file.type)}>{name.split('.').pop()?.slice(0,5)}</i>
                <div className="archive-path" title={file.path}>
                  <strong>{name}</strong><code>{file.path.slice(0,split)}</code>
                  {copyError===file.path&&<input aria-label={t('copyPath')} readOnly value={file.path} onFocus={e=>e.target.select()}/>}
                </div>
                <span className="archive-size">{formatBytes(file.bytes)}</span>
                <button className="archive-copy" title={copy===file.path?t('copiedPng'):t('copyPath')} aria-label={t('copyPath')+' · '+name}
                  onClick={()=>copyPath(file.path)}>
                  <svg viewBox="0 0 24 24"><path d={copy===file.path?'M4 12l5 5L21 5':'M5 15H3V3h12v2M8 8h12v13H8z'}/></svg>
                </button>
                <a className="archive-download" href={archiveUrl(file.path)} target="_blank" rel="noopener" download
                  title={t('archiveDownload')} aria-label={t('archiveDownload')+' · '+name}>
                  <svg viewBox="0 0 24 24"><path d="M12 2v14m-6-6 6 6 6-6M4 17v4h16v-4"/></svg>
                </a>
              </li>;
            })}
          </ol>}
        </div>
        {!!filtered.length && <div className="archive-pager" aria-label={t('archivePage')}>
          <small>{start.toLocaleString()} — {end.toLocaleString()}</small>
          <button disabled={currentPage<=1} onClick={()=>goPage(1)} aria-label={t('firstPage')}>⇤</button>
          <button disabled={currentPage<=1} onClick={()=>goPage(currentPage-1)} aria-label={t('prev')}>⟵</button>
          <form onSubmit={event=>{event.preventDefault();goPage(Number(draft)||currentPage);}}>
            <input inputMode="numeric" value={draft??currentPage} onFocus={e=>e.target.select()}
              onBlur={()=>{if(draft!==undefined)goPage(Number(draft)||currentPage);}}
              onChange={e=>edit(e.target.value.replace(/[^0-9]/g,'').slice(0,5))} aria-label={t('archivePage')}/>
            <span> /　{pages}</span>
          </form>
          <button disabled={currentPage>=pages} onClick={()=>goPage(currentPage+1)} aria-label={t('next')}>⟶</button>
          <button disabled={currentPage>=pages} onClick={()=>goPage(pages)} aria-label={t('lastPage')}>⇥</button>
        </div>}
      </div>
    </div>
  );
}
