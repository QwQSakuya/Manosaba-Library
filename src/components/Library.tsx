import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Theatre from '../features/theatre/Theatre';
import type { Scene } from '../features/theatre/scenes';
import { Progress, type Shelf } from '../features/theatre/Collection';
import { useTheatre } from '../features/theatre/useTheatre';
import Cast, { Portrait, type FanHandle } from '../features/cast/Cast';
import { people } from '../features/cast/people';
import { translate, languages, type Locale, type Translate } from '../i18n/interface';
import { usePreferences } from './preferences';
import { Butterflies, useSecrets } from '../features/secrets/Secrets';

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

type Panel = 'menu' | 'search' | 'settings' | 'profile';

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
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const fan = useRef<FanHandle>(null);
  const search = useRef<HTMLInputElement>(null);
  const person = people[actor];
  const [month, day] = person.birthday.split('/').map(Number);
  const compact = mode === 'fast';
  const { knock, shot } = useSecrets(animate);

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
    if (panel) {
      if (!box.open) box.showModal();
      box.scrollTop = 0;
      if (panel === 'search') search.current?.focus();
      else box.querySelector('button')?.focus();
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
      name: entry.name[locale], image: entry.image,
      keys: [...Object.values(entry.name), entry.id, entry.no],
      choose: () => {
        if (fan.current) fan.current.choose(index);
        else setActor(index);
        go(true);
        if (compact) setPanel('profile');
      },
    })),
    ...theatre.library.all.map(entry => ({
      name: entry.names[locale], image: entry.thumb,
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
        <button className="brand" onClick={event => {
          knock(event.currentTarget);
          if (cast || story || shelf !== 'closed') go(false);
        }} aria-label={t('brand') + ' · ' + t('home')}>
          <img alt="" src={logo} width="48" height="48" />
          {!cast && !story ? <span lang="en">Manosaba <i>Library</i></span> :
            <span>{t('brand')}{locale !== 'en' && <small>MANOSABA LIBRARY</small>}</span>}
        </button>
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
              <button key={entry.id} onClick={() => { setActor(i); setPanel('profile'); }}>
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
      {ready && <Butterflies animate={animate} t={t} />}
      {cast && <footer>
        <button onClick={() => go(false)}>{t('home')}　→</button>
        <a href="#story">{t('story')}</a>
        <LiveLink id="gallery" t={t} />
        <LiveLink id="workshop" t={t} />
      </footer>}

      <dialog ref={dialog} aria-labelledby="panel-title" className={panel ?? ''}
        onCancel={event => { event.preventDefault(); changePanel(null); }}
        onClick={event => {
          if (event.target === event.currentTarget && event.detail > 0 &&
              event.clientX < event.currentTarget.getBoundingClientRect().left) changePanel(null);
        }}>
        <div className="panel-head">
          <h2 id="panel-title">{panel && t(panel)}</h2>
          <button aria-label={t('close')} onClick={() => changePanel(null)}>×</button>
        </div>
        {panel === 'menu' && <div className="directory">
          <button onClick={() => go(false)}>{t('home')} <span>→</span></button>
          <button onClick={() => { go(false); setShelf('row'); }}>{t('collection')} <span>→</span></button>
          <button onClick={() => go(true)}>{t('cast')} <span>→</span></button>
          <a href="#story" onClick={() => setPanel(null)}>{t('story')} <span>→</span></a>
          <button onClick={() => setPanel('search')}>{t('search')} <span>/</span></button>
          <button onClick={() => setPanel('settings')}>{t('settings')} <span>→</span></button>
          <h3>{t('external')}</h3>
          {(Object.keys(external) as (keyof typeof external)[]).map(key =>
            <LiveLink key={key} id={key} t={t} />)}
        </div>}
        {panel === 'search' && <>
          <input ref={search} type="search" value={query} onChange={e => setQuery(e.target.value)}
            placeholder={t('query')} aria-label={t('query')} />
          <div className="results">
            {results.map(entry => <button key={entry.image} onClick={entry.choose}>
              <img src={entry.image} loading="lazy" alt="" />{entry.name}
            </button>)}
            {!results.length && <p>{t('none')}</p>}
          </div>
        </>}
        {panel === 'settings' && <div className="preferences">
          <label>{t('language')}
            <select value={locale} onChange={e => update({ locale: e.target.value as Locale })}>
              {Object.entries(languages).map(([id, label]) =>
                <option value={id} key={id}>{label}</option>)}
            </select>
          </label>
          <fieldset><legend>{t('theme')}</legend>
            {(['dark', 'light'] as const).map(value =>
              <button key={value} aria-pressed={value === theme}
                onClick={() => update({ theme: value })}>{t(value)}</button>)}
          </fieldset>
          <fieldset><legend>{t('mode')}</legend>
            {(['full', 'fast'] as const).map(value =>
              <button key={value} aria-pressed={value === mode}
                onClick={() => update({ mode: value, motion: value === 'full' })}>{t(value)}</button>)}
          </fieldset>
          <label>{t('motion')}<input type="checkbox" checked={animate} disabled={reduced}
            onChange={e => update({ motion: e.target.checked })} /></label>
          {reduced && <p>{t('systemMotion')}</p>}
          <label>{t('protect')}<input type="checkbox" checked={protect}
            onChange={e => update({ protect: e.target.checked })} /></label>
          {protect && <Progress t={t} prefs={prefs} update={update} />}
          <p>{t('protectHint')}</p>
        </div>}
        {panel === 'profile' && <div className="dossier">
          <Portrait index={actor} />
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
      </dialog>
    </main>
    {shot && <div className="blackout" aria-hidden="true" />}
    </>
  );
}
