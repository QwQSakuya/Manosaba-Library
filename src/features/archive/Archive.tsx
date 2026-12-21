import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Translate } from '../../i18n/interface';
import { archiveTypes, archiveUrl, formatBytes, unpack } from './archive-data';
import type { Scene } from '../theatre/scenes';
import { people } from '../cast/people';
import { Audition } from './Audition';
import './archive.css';

type Props = {t:Translate; scenes:Scene[]; limited:boolean};
const routes=['images','voice','bgm','sfx','sound','video','model','font','data'];
const routeOf=(id:string)=>'#archive/'+(routes[archiveTypes.indexOf(id)]??'all');
const number=(n:number)=>n.toLocaleString('en-US');

function readView(){
  const [,segment,term='']=location.hash.split('/');
  try {
    const slug=decodeURIComponent(segment||'');
    const type=archiveTypes[routes.indexOf(slug)]??(archiveTypes.includes(slug)?slug:'all');
    return {type,query:decodeURIComponent(term),browsing:!!slug};
  } catch {return {type:'all',query:'',browsing:false};}
}

type Preview={image:string;thumb:string;category?:string;id:string};
async function galleryPreviews() {
  const { availableItems,photoUrl }=await import('../gallery/available');
  const byPath=new Map<string,Preview>();
  for(const item of availableItems){
    if(item.original)byPath.set(item.original,{
      image:photoUrl(item.file),thumb:photoUrl(item.thumb),category:item.category,id:item.id
    });
  }
  return byPath;
}

const PAGE_SIZE = 100;

let cached:ReturnType<typeof unpack>|undefined;

export default function Archive({ t,scenes,limited }:Props) {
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
  return <CatalogueView t={t} catalogue={catalogue} limited={limited} scenes={scenes}/>;
}

