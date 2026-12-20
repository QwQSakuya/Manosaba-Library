import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Translate, Locale } from '../../i18n/interface';
import { pad, type Frame, type Volume, type chronology, illustrate } from './atlas';
import type { TheatreState } from '../theatre/useTheatre';
import { heading } from './captions';
import Matches from './Matches';
import './timeline.css';

type Props = {books:Volume[];book:Volume;limit:number;library:TheatreState['library'];t:Translate};
function chapters(books:Volume[]) {
  const groups:Volume[][]=[];
  for (const v of books) {
    const prev=groups.at(-1)?.[0];
    if (!prev || prev.act!==v.act || prev.section.chapter!==v.section.chapter) groups.push([v]);
    else groups.at(-1)!.push(v);
  }
  return groups;
}
const number=(book:Volume)=>book.section.chapter==='common'?'EX':book.section.chapter;
const key=(v:Volume)=>v.act.id+'-'+v.section.id;

export function ChapterIndex({books,book,limit,library,t,choose}:Props&{choose:(v:Volume)=>void}) {
  const groups=chapters(books);
  const [pick,set]=useState(groups.findIndex(g=>g.includes(book)));
  const current=groups[pick];
  const art=library.featured[[0,1,7,4,2,3,8,9,10,11,12,5,6][pick] % library.featured.length];
  return <div className="chapter-book">
    <div className="chapter-art">
      <img key={art.id} src={art.image} alt=""/>
      <span>Act {current[0].act.id.slice(-2)}</span>
      <em>{number(current[0])}</em>
    </div>
    <div className="chapter-pages">
      {['act01','act02'].map(act=><div className="act-leaf" key={act}>
        <h3>Act <i>{act.slice(-2)}</i></h3>
        <div>{groups.map((vs,i)=>vs[0].act.id===act && <button key={i} aria-pressed={pick===i}
          data-active={vs.includes(book)} data-locked={vs[0].progress>limit} onClick={()=>set(i)}>
          {number(vs[0])}{vs[0].progress>limit && <span aria-label={t('unlock')}>◇</span>}
        </button>)}</div>
      </div>)}
      <div className="phase-leaf">
        {current.map(v=><button key={key(v)} onClick={()=>choose(v)} aria-current={v===book}>
          <img alt="" src={library.featured[v.phase==='daily'?0:v.phase==='trial'?2:v.phase==='after'?11:3].thumb}/>
          <span>{t(v.phase)}</span><small>{pad(v.list.length+v.branches.length)} {t('scenesCount')}</small>
          <span aria-hidden="true">⟶</span>
        </button>)}
      </div>
      {current[0].progress>limit && <p>{t('start')}</p>}
    </div>
  </div>;
}

