import { usePageWheel } from '../features/cast/usePageWheel';
import { cancelDismiss, dismiss } from './dismiss';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import Matches from '../features/story/Matches';
import Theatre from '../features/theatre/Theatre';
import type { Scene } from '../features/theatre/scenes';
import { type Shelf } from '../features/theatre/Collection';
import { useTheatre } from '../features/theatre/useTheatre';
import Cast, { type FanHandle } from '../features/cast/Cast';
import { people } from '../features/cast/people';
import Dossier from '../features/cast/Dossier';
import { translate } from '../i18n/interface';
import { usePreferences } from './preferences';
import { Butterflies, useSecrets } from '../features/secrets/Secrets';

import { Cross, Star, Progress } from './Chooser';
import { useReveal, Settings, Plate, type Panel } from './Plates';

const Story = lazy(() => import('../features/story/Story'));
const Dialogue = lazy(() => import('../features/dialogue/Dialogue'));
const Records = lazy(() => import('../features/records/Records'));
const Evidence = lazy(() => import('../features/evidence/Evidence'));
const Gallery = lazy(() => import('../features/gallery/Gallery'));
const Audio = lazy(() => import('../features/audio/Audio'));
const Archive = lazy(() => import('../features/archive/Archive'));
const Credits = lazy(() => import('../features/credits/Credits'));
const Workshop = lazy(() => import('../features/workshop/Workshop'));
const Personal = lazy(() => import('../features/personal/Personal'));