function CatalogueView({t,catalogue,scenes,limited}:Props & {catalogue:ReturnType<typeof unpack>}) {
  const {files:archiveFiles,counts:archiveCounts,total:archiveTotalBytes}=catalogue;
  const [{type,query,browsing},show] = useState(readView);
  const [page, setPage] = useState(1);
  const [preview,inspect]=useState('');
  const [plates,setPlates]=useState<Map<string,Preview>>();
  const needsArt=browsing&&!limited&&(type==='all'||type===archiveTypes[0]);
  useEffect(()=>{
    if(!needsArt||plates)return;
    let active=true;
    galleryPreviews().then(images=>{if(active)setPlates(images);})
      .catch(()=>{ /* Theatre previews and original links still work offline. */ });
    return ()=>{active=false;};
  },[needsArt,plates]);
  useEffect(()=>{
    if(browsing)document.querySelector('.catalogue-types button[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'});
  },[type,browsing]);
  const pictures=useMemo(()=>new Map(scenes.map(item=>[item.id,item])),[scenes]);
  const picture=(path:string):Preview|undefined=>
    (!limited&&plates?.get(path))||pictures.get(path.slice(path.lastIndexOf('/')+1,path.lastIndexOf('.')));
  useEffect(() => {
    const sync = () => {
      if(!/^#archive(?:\/|$)/.test(location.hash))return;
      const next=readView();
      const apply=()=>{
        if(!/^#archive(?:\/|$)/.test(location.hash))return;
        show(readView());setPage(1);inspect('');edit(undefined);order('original');
      };
      // Share the search field between cover and catalogue, without delaying filters.
      if(next.browsing!==browsing && document.startViewTransition &&
         document.querySelector('main[data-mode=full][data-motion=on]') &&
         !document.querySelector('dialog[open]')){
        document.startViewTransition(()=>flushSync(apply));
      } else apply();
    };
    const back=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;
      if(preview){event.stopImmediatePropagation();inspect('');}
      else if(browsing){event.stopImmediatePropagation();location.hash='archive';}
    };
    window.addEventListener('hashchange',sync);
    window.addEventListener('keydown',back,true);
    return ()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('keydown',back,true);};
  }, [preview,browsing]);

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
    if(sort==='original'&&type===archiveTypes[0]){
      // Keep familiar locations at the front even when the full gallery arrives later.
      const rank=(path:string)=>{
        const art=picture(path);
        if(!art)return 0;
        if(pictures.get(art.id)?.featured)return 4;
        if(art.category==='background')return 3;
        return art.category==='stills'?2:1;
      };
      list.sort((a,b)=>rank(b.path)-rank(a.path));
    }
    return list;
  },[matches,type,sort,pictures,plates,limited]);
  const filteredBytes = useMemo(() => filtered.reduce((sum, file) => sum + file.bytes, 0), [filtered]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const slice = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const start = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(filtered.length, currentPage * PAGE_SIZE);

  const typeNames=['archiveImages','audioVoice','audioBgm','audioSfx','archiveSound','archiveVideo','archiveModel','archiveFont','archiveData'] as const;
  const nameOf=(id:string)=>id==='all'?t('any'):t(typeNames[archiveTypes.indexOf(id)]);
  const url=(id:string,term:string)=>routeOf(id)+(term?'/'+encodeURIComponent(term):'');
  function changeType(next:string) {
    if(next===type&&browsing){goPage(1);return;}
    location.hash=url(next,query);
  }
  function changeQuery(value:string) {
    document.getElementById('archive-results')?.scrollTo({top:0});
    show({type,query:value,browsing});
    inspect('');setPage(1);edit(undefined);
    if(browsing)history.replaceState(null,'',url(type,value));
  }
  function goPage(next: number) {
    inspect('');
    setPage(Math.min(pages, Math.max(1, next)));
    edit(undefined);
    document.getElementById('archive-results')?.scrollTo({top:0});
  }

  const search=<form className="archive-toolbar" role="search" onSubmit={e=>{e.preventDefault();if(!browsing)changeType(type);}}>
    <label className="archive-search">
      <i className="lens" aria-hidden="true" />
      <input type="search" value={query} onChange={event=>changeQuery(event.target.value)}
        aria-label={t('archiveSearch')} placeholder={t('archiveFind')} autoComplete="off" spellCheck={false}/>
    </label>
    {query&&<button type="button" aria-label={t('clear')} onClick={()=>changeQuery('')}>×</button>}
  </form>;
  if(!browsing)return <section className="vault">
    <div className="vault-cover">
      <div className="vault-title">
        <span>{t('archive')}</span>
        <h1 lang="en">The <i>Archive</i></h1>
        <p>{number(archiveFiles.length)} {t('archiveFiles')}　/　{formatBytes(archiveTotalBytes)}</p>
        {search}
        <a href={url('all',query)}>{query?number(matches.length)+' '+t('archiveFiles'):t('archiveBrowse')} <span>⟶</span></a>
      </div>
      <div className="vault-volumes">
        {archiveTypes.slice(0,3).map((id,i)=><a href={url(id,query)} key={id}>
          <div className="volume-art">
            {i===1&&<img src={people[1].image} alt=""/>}
            {i===2&&<div className="archive-disc"/>}
            <i aria-hidden="true">{['I','II','III'][i]}</i>
          </div>
          <span>{nameOf(id)}</span><small>{number(counts[id]??0)}</small>
        </a>)}
      </div>
    </div>
    <nav className="vault-index" aria-label={t('archiveType')}>
      {archiveTypes.slice(3).map((id,i)=><a key={id} href={url(id,query)}>
        <i>0{i+4}</i><span>{nameOf(id)}</span><small>{number(counts[id]??0)}</small>
      </a>)}
    </nav>
  </section>;
  return (
    <div className="archive-page">
      <aside className="archive-folio">
        <div className="archive-imprint">
          {preview&&type===archiveTypes[0]&&picture(preview)&&<img key={preview} className="archive-focus" src={picture(preview)?.thumb} alt=""/>}
          <a href="#archive">⟵　{t('archiveLanding')}</a><h1>Archive</h1>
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
        {search}
        {limited&&<small className="raw-notice">{t('archiveWarning')}</small>}
        <div className="archive-summary">
          <div aria-live="polite"><b>{nameOf(type)}</b>　{filtered.length.toLocaleString()}　·　{formatBytes(filteredBytes)}</div>
          <div className="archive-order">
            {(['path','bytes'] as const).map(k=><button key={k} onClick={()=>{order(sort===k?'original':k);goPage(1);}}
              aria-pressed={sort===k}>{k==='path'?t('archivePath')+' ↑':t('archiveSize')+' ↓'}</button>)}
          </div>
        </div>
        <div className="archive-results" id="archive-results" key={type+sort+currentPage}>
          {!filtered.length?<div className="archive-empty">
            <p>{t('archiveEmpty')}</p>
            <button onClick={()=>{history.replaceState(null,'','#archive/all');show({type:'all',query:'',browsing:true});goPage(1);}}>{t('clear')}　↺</button>
          </div>:<ol className="archive-list" start={start}>
            {slice.map(file=>{
              const split=file.path.lastIndexOf('/')+1;
              const name=file.path.slice(split);
              const art=file.type===archiveTypes[0]?picture(file.path):undefined;
              const audio=/\.(ogg|wav|mp3)$/i.test(name);
              const open=preview===file.path;
              return <li className="archive-row" key={file.path} data-active={open}>
                {art||audio ? <button className="sample" aria-label={t('archivePreview')+' · '+name} aria-expanded={open}
                  onClick={()=>inspect(open?'':file.path)}>
                  {art?<img src={art.thumb} alt="" loading="lazy"/>:<svg viewBox="0 0 32 32"><path d="M3 14v4m5-9v14m5-19v24m5-17v10m5-15v20m5-14v8"/></svg>}
                </button>:<i className="extension" aria-label={nameOf(file.type)}>{name.split('.').pop()?.slice(0,5)}</i>}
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
                {open&&<div className="archive-sample">
                  {art?<><button aria-label={t('close')} onClick={()=>inspect('')}><img src={art.image} alt={name}/></button>
                    {!limited&&art.category&&<a href={'#gallery/'+art.category+'/'+encodeURIComponent(art.id)}>{t('galleryTitle')} ↗</a>}</>:
                    <Audition t={t} src={archiveUrl(file.path)}/>}
                </div>}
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
