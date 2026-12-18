import { useLayoutEffect, useRef, useState } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import type { Preferences } from '../../components/preferences';
import { groups, type Group } from './reel';
import type { TheatreState } from './useTheatre';

type ProgressProps = {
  t: Translate;
  prefs: Preferences;
  update: (change: Partial<Preferences>) => void;
};

export function Progress({ t, prefs, update }: ProgressProps) {
  const en = prefs.locale === 'en';
  return <label className="progress-select">{t('progress')}
    <select value={prefs.protect ? prefs.progress : -1}
      onChange={e => {
        const progress = Number(e.target.value);
        update(progress < 0 ? { protect: false } : { protect: true, progress });
      }}>
      <option value={0}>{t('fresh')}</option>
      {[1, 2].map(act => <optgroup key={act} label={en ? 'Act ' + act : act + t('run')}>
        {Array.from({ length: act === 1 ? 5 : 6 }, (_, i) =>
          <option key={i} value={i + 1 + (act - 1) * 5}>
            {en ? 'Act ' + act + ' · Ch. ' + (i + 1) : act + t('run') + ' · ' + (i + 1) + t('chapter')}
          </option>)}
      </optgroup>)}
      <option value={12}>{t('cleared')}</option>
      {!prefs.protect && <option value={-1}>{t('unrestricted')}</option>}
    </select>
  </label>;
}

export type Shelf = 'closed' | 'row' | 'grid';
type Props = ProgressProps & {
  state: TheatreState;
  finish: () => void;
  grid:boolean;
  toggle:()=>void;
};

export function Collection({ state, finish, grid, toggle, ...props }: Props) {
  const { t, prefs } = props;
  const [chosen, setGroup] = useState<Group | null>(null);
  const group = chosen ?? state.group;
  const bar = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{ close.current?.focus({preventScroll:true}); },[]);
  useLayoutEffect(()=>{
    const track=sheet.current!;
    const tile=track.querySelector<HTMLElement>('[data-active=true]');
    track.scrollLeft=0;
    track.scrollTop=0;
    if (!tile) return;
    if (grid) track.scrollTop=tile.offsetTop;
    else track.scrollLeft=tile.offsetLeft - 4;
  },[grid,group,state.library.all.length]);
  useLayoutEffect(() => {
    const strip = bar.current!;
    const item = strip.querySelector<HTMLElement>('[aria-pressed=true]')!;
    function reveal() {
      const left = item.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      if (left < 0 || left + item.offsetWidth > strip.clientWidth) {
        strip.scrollLeft += left - (strip.clientWidth - item.offsetWidth) / 2;
      }
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    reveal();
    return () => observer.disconnect();
  }, [group, state.library.all.length]);
  const scenes = state.library[group];
  const active = state.temporary ?? state.list[state.index];
  const locale: Locale = prefs.locale;
  function slide(delta:number) {
    const track=sheet.current!;
    track.scrollBy({left:delta*track.clientWidth*.86,behavior:props.prefs.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth':'instant'});
  }
  return <div className="collection" role="region" aria-label={t('collection')} data-grid={grid}>
    <div className="shelf-heading">
      <h2>{t('collection')}</h2>
      <Progress {...props}/>
      <button className="grid-switch" onClick={toggle}>{grid?t('collapse'):t('seeAll')} {grid?'↓':'↗'}</button>
      <button className="shelf-close" ref={close} aria-label={t('close')} onClick={finish}>×</button>
    </div>
    <div className="collection-toolbar">
      <div ref={bar} className="groups">
        {groups.map(key => <button key={key} aria-pressed={group === key} onClick={() => {
          setGroup(key);
        }}>
          {t(key)} <small>{state.library[key].length}</small>
        </button>)}
      </div>
      {!grid && <div className="strip-steps">
        <button aria-label={t('prev')} onClick={()=>slide(-1)}>⟵</button>
        <button aria-label={t('next')} onClick={()=>slide(1)}>⟶</button>
      </div>}
    </div>
    {(state.failed || state.loading || !scenes.length || (group==='featured' && prefs.protect && !prefs.progress)) &&
      <div className="curator" role="status">
        {state.failed ? <button onClick={state.retry}>{t('retry')} ↻</button> :
          <span>{state.loading ? '…' : scenes.length ? t('progressHint') :
            t(group === 'saved' ? 'emptyList' : 'locked')}</span>}
      </div>}
    <div className="contact-sheet" ref={sheet}
      onWheel={e=>{
        if (!grid && !e.ctrlKey && Math.abs(e.deltaY)>Math.abs(e.deltaX)) {
          e.currentTarget.scrollLeft+=e.deltaY*(e.deltaMode?34:1);
        }
      }}>
      {scenes.map((scene, i) => {
        const saved = state.library.saved.includes(scene);
        const name = scene.names[locale];
        return <article key={scene.id} data-active={scene.id === active.id}>
          <button className="frame" onClick={() => { state.choose(group, scene.id); finish(); }}
            aria-label={name}>
            <img loading="lazy" decoding="async" src={scene.thumb} alt="" />
            <span>{String(i + 1).padStart(2, '0')}</span>
            {group === 'all' && <small>{scene.chapter < 12 ?
              (scene.chapter > 5 ? 'II · ' + (scene.chapter - 5) : 'I · ' + scene.chapter)
              : t(scene.category)}</small>}
          </button>
          <div className="frame-actions">
            <button className="peek" onClick={() => { state.choose(group, scene.id); finish(); }}>{name}</button>
            <button title={t('once')} aria-label={t('once') + ' · ' + name}
              onClick={() => { state.preview(scene.id); finish(); }}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path d="M2 12Q12-2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3.5"/>
              </svg>
            </button>
            {group === 'saved' && <>
              <button disabled={!i} aria-label={t('prev')} onClick={() => state.shift(scene.id, -1)}>←</button>
              <button disabled={i === scenes.length - 1} aria-label={t('next')} onClick={() => state.shift(scene.id, 1)}>→</button>
            </>}
            <button className="pin" aria-pressed={saved} title={t(saved ? 'removeScene' : 'saveScene')}
              aria-label={t(saved ? 'removeScene' : 'saveScene') + ' · ' + name}
              onClick={() => state.toggle(scene.id)}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill={saved?'currentColor':'none'} stroke="currentColor" strokeWidth="1.4">
                <path d="M6 3h12v18l-6-5-6 5Z"/>
              </svg>
            </button>
          </div>
        </article>;
      })}
    </div>
  </div>;
}