export default function Library({ scenes, logo }: { scenes: Scene[]; logo: string }) {
  const { prefs, update, reduced, animate, ready } = usePreferences();
  const { locale, theme, mode, protect } = prefs;
  const t = translate(locale);
  const [cast, setCast] = useState(false);
  const [story, setStory] = useState(false);
  const [studio, setStudio] = useState(false);
  const [records, setRecords] = useState(false);
  const [evidence, setEvidence] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [audio, setAudio] = useState(false);
  const [archive, setArchive] = useState(false);
  const [credits, setCredits] = useState(false);
  const [workshop, setWorkshop] = useState(false);
  const [personal, setPersonal] = useState(false);
  const [shelf, setShelf] = useState<Shelf>('closed');
  const theatre = useTheatre(scenes, protect ? prefs.progress : 12, ready);
  const [actor, setActor] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [preview, previewImage] = useState<string>();
  const [filter, setFilter] = useState<'any'|'cast'|'collection'|'texts'|'referencesFilter'>('any');
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const fan = useRef<FanHandle>(null);
  const search = useRef<HTMLInputElement>(null);
  const person = people[actor];
  const loading=<div className="loading-leaf" role="status">{t('loading')}</div>;
  const compact = mode === 'fast';
  const { knock, shot, finishShot } = useSecrets(animate);

  usePageWheel(dialog,panel==='profile' && animate && !compact,actor);
  useReveal(dialog, panel, animate && !compact);
  function changePanel(next: Panel | null) {
    if (!next && (panel!=='profile' || !document.startViewTransition)) {
      dismiss(dialog.current,()=>setPanel(null),'0 -16px');
      return;
    }
    cancelDismiss(dialog.current);
    const cardTransition = (next === 'profile' || panel === 'profile') && !compact;
    if (!cardTransition || !animate || !document.startViewTransition) {
      setPanel(next);
      return;
    }
    document.startViewTransition(() => flushSync(() => setPanel(next)));
  }

  useEffect(() => {
    function readRoute() {
      const route = location.hash === '#cast';
      const atlas = /^#story(?:\/|$)/.test(location.hash);
      const compose = location.hash === '#dialogue';
      const ledger = /^#records(?:\/|$)/.test(location.hash);
      const exhibits = /^#evidence(?:\/|$)/.test(location.hash);
      const chamber = /^#gallery(?:\/|$)/.test(location.hash);
      const sound = /^#audio(?:\/|$)/.test(location.hash);
      const index = /^#archive(?:\/|$)/.test(location.hash);
      const colophon = /^#credits(?:\/|$)/.test(location.hash);
      const atelier = /^#workshop(?:\/|$)/.test(location.hash);
      const privateShelf = /^#library(?:\/|$)/.test(location.hash);
      if (route !== cast || atlas !== story || compose !== studio || ledger !== records || exhibits !== evidence || chamber !== gallery || sound !== audio || index !== archive || colophon !== credits || atelier !== workshop || privateShelf !== personal) {
        if (dialog.current?.open) dismiss(dialog.current,()=>setPanel(null),'0 -16px');
        else setPanel(null);
        if (route || atlas || compose || ledger || exhibits || chamber || sound || index || colophon || atelier || privateShelf) setShelf('closed');
        setStudio(compose);
        setCast(route);
        setStory(atlas);
        setRecords(ledger);
        setEvidence(exhibits);
        setGallery(chamber);
        setAudio(sound);
        setArchive(index);
        setCredits(colophon);
        setWorkshop(atelier);
        setPersonal(privateShelf);
      }
    }
    function shortcuts(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,[contenteditable]')) return;
      if (event.ctrlKey || event.metaKey || event.altKey || dialog.current?.open || document.querySelector('dialog[open]')) return;
      if (event.key === '/') {
        event.preventDefault();
        setPanel('search');
      } else if (event.key === 'Escape' && (location.hash === '#cast' || location.hash.startsWith('#records') || location.hash.startsWith('#evidence') || location.hash.startsWith('#gallery') || location.hash.startsWith('#audio') || location.hash.startsWith('#archive') || location.hash.startsWith('#credits') || location.hash.startsWith('#workshop') || location.hash.startsWith('#library'))) {
        const back = document.querySelector<HTMLButtonElement>('.credits-turn button');
        if (back) back.click();
        else location.hash = 'theatre';
      }
    }
    readRoute();
    window.addEventListener('hashchange', readRoute);
    window.addEventListener('keydown', shortcuts);
    return () => {
      window.removeEventListener('hashchange', readRoute);
      window.removeEventListener('keydown', shortcuts);
    };
  }, [cast, story, studio, records, evidence, gallery, audio, archive, credits, workshop, personal]);

  useEffect(() => {
    document.documentElement.lang = locale;
    const label = translate(locale);
    document.title = label(studio ? 'dialogue' : story ? 'story' : cast ? 'book' : records ? 'recordsTitle' : evidence ? 'evidence' : gallery ? 'galleryTitle' : audio ? 'audio' : archive ? 'archive' : credits ? 'creditsTitle' : workshop ? 'workshop' : personal ? 'myLibrary' : 'home') + ' · ' + label('brand');
  }, [locale, cast, story, studio, records, evidence, gallery, audio, archive, credits, workshop, personal]);

  useLayoutEffect(() => {
    const box = dialog.current!;
    cancelDismiss(box);
    previewImage(undefined);
    setFilter('any');
    if (panel) {
      if (!box.open) box.showModal();
      box.scrollTop = 0;
      if (panel === 'search') {search.current?.focus();search.current?.select();}
      else box.querySelector<HTMLButtonElement>('.plate-close')?.focus({preventScroll:true});
    } else {
      box.close();
    }
  }, [panel]);

  function go(toCast: boolean) {
    setStudio(false);
    if(!toCast && dialog.current?.open) changePanel(null);
    else setPanel(null);
    setShelf('closed');
    location.hash = toCast ? 'cast' : 'theatre';
    setStory(false);
    setRecords(false);
    setEvidence(false);
    setGallery(false);
    setAudio(false);
    setArchive(false);
    setCredits(false);
    setWorkshop(false);
    setPersonal(false);
    setCast(toCast);
  }

  useLayoutEffect(()=>{
    if(panel!=='profile' || !dialog.current) return;
    const box=dialog.current;
    box.scrollTop=0;
    const row=box.querySelector<HTMLElement>('.cast-register');
    const current=row?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!row || !current) return;
    const center=()=>{
      if(row.scrollWidth<=row.clientWidth) return;
      const image=current.getBoundingClientRect();
      row.scrollLeft+=image.left-row.getBoundingClientRect().left+(image.width-row.clientWidth)/2;
    };
    center();
    const observer=new ResizeObserver(center);
    observer.observe(row);
    return ()=>observer.disconnect();
  },[actor,panel]);
  const term = query.trim().toLowerCase();
  const matches = panel !== 'search' ? [] : [
    ...people.map((entry, index) => ({
      kind:'cast', tint:entry.color, name: entry.name[locale], image: entry.image, art:entry.image, meta:entry.no,
      keys: [...Object.values(entry.name), entry.id, entry.no],
      choose: () => {
        fan.current?.choose(index);
        setActor(index);
        go(true);
        setPanel('profile');
      },
    })),
    ...theatre.library.all.map(entry => ({
      kind:'collection', tint:'#3a2632', name: entry.names[locale], image: entry.thumb, art:entry.image, meta:t(entry.category),
      keys: [...Object.values(entry.names), entry.id],
      choose: () => {
        theatre.choose(theatre.list.includes(entry) ? theatre.group : entry.category, entry.id);
        go(false);
      },
    })),
  ].filter(entry => entry.keys.join(' ').toLowerCase().includes(term));

  const results = filter==='any' ? matches : matches.filter(entry=>entry.kind===filter);
  const highlighted = results.find(entry=>entry.art===preview) ?? results[0];

  function directoryEntry(image:string) {
    const show=()=>previewImage(image);
    return {onMouseEnter:show,onFocus:show,onClick:()=>{changePanel(null);setShelf('closed');}};
  }

  const page = studio ? 'dialogue' : story ? 'story' : records ? 'records' : evidence ? 'evidence' : gallery ? 'gallery' : audio ? 'audio' : archive ? 'archive' : credits ? 'credits' : workshop ? 'workshop' : personal ? 'personal' : cast ? 'cast' : 'theatre';
  useLayoutEffect(()=>{ window.scrollTo({top:0,behavior:'instant'}); },[page]);

  return (<>
    <main inert={shot} data-theme={theme} data-mode={mode} data-motion={animate ? 'on' : 'off'}
      data-page={page} data-profile={panel === 'profile'} data-shelf={shelf}>
      <header>
        <div className="brand">
          <button className="brand-icon" aria-label={t('emblem')} onClick={e=>{
            knock(e.currentTarget);
            if (cast || story || studio || records || evidence || gallery || audio || archive || credits || workshop || personal || shelf!=='closed') go(false);
          }}>
            <img alt="" src={logo} width="48" height="48" />
          </button>
          <button className="brand-name" aria-label={t('brand') + ' · ' + t('home')} onClick={()=>go(false)}>
            <span lang="en">Manosaba <i>Library</i></span>
          </button>
        </div>
        <div id="story-context" style={{ display: 'contents' }} />
        {!studio && !story && !records && !evidence && !gallery && !audio && !archive && !credits && !workshop && !personal && !cast && <nav className="house-links" aria-label={t('menu')}>
          <a href="#story">{t('story')}</a>
          <a href="#cast">{t('cast')}</a>
          <a href="#records">{t('records')}</a>
          <a href="#gallery">{t('gallery')}</a>
          <a href="#workshop">{t('workshop')}</a>
          <a href="#library">{t('myLibrary')}</a>
          <a href="#credits">{t('credits')}</a>
        </nav>}
        {(records||evidence||gallery||audio||archive||credits||workshop||personal) && <nav className="wing-nav" aria-label={t('libraryWings')}>
          {(['story','cast','records','gallery','dialogue','credits'] as const).map(id=>
            <a key={id} aria-current={page===id?'page':undefined} href={'#'+id}>{t(id)}</a>)}
        </nav>}
        <div className="tools">
          <button onClick={() => changePanel('search')} aria-label={t('search')} title={t('search')}>
            <i className="lens" aria-hidden="true" /><span>{t('search')}</span>
          </button>
          <button onClick={() => changePanel('settings')} aria-label={t('settings')} title={t('settings')}>
            <i className="sliders" aria-hidden="true" /><span>{t('settings')}</span>
          </button>
          <button onClick={() => changePanel('menu')} aria-label={t('menu')} title={t('menu')}>
            <span>{t('menu')}</span><i className="bars" aria-hidden="true" />
          </button>
        </div>
      </header>

      {studio ? <Suspense fallback={loading}>
        <Dialogue scenes={scenes} t={t} locale={locale} />
      </Suspense> : story ? <Suspense fallback={loading}>
        <Story prefs={prefs} update={update} t={t} library={theatre.library} animate={animate && !compact} />
      </Suspense> : records ? <Suspense fallback={loading}>
        <Records locale={locale} t={t} protect={protect && prefs.progress<12}
          onPerson={id => { const i = people.findIndex(entry => entry.id === id); if (i >= 0) { setActor(i); go(true); setPanel('profile'); } }} />
      </Suspense> : evidence ? <Suspense fallback={loading}>
        {ready ? <Evidence t={t} protect={protect} progress={prefs.progress} /> : loading}
      </Suspense> : gallery ? <Suspense fallback={loading}>
        <Gallery t={t} locale={locale} protect={protect} progress={prefs.progress} shot={shot} finishShot={finishShot} animate={animate} />
      </Suspense> : audio ? <Suspense fallback={loading}>
        <Audio t={t} />
      </Suspense> : archive ? <Suspense fallback={loading}>
        <Archive t={t} scenes={theatre.library.all} limited={protect && prefs.progress<12} />
      </Suspense> : credits ? <Suspense fallback={loading}>
        <Credits t={t} logo={logo} />
      </Suspense> : workshop ? <Suspense fallback={loading}>
        <Workshop t={t} />
      </Suspense> : personal ? <Suspense fallback={loading}>
        <Personal t={t} showScenes={()=>{go(false);setShelf('row');}} locale={locale} prefs={prefs} update={update} theatre={theatre} />
      </Suspense> : compact && cast ? (
        <div className="portrait-index">
          <h1>{t('cast')}</h1>
          <div>
            {people.map((entry, i) => (
              <button key={entry.id} style={{'--tint':entry.color} as CSSProperties}
                onClick={() => { setActor(i); setPanel('profile'); }}>
                <img src={entry.image} alt="" />
                <span>{entry.name[locale]}</span>
                <small>{entry.no}</small>
              </button>
            ))}
          </div>
        </div>
      ) : cast ? <Cast ref={fan} index={actor} select={setActor} t={t} locale={locale}
        allowRed={theatre.library.stills.some(s => s.id === 'Still_700_001')}
        allowWings={theatre.library.stills.some(s => s.id === 'Still_020_001')}
        animate={animate} open={() => changePanel('profile')} /> :
        <Theatre state={theatre} prefs={prefs} update={update} shelf={shelf} setShelf={setShelf} t={t} animate={animate && !compact} />}
      {compact && !studio && !cast && !story && !records && !evidence && !gallery && !audio && !archive && !credits && !workshop && !personal && shelf === 'closed' && <button className="quick-search" onClick={() => changePanel('search')}>
        <i className="lens" aria-hidden="true" />{t('query')}
      </button>}
      <div key={page} className="page-turn" aria-hidden="true" />
      {ready && <Butterflies animate={animate} t={t} />}
      {cast && <footer>
        <button onClick={() => go(false)}>{t('home')}</button>
        <a href="#story">{t('story')}</a>
        <a href="#gallery">{t('gallery')}</a>
        <a href="#workshop">{t('workshop')}</a>
      </footer>}

      <dialog ref={dialog} aria-labelledby="panel-title" className={panel ?? ''}
        onCancel={event => { event.preventDefault(); changePanel(null); }}>
        {panel && <div className="spread">
          <div className="panel-head">
            <h2 id="panel-title">{t(panel)}</h2>
            <div className="panel-tabs">
              {(['menu','search','settings'] as const).map(id=>
                <button key={id} aria-pressed={panel===id} onClick={()=>changePanel(id)}>{t(id)}</button>)}
            </div>
            <button className="plate-close" aria-label={t('close')} onClick={()=>changePanel(null)}>
              <Cross/>
            </button>
          </div>
          <Plate panel={panel} index={actor} preview={panel==='search' ? preview ?? (term ? highlighted?.art : scenes[1].image) : panel==='menu' ? preview : panel==='settings' ? (theatre.temporary ?? theatre.list[theatre.index])?.image : undefined}/>
          <div className="leaf" key={panel}>
            {panel === 'menu' && <div className="directory">
              <div className="contents-group">
                <h3><i>I</i>{t('guide')}</h3>
                <div>
                  <a href="#story" {...directoryEntry(scenes[2].image)}>{t('story')}</a>
                  <a href="#cast" {...directoryEntry(people[1].image)}>{t('cast')}</a>
                  <a href="#records" {...directoryEntry(scenes[10].image)}>{t('records')}</a>
                  <a href="#evidence" {...directoryEntry(people[3].image)}>{t('evidence')}</a>
                </div>
              </div>
              <div className="contents-group">
                <h3><i>II</i>{t('create')}</h3>
                <div>
                  <a href="#dialogue" {...directoryEntry(people[4].image)}>{t('dialogue')}</a>
                  <a href="#workshop" {...directoryEntry(people[5].image)}>{t('workshop')}</a>
                  <a href="#gallery" {...directoryEntry(scenes[4].image)}>{t('gallery')}</a>
                  <a href="#audio" {...directoryEntry(scenes[7].image)}>{t('audio')}</a>
                  <a href="#archive" {...directoryEntry(scenes[1].image)}>{t('archive')}</a>
                </div>
              </div>
              <div className="contents-group">
                <h3><i>III</i>{t('explore')}</h3>
                <div>
                  <a href="#theatre" {...directoryEntry(scenes[0].image)}>{t('home')}</a>
                  <button {...directoryEntry(scenes[1].image)} onClick={()=>{go(false);setShelf('row');}}>{t('collection')}</button>
                  <a href="#library" {...directoryEntry(people[10].image)}>{t('myLibrary')}</a>
                  <a href="#credits" {...directoryEntry(scenes[8].image)}>{t('credits')}</a>
                </div>
              </div>
            </div>}
            {panel === 'search' && <div className="lookup">
              <div className="query">
                <i className="lens" aria-hidden="true"/>
                <input ref={search} type="search" value={query} onChange={e => {setQuery(e.target.value);previewImage(undefined);}}
                  placeholder={t('query')} aria-label={t('query')} />
                {query && <button className="erase" aria-label={t('clear')} onClick={()=>{
                  setQuery(''); previewImage(undefined); search.current?.focus();
                }}><Cross/></button>}
              </div>
              <div className="kinds">
                {(['any','cast','collection','texts','referencesFilter'] as const).map(kind=>
                  <button key={kind} aria-pressed={filter===kind}
                    onClick={()=>{setFilter(kind);previewImage(undefined);}}>
                    {t(kind)}{kind!=='texts' && kind!=='referencesFilter' && (kind!=='any'||!term) && <sup>{kind==='any' ? matches.length : matches.filter(x=>x.kind===kind).length}</sup>}
                  </button>)}
              </div>
              {protect && prefs.progress<12 && filter!=='cast' && <div className="search-limit">
                <span>{t('searchScope')} · {t('progressOnly')}</span><Progress prefs={prefs} update={update} t={t}/>
              </div>}
              <div className="results" key={filter+term}>
                {term && (filter==='any'||filter==='texts'||filter==='referencesFilter') && <div className="found-text">
                  <Matches key={term+prefs.progress+protect} term={term} t={t} locale={locale}
                    preview={previewImage} hasResults={results.length>0} scope={filter==='texts'?'story':filter==='referencesFilter'?'refs':'all'}
                    limit={protect?prefs.progress:12} close={()=>changePanel(null)}/>
                </div>}
                {results.map((entry,i) => <button key={entry.image} onClick={entry.choose}
                    data-kind={entry.kind} data-current={entry===highlighted}
                    style={{'--tint':entry.tint,'--delay':Math.min(10,i)*24+'ms'} as CSSProperties}
                    onFocus={()=>previewImage(entry.art)} onMouseEnter={()=>previewImage(entry.art)}>
                  <span className="crop"><img src={entry.image} loading="lazy" alt=""/>
                    <small>{entry.meta}</small>
                  </span><span>{entry.name}</span>
                </button>)}
                {(filter==='texts'||filter==='referencesFilter') && !term && <div className="lookup-entry">
                  {filter==='texts'?<a href="#story" onClick={()=>changePanel(null)}>{t('story')}　⟶</a>:
                    <><a href="#records" onClick={()=>changePanel(null)}>{t('records')}　⟶</a>
                    <a href="#evidence" onClick={()=>changePanel(null)}>{t('evidence')}　⟶</a></>}
                </div>}
                {!results.length && filter!=='texts' && filter!=='referencesFilter' && !(filter==='any' && term) && <div className="no-results"><Star/><p>{t('none')}</p>
                  <button onClick={()=>{setQuery('');setFilter('any');search.current?.focus();}}>{t('clear')}</button></div>}
              </div>
            </div>}
            {panel === 'settings' && <Settings prefs={prefs} reduced={reduced} t={t} update={update}/>}
            {panel === 'profile' && <Dossier key={person.id} person={person} locale={locale} t={t}
              onPick={id => { const i = people.findIndex(p => p.id === id); if (i >= 0) { setActor(i); fan.current?.choose(i); } }} />}
          </div>
        </div>}
      </dialog>
    </main>
    {shot && <div className="blackout" aria-hidden="true" />}
    </>
  );
}