export default function Timeline({books,book,limit,library,t,locale,selected,pick,open,unlock,query,search,sequence,cursor:pos}:Props&{
  sequence:ReturnType<typeof chronology>; cursor:number;
  query:string;search:(value:string)=>void;
  locale:Locale; selected:Frame;pick:(v:Volume,f?:Frame)=>void; open:(v:Volume,f:Frame,play?:boolean)=>void;unlock:React.ReactNode;
}) {
  const [zoom,setZoom]=useState(1);
  const stream=useRef<HTMLDivElement>(null);
  const dragged=useRef({x:0,start:0,moved:false});
  const skipFollow=useRef('');
  const groups=useMemo(()=>chapters(books),[books]);
  const events=useMemo(()=>{
    const images=new Map<Volume,Frame[]>();
    return sequence.map(({v,index,lead,fork})=>{
      if(!images.has(v)) images.set(v,illustrate(v,library.all,library.featured));
      const frame=images.get(v)![index];
      const f={...frame,title:heading(frame.id)??frame.title};
      return {v,f,lead,fork};
    });
  },[sequence,library]);
  const term=query.trim();
  const total=events.length;
  function seek(i:number) {
    const item=events[i];
    if(!item)return;
    skipFollow.current='';
    if(item.v===book&&item.f.id===selected.id)reveal(i);
    else pick(item.v,item.f);
  }
  const lastPosition=useRef(pos);
  const motion=useRef<Animation|null>(null);
  function reveal(i:number,move=false) {
    const lane=stream.current;
    const el=lane?.querySelector<HTMLElement>('[data-seq="'+i+'"]');
    if(!lane||!el)return;
    const vertical=lane.scrollHeight>lane.clientHeight+2;
    const active=document.activeElement;
    if(active && lane.contains(active) && active.matches('.time-pin,.time-event')) {
      const selector=active.matches('.time-pin')?'.time-pin':'.time-event';
      el.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true});
    }
    // Set the real scroll position first. Even a jump across acts costs one short move.
    const past=vertical?lane.scrollTop:lane.scrollLeft;
    motion.current?.cancel();
    if(vertical)lane.scrollTop=el.offsetTop-lane.clientHeight*.31;
    else lane.scrollLeft=el.offsetLeft+el.offsetWidth*.5-lane.clientWidth*.36;
    const delta=(vertical?lane.scrollTop:lane.scrollLeft)-past;
    if(!move || !delta || !lane.animate || active?.matches('input[type=range]') ||
      !lane.closest('.atlas[data-still=false]'))return;
    const far=Math.abs(delta)>(vertical?lane.clientHeight:lane.clientWidth)*.55;
    const distance=far?Math.sign(delta)*54:delta;
    const direction=vertical?'translateY':'translateX';
    motion.current=lane.animate([
      {transform:direction+'('+distance+'px)',opacity:far ? .32 : 1},
      {transform:direction+'(0px)',opacity:1},
    ],{duration:far?320:260,easing:'cubic-bezier(.19,.8,.29,1)'});

  }
  useLayoutEffect(()=>{
    if(term)return;
    const id=book.act.id+selected.id;
    if(skipFollow.current!==id) reveal(pos,lastPosition.current!==pos);
    lastPosition.current=pos;
    skipFollow.current='';
    const resize=()=>reveal(pos);
    window.addEventListener('resize',resize);
    return ()=>{ motion.current?.cancel();window.removeEventListener('resize',resize); };
  },[pos,zoom,term,limit]);
  const onPosition=useRef(()=>{});
  onPosition.current=()=>{
    const lane=stream.current;
    if(!lane || term || dragged.current.moved)return;
    const vertical=lane.scrollHeight>lane.clientHeight+2;
    const current=lane.querySelector<HTMLElement>('[data-seq="'+pos+'"]');
    const cell=lane.querySelector<HTMLElement>('[data-seq]');
    if(!current||!cell)return;
    const offset=vertical?lane.scrollTop:lane.scrollLeft;
    const length=vertical?lane.clientHeight:lane.clientWidth;
    const step=vertical?cell.offsetHeight:cell.offsetWidth;
    const at=(vertical?current.offsetTop:current.offsetLeft)+step*.5;
    if(at>offset+step*.4&&at<offset+length-step*.4)return;
    const i=Math.min(total-1,Math.max(0,Math.floor((offset+length*.36-(vertical?cell.offsetTop:cell.offsetLeft))/step)));
    const next=events[i];
    if(next){skipFollow.current=next.v.act.id+next.f.id;pick(next.v,next.f);}
  };
  useLayoutEffect(()=>{
    const el=stream.current;
    if(!el||term)return;
    let timer:number;
    function travel(e:WheelEvent) {
      if(!el || e.ctrlKey || e.metaKey || el.scrollWidth<=el.clientWidth || Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      e.preventDefault();
      motion.current?.cancel();
      el.scrollLeft+=e.deltaY*(e.deltaMode===1?30:1.35);
    }
    function update(){clearTimeout(timer);timer=window.setTimeout(()=>onPosition.current(),100);}
    el.addEventListener('wheel',travel,{passive:false});
    el.addEventListener('scroll',update);
    return ()=>{clearTimeout(timer);el.removeEventListener('scroll',update);el.removeEventListener('wheel',travel);};
  },[term]);
  const actions=useRef({seek,open});
  useLayoutEffect(()=>{ actions.current={seek,open}; });
  return <div className="cartography" data-zoom={zoom}>
    <div className="map-title">
      <h1>{t('timeline')}<sup>{total} {t('scenesCount')}</sup></h1>
      <div className="axis-scale" role="group" aria-label={t('zoom')}>
        <button aria-label={t('zoom')+' −'} disabled={zoom===0} onClick={()=>setZoom(zoom-1)}>−</button>
        <i aria-hidden="true">{[0,1,2].map(n=><b key={n} data-now={zoom===n}/>)}</i>
        <button aria-label={t('zoom')+' +'} disabled={zoom===2} onClick={()=>setZoom(zoom+1)}>+</button>
      </div>
      <label><i className="lens" aria-hidden="true"/>
        <input type="search" value={query} placeholder={t('findShort')} aria-label={t('findLines')}
          onChange={e=>search(e.target.value)}/></label>
    </div>
    <div className="chronology">
      {['act01','act02'].map(act=><div key={act} className="act-track">
        <em>Act {act.slice(-2)}</em>
        {groups.filter(g=>g[0].act.id===act).map(group=>{
          const v=group[0],locked=v.progress>limit;
          return <button key={key(v)} aria-current={group.includes(book)} data-locked={locked}
            aria-label={'Act '+act.slice(-2)+' · '+number(v)} onClick={()=>{
              search('');
              if(locked)pick(v);
              else seek(events.findIndex(e=>e.v===v));
            }}>
            <span>{number(v)}</span>
            <i>{locked?<svg viewBox="0 0 14 16" width="10" height="12" fill="none" stroke="currentColor"><path d="M3 7V5a4 4 0 0 1 8 0v2M1 7h12v8H1z"/></svg>:
              group.map(part=><b key={key(part)} data-phase={part.phase} data-selected={part===book}
                style={{flexGrow:part.list.length+part.branches.length}}/>)}</i>
          </button>;
        })}
      </div>)}
    </div>
    <div className="scene-roll" data-results={!!term} ref={stream} role="region" aria-label={t('timeline')}
      onPointerDown={e=>{motion.current?.cancel();if(e.pointerType!=='mouse'||e.button!==0||term)return;
        dragged.current={x:e.clientX,start:e.currentTarget.scrollLeft,moved:false};
      }}
      onPointerMove={e=>{if(e.pointerType!=='mouse'||e.buttons!==1||term||e.currentTarget.scrollWidth<=e.currentTarget.clientWidth)return;
        const d=dragged.current,dx=e.clientX-d.x;
        if(Math.abs(dx)<5&&!d.moved)return;
        e.currentTarget.setPointerCapture(e.pointerId);d.moved=true;e.currentTarget.scrollLeft=d.start-dx;
      }}
      onLostPointerCapture={()=>{dragged.current.moved=false;onPosition.current();}}>
      {term?<Matches key={term+':'+limit} term={term} limit={limit} t={t} locale={locale} scope="story"/>:
        <div className="time-axis">
          {events.map((item,i)=>
            <Milestone key={item.v.act.id+item.f.id} item={item} i={i} active={i===pos}
              phase={t(item.f.type==='bd'?'bad':item.v.phase)} lines={t('lines')} actions={actions}/>)}
        </div>}
    </div>
    <div className="axis-nav">
      <div className="axis-position"><span>{String(pos+1).padStart(3,'0')}</span> / {total}
        <input aria-label={t('story')} type="range" min="0" max={total-1} value={pos}
          onChange={e=>{search('');seek(+e.target.value)}}/></div>
      <div className="map-actions">
        <strong key={selected.id}>{selected.title}</strong>
        <div className="scene-links">
          <button className="open-scene" onClick={()=>open(book,selected)}>{t('read')}</button>
          <button className="scene-play" onClick={()=>open(book,selected,true)}>{t('play')}</button>
        </div>
      </div>
      {unlock}
    </div>
  </div>;
}

