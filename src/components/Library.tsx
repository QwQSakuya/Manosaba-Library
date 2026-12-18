import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import Theatre from '../features/theatre/Theatre';
import type { Scene } from '../features/theatre/scenes';
import { type Shelf } from '../features/theatre/Collection';
import { useTheatre } from '../features/theatre/useTheatre';
import Cast, { type FanHandle } from '../features/cast/Cast';
import { people } from '../features/cast/people';
import { translate, type Translate } from '../i18n/interface';
import { usePreferences } from './preferences';
import { Butterflies, useSecrets } from '../features/secrets/Secrets';

import { useReveal, Settings, Plate, type Panel } from './Plates';

const Story = lazy(() => import('../features/story/Story'));
const external = {
  records: 'records.html',
  evidence: 'evidence.html', gallery: 'gallery.html', audio: 'audio.html',
  archive: 'archive.html', workshop: 'gallery.html#workshop', credits: 'credits.html',
};

function LiveLink({ id, t }: { id: keyof typeof external; t: Translate }) {
  return <a href={'https://manosaba-library.com/' + external[id]} target="_blank" rel="noreferrer">
    {t(id)} <span aria-hidden="true">↗</span>
  </a>;
}

export default function Library({ scenes, logo }: { scenes: Scene[]; logo: string }) {
  const { prefs, update, reduced, animate, ready } = usePreferences();
  const { locale, theme, mode, protect } = prefs;
  const t = translate(locale);
  const [cast, setCast] = useState(false);
  const [story, setStory] = useState(false);
  const [shelf, setShelf] = useState<Shelf>('closed');
  const theatre = useTheatre(scenes, protect ? prefs.progress : 12, ready);
  const [actor, setActor] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [preview, previewImage] = useState<string>();
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const fan = useRef<FanHandle>(null);
  const search = useRef<HTMLInputElement>(null);
  const person = people[actor];
  const [month, day] = person.birthday.split('/').map(Number);
  const compact = mode === 'fast';
  const { knock, shot } = useSecrets(animate);

  useReveal(dialog, panel, animate && !compact);
  function changePanel(next: Panel | null) {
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
      if (route !== cast || atlas !== story) {
        setPanel(null);
        if (route || atlas) setShelf('closed');
        setCast(route);
        setStory(atlas);
      }
    }
    function shortcuts(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || dialog.current?.open) return;
      if (event.key === '/') {
        event.preventDefault();
        setPanel('search');
      } else if (event.key === 'Escape' && location.hash === '#cast') {
        location.hash = 'theatre';
      }
    }
    readRoute();
    window.addEventListener('hashchange', readRoute);
    window.addEventListener('keydown', shortcuts);
    return () => {
      window.removeEventListener('hashchange', readRoute);
      window.removeEventListener('keydown', shortcuts);
    };
  }, [cast, story]);

  useEffect(() => {
    document.documentElement.lang = locale;
    const label = translate(locale);
    document.title = label(story ? 'story' : cast ? 'book' : 'home') + ' · ' + label('brand');
  }, [locale, cast, story]);

  useLayoutEffect(() => {
    const box = dialog.current!;
    previewImage(undefined);
    if (panel) {
      if (!box.open) box.showModal();
      box.scrollTop = 0;
      if (panel === 'search') search.current?.focus();
      else box.querySelector<HTMLButtonElement>('.plate-close')?.focus({preventScroll:true});
    } else {
      box.close();
      setQuery('');
    }
  }, [panel]);

  function go(toCast: boolean) {
    setPanel(null);
    setShelf('closed');
    location.hash = toCast ? 'cast' : 'theatre';
    setStory(false);
    setCast(toCast);
  }

  const term = query.trim().toLowerCase();
  const results = panel !== 'search' ? [] : [
    ...people.map((entry, index) => ({
      name: entry.name[locale], image: entry.image, art:entry.image, meta:entry.no,
      keys: [...Object.values(entry.name), entry.id, entry.no],
      choose: () => {
        if (fan.current) fan.current.choose(index);
        else setActor(index);
        go(true);
        if (compact) setPanel('profile');
      },
    })),
    ...theatre.library.all.map(entry => ({
      name: entry.names[locale], image: entry.thumb, art:entry.thumb, meta:t(entry.category),
      keys: [...Object.values(entry.names), entry.id],
      choose: () => {
        theatre.choose(theatre.list.includes(entry) ? theatre.group : entry.category, entry.id);
        go(false);
      },
    })),
  ].filter(entry => entry.keys.join(' ').toLowerCase().includes(term));

  return (<>
    <main inert={shot} data-theme={theme} data-mode={mode} data-motion={animate ? 'on' : 'off'}
      data-page={story ? 'story' : cast ? 'cast' : 'theatre'} data-profile={panel === 'profile'} data-shelf={shelf}>
      <header>
        <div className="brand">
          <button className="brand-icon" aria-label={t('emblem')} onClick={e=>{
            knock(e.currentTarget);
            if (cast || story || shelf!=='closed') go(false);
          }}>
            <img alt="" src={logo} width="48" height="48" />
          </button>
          <button className="brand-name" aria-label={t('brand') + ' · ' + t('home')} onClick={()=>go(false)}>
            <span lang="en">Manosaba <i>Library</i></span>
          </button>
        </div>
        {!story && !cast && <nav className="house-links" aria-label={t('menu')}>
          <a href="#story">{t('story')}</a>
          <a href="#cast">{t('cast')}</a>
          <LiveLink id="gallery" t={t} />
          <LiveLink id="workshop" t={t} />
        </nav>}
        <div className="tools">
          <button onClick={() => setPanel('search')} aria-label={t('search')} title={t('search')}>
            <i className="lens" aria-hidden="true" /><span>{t('search')}</span>
          </button>
          <button onClick={() => setPanel('settings')} aria-label={t('settings')} title={t('settings')}>
            <i className="sliders" aria-hidden="true" /><span>{t('settings')}</span>
          </button>
          <button onClick={() => setPanel('menu')} aria-label={t('menu')} title={t('menu')}>
            <span>{t('menu')}</span><i className="bars" aria-hidden="true" />
          </button>
        </div>
      </header>

      {story ? <Suspense fallback={<div style={{height:'100svh'}} />}>
        <Story prefs={prefs} update={update} t={t} library={theatre.library} animate={animate && !compact} />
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
      {compact && !cast && !story && shelf === 'closed' && <button className="quick-search" onClick={() => setPanel('search')}>
        <i className="lens" aria-hidden="true" />{t('query')}
      </button>}
      {ready && <Butterflies t={t} />}
      {cast && <footer>
        <button onClick={() => go(false)}>{t('home')}　→</button>
        <a href="#story">{t('story')}</a>
        <LiveLink id="gallery" t={t} />
        <LiveLink id="workshop" t={t} />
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
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 2l16 16M2 18 18 2" stroke="currentColor" /></svg>
            </button>
          </div>
          <Plate panel={panel} index={actor} preview={panel==='search' ? preview ?? results[0]?.art : panel==='menu' ? preview : undefined}/>
          <div className="leaf" key={panel}>
            {panel === 'menu' && <div className="directory">
              <div className="entries">
                {(['home','story','cast','collection'] as const).map((id,i)=>{
                  const previewArt = [people[0].image,people[1].image,people[2].image,scenes[1].thumb][i];
                  const show=()=>previewImage(previewArt);
                  const content=<><small>0{i+1}</small><strong>{t(id)}</strong>
                    <svg width="40" height="14" viewBox="0 0 40 14" aria-hidden="true"><path d="M0 7h38m-8-6 8 6-8 6" stroke="currentColor" fill="none"/></svg></>;
                  return id==='collection' ? <button key={id} onMouseEnter={show} onFocus={show}
                      onClick={()=>{go(false);setShelf('row');}}>{content}</button> :
                    <a key={id} href={id==='home'?'#theatre':'#'+id} onMouseEnter={show} onFocus={show}
                      onClick={()=>{setPanel(null);setShelf('closed');}}>{content}</a>;
                })}
              </div>
              <div className="references">
                <h3>{t('external')}</h3>
                {(Object.keys(external) as (keyof typeof external)[]).map(key =>
                  <LiveLink key={key} id={key} t={t} />)}
              </div>
            </div>}
            {panel === 'search' && <div className="lookup">
              <div className="query">
                <i className="lens" aria-hidden="true"/>
                <input ref={search} type="search" value={query} onChange={e => {setQuery(e.target.value);previewImage(undefined);}}
                  placeholder={t('query')} aria-label={t('query')} />
                <small>{results.length}</small>
              </div>
              <div className="results" key={term}>
                {results.map(entry => <button key={entry.image} onClick={entry.choose}
                    onFocus={()=>previewImage(entry.art)} onMouseEnter={()=>previewImage(entry.art)}>
                  <img src={entry.image} loading="lazy" alt="" />{entry.name}<small>{entry.meta}</small>
                </button>)}
                {!results.length && <p>{t('none')}</p>}
              </div>
            </div>}
            {panel === 'settings' && <Settings prefs={prefs} reduced={reduced} t={t} update={update}/>}
            {panel === 'profile' && <div className="dossier">
              <h3>{person.name[locale]}</h3>
              <p>{locale === 'ja' ? person.name.en : person.name.ja}</p>
              <dl>
                <dt>{t('prisoner')}</dt><dd>{person.no}</dd>
                <dt>{t('age')}</dt><dd>{Number(person.age) || '—'}</dd>
                <dt>{t('birthday')}</dt><dd>{new Intl.DateTimeFormat(locale, {
                  month: 'long', day: 'numeric',
                }).format(new Date(2000, month - 1, day))}</dd>
              </dl>
              <details className="sources" key={person.id}>
                <summary>{t('sources')}</summary>
                <p>{t('bookSource')} · p. {person.bookStart}–{person.bookStart + 1}</p>
                {person.id === 'Meruru' && <p>{t('meruruAge')}</p>}
                <p>{t('sourceWarning')}</p>
                <a href={'https://wiki.biligame.com/manosaba/' + encodeURIComponent(person.name['zh-Hans'])}
                  target="_blank" rel="noreferrer">BWIKI · {person.name['zh-Hans']} ↗</a>
                <a href="https://zh.wikipedia.org/wiki/魔法少女的魔女審判#登場人物"
                  target="_blank" rel="noreferrer">{t('wikipedia')} · 登場人物 ↗</a>
              </details>
            </div>}
          </div>
        </div>}
      </dialog>
    </main>
    {shot && <div className="blackout" aria-hidden="true" />}
    </>
  );
}
