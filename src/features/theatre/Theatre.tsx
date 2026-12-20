import { dismiss } from '../../components/dismiss';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { TheatreState } from './useTheatre';
import type { Translate } from '../../i18n/interface';
import type { Preferences } from '../../components/preferences';
import { Collection, type Shelf } from './Collection';
import { Projection } from './Projection';

const number = (value:number) => String(value).padStart(2,'0');

interface Props {
  state:TheatreState;
  prefs:Preferences;
  update:(change:Partial<Preferences>)=>void;
  shelf:Shelf;
  setShelf:(shelf:Shelf)=>void;
  t:Translate;
  animate:boolean;
}

export default function Theatre({state,prefs,update,shelf,setShelf,t,animate}:Props) {
  const {list,index,temporary} = state;
  const {locale} = prefs;
  const [failed, setFailed] = useState('');
  const [attempt,retry] = useState(0);
  const [backwards,direction] = useState(false);
  const touch = useRef<{x:number;y:number}|null>(null);
  const wheel = useRef({time:-Infinity,delta:0,step:-Infinity});
  const opener = useRef<HTMLButtonElement>(null);
  const current = temporary ?? list[index];
  const count = list.length;
  const single = !temporary && count === 1;
  const open = shelf !== 'closed';
  const size = temporary ? 1 : Math.min(9, count);
  const offsets = Array.from({length:size}, (_,i) => i - Math.floor((size-1)/2));

  function move(delta:number) {
    direction(delta<0);
    state.move(delta);
  }
  function close() {
    dismiss(document.querySelector('.collection'),()=>{
      setShelf('closed');
      requestAnimationFrame(() => opener.current?.focus({preventScroll:true}));
    },'0 36px');
  }

  const onKey = useEffectEvent((e:KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open],main[inert]')) return;
    if (open) {
      if (e.key === 'Escape') shelf === 'grid' ? setShelf('row') : close();
      return;
    }
    if (e.key === 'ArrowLeft') move(-1);
    if (e.key === 'ArrowRight') move(1);
  });
  useEffect(() => {
    const key = (e:KeyboardEvent) => onKey(e);
    window.addEventListener('keydown',key);
    return () => window.removeEventListener('keydown',key);
  },[]);

  return <section className="theatre" aria-label={t('home')} data-category={current.category}
    onPointerMove={e=>{
      if (open || !animate || e.pointerType !== 'mouse') return;
      const x=e.clientX/window.innerWidth-.5;
      const y=e.clientY/window.innerHeight-.5;
      const style=e.currentTarget.style;
      style.setProperty('--mx', Math.round(x*48)+'px');
      style.setProperty('--my', Math.round(y*28)+'px');
      style.setProperty('--ray', Math.round((y-x)*9)+'deg');
    }}
    onWheel={e => {
      if (open || e.ctrlKey || e.metaKey || single) return;
      const w = wheel.current;
      const d = (Math.abs(e.deltaX)>Math.abs(e.deltaY) ? e.deltaX : e.deltaY)*(e.deltaMode ? 34 : 1);
      if (e.timeStamp-w.time>140 || Math.sign(d)!==Math.sign(w.delta)) w.delta=0;
      w.time=e.timeStamp;
      w.delta+=d;
      if (Math.abs(w.delta)>=52 && e.timeStamp-w.step>=95) {
        move(Math.sign(w.delta));
        w.step=e.timeStamp;
        w.delta=0;
      }
    }}
    onTouchStart={e=>{
      const point=e.touches[0];
      touch.current=!open && e.touches.length===1 ? {x:point.clientX,y:point.clientY} : null;
    }}
    onTouchCancel={()=>{touch.current=null;}}
    onTouchEnd={e=>{
      const start=touch.current;
      touch.current=null;
      if (!start || open) return;
      const dx=start.x-e.changedTouches[0].clientX;
      if (Math.abs(dx)>42 && Math.abs(dx)>Math.abs(start.y-e.changedTouches[0].clientY)) move(Math.sign(dx));
    }}>
    <Projection scene={current} animate={animate} backwards={backwards} attempt={attempt}
      failed={setFailed} limit={prefs.protect ? prefs.progress : 12}/>
    {open && <button className="shelf-scrim" aria-label={t('close')} onClick={close}/>}
    <div className="playbill" inert={open}>
      <div className="scene-credit" aria-live="polite" aria-atomic="true">
        <div className="credit-copy" key={current.id}>
          <h1 lang="en" data-long={current.title.length>8} aria-label={current.title}>
            {Array.from(current.title,(letter,i)=><span aria-hidden="true" key={i}
              style={{animationDelay:(Math.min(i,9)*18)+'ms'}}>{letter===' '?'\u00a0':letter}</span>)}
          </h1>
          <div className="scene-kicker">
            {temporary ? t('once') : <span className="position">{number(index+1)}<i/>{number(count)}</span>}
            {failed === current.id ? <button onClick={()=>retry(n=>n+1)}>{t('retry')} ↻</button> :
              <a href={current.image} target="_blank" rel="noreferrer" title={t('view')}>
                {locale === 'en' && current.featured ? t('view') : current.names[locale]}
                <span aria-hidden="true">↗</span>
              </a>}
          </div>
        </div>
        {temporary && <button className="resume" onClick={()=>move(0)}>↶　{t('resume')}</button>}
      </div>
      <div className="film-controls">
        <div className="previews" role="group" aria-label={temporary ? t('resume') : t(state.group)}>
          {offsets.map(offset=>{
            const scene=list[(index+offset+count)%count];
            const selected=!offset && !temporary;
            return <button key={scene.id} data-offset={offset} aria-current={selected || undefined}
              onClick={()=>selected ? setShelf('row') : move(offset)}
              aria-label={temporary ? t('resume') : selected ? t('collection') : scene.names[locale]}>
              <img src={scene.thumb} alt="" draggable={false}/>
            </button>;
          })}
        </div>
        <div className="film-bar">
          <button ref={opener} className="choose-scene" aria-expanded={open}
            onClick={()=>setShelf('row')}><i aria-hidden="true"/>{t('collection')}</button>
          <span/>
          <button disabled={single} aria-label={t('prev')} onClick={()=>move(-1)}>⟵</button>
          <button disabled={single} aria-label={t('next')} onClick={()=>move(1)}>⟶</button>
        </div>
      </div>
    </div>
    {shelf !== 'closed' && <Collection state={state} t={t} prefs={prefs} update={update}
      grid={shelf==='grid'} toggle={()=>setShelf(shelf==='row'?'grid':'row')} finish={close}/>}
  </section>;
}