// Scrubbing or pressing an arrow updates just the old and new markers.
const Milestone=memo(function Milestone({item:{v,f,lead,fork},i,active,phase,lines,actions}:{
  item:{v:Volume;f:Frame;lead:boolean;fork:number}; i:number; active:boolean; phase:string; lines:string;
  actions:React.RefObject<{seek:(i:number)=>void;open:(v:Volume,f:Frame)=>void}>;
}) {
  return <div className="milestone" data-seq={i} data-phase={v.phase}
    data-here={active} data-bad={f.type==='bd'} data-lead={lead} data-fork={fork}>
    <span className="time-tick" aria-hidden="true"/>
    {fork>0&&<svg className="fork-link" viewBox="0 0 100 36" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path d="M0 0C18 0 16 32 48 32H100" stroke="currentColor" vectorEffect="non-scaling-stroke"/>
    </svg>}
    <button className="time-pin" aria-label={f.code+' · '+f.title} aria-pressed={active} tabIndex={active?0:-1} onClick={()=>actions.current.seek(i)}><i/></button>
    <button className="time-event" data-scene={v.act.id+'-'+f.id} aria-current={active} tabIndex={active?0:-1} onClick={()=>actions.current.open(v,f)}>
      <img loading="lazy" draggable={false} src={f.image.thumb} alt=""/>
      <span><small>{v.act.id==='act01'?'Ⅰ':'Ⅱ'} · {number(v)}　{f.code}</small>
        <strong>{f.title}</strong>
        <em>{phase}　·　{f.lines} {lines}</em>
      </span>
    </button>
  </div>;
});
