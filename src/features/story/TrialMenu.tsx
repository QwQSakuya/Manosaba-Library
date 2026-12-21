import {useState, type CSSProperties, type ReactNode} from 'react';
import type {Translate} from '../../i18n/interface';
import type {Line} from './transcript';
import type {Reply} from './trial';
import {replyName,artFor,recordFor} from './TrialOptions';
import {evidenceRecords} from '../evidence/evidence-data';
import advButtons from '../../../assets/cg/misc/sactx-1-4096x2048-Crunch-UI_Adv-32696b3b.webp?url';
import trialSheet from '../../../assets/cg/misc/sactx-0-4096x4096-Crunch-UI_Trial-7b774936.webp?url';
import bookSheet from '../../../assets/cg/misc/sactx-0-4096x2048-Crunch-UI_WitchBook_1-077790e9.webp?url';

// Sprite rectangles use the original 4096-wide sheet. SVG scales the packed WebP.
function Sprite({rect,book=false,css=''}:{rect:string;book?:boolean;css?:string}){
  return <svg viewBox={rect} className={'court-sprite '+css} preserveAspectRatio="none" aria-hidden="true">
    <image href={book?bookSheet:trialSheet} width="4096" height={book?2048:4096}/>
  </svg>;
}
const seals:Record<string,string[]>={
  Objection:['3698 2867 195 166','2002 353 199 166'],
  Approval:['3540 557 194 166','1570 350 196 166'],
  Question:['3050 242 194 166','3252 312 195 166'],
  Perjury:['2205 353 197 166','3050 412 198 166'],
};
export function Testimony({line,raw,position,challenge,available,render}:{
  line:Line;raw:string;position:[number,number,number];challenge:(id:string)=>void;
  available:Set<string>;render:(value:string)=>ReactNode;
}){
  const [x,y,roll]=position;
  const parts:ReactNode[]=[];
  let cursor=0;
  function link(id:string,start:number,end:number,word:string){
    if(start<cursor)return;
    parts.push(<span key={'line'+start}>{render(raw.slice(cursor,start))}</span>);
    parts.push(available.has(id)?<button key={id+start} data-objection={id} onClick={()=>challenge(id)}>{render(word)}</button>:render(word));
    cursor=end;
  }
  if(raw.includes('<link=')){
    for(const m of raw.matchAll(/<link="([^"]+)">([\s\S]*?)<\/link>/g))link(m[1],m.index!,m.index!+m[0].length,m[2]);
  }else{
    for(const hook of line.objectionLinks??[]){
      const start=raw.indexOf(hook.text,cursor);
      if(start>=0)link(hook.id,start,start+hook.text.length,hook.text);
    }
  }
  return <div className="debate-line" style={{'--x':x+'%','--y':100-y+'%','--roll':-roll+'deg'} as CSSProperties}>
    {parts}{render(raw.slice(cursor))}
  </div>;
}

type Props={items:Reply[];t:Translate;ja?:Record<string,string>;hero:boolean;buttons:Record<string,string>;
  choose:(r:Reply)=>void;back:()=>void;act:number;chapter:number};
export function ChoiceArt(){
  return <>{[754,855].map(y=><svg key={y} viewBox={'1204 '+y+' 605 101'} preserveAspectRatio="none" aria-hidden="true">
    <image href={advButtons} width="1920" height="960"/>
  </svg>)}</>;
}

export function TrialMenu(props:Props){
  const {items,t,ja,hero,buttons,choose,back}=props;
  if(items[0].kind!=='argument')return <Dossier {...props}/>;
  // Follow-up @choice commands without TrialEma/TrialHiro use the story printer.
  if(items.every(r=>!buttons[r.id]))return <section className="court-options replay-choice-layer" aria-label={t('branch')}>
    <div className="replay-choices">
      {items.map(r=><button key={r.id} className="replay-choice" data-reply={r.id} onClick={()=>choose(r)}>
        <ChoiceArt/><span>{replyName(r,t,ja)}</span>
      </button>)}
      <button className="follow-back" onClick={back}>{t('cancel')}</button>
    </div>
  </section>;
  return <section className="court-options" aria-label={t('branch')}>
    <Sprite rect="0 2656 2560 1440" css="court-backdrop"/>
    <Sprite rect={hero?'2564 2656 790 1440':'0 1212 753 1440'} css="court-portrait"/>
    <div className="verdicts">
      {items.map(r=>{
        const icon=seals[buttons[r.id]]?.[ja?1:0];
        return <button key={r.id} data-reply={r.id} onClick={()=>choose(r)}>
          <Sprite rect="758 1965 1099 318" css="bubble"/>
          <Sprite rect="0 890 1099 318" css="selected-bubble"/>
          {icon&&<Sprite rect={icon} css="court-seal"/>}
          <span>{replyName(r,t,ja)}</span>
        </button>;
      })}
      <button className="verdict-back" onClick={back}><Sprite rect="758 1732 767 229"/><span>{t('cancel')}</span></button>
    </div>
  </section>;
}

function Dossier({items,t,choose,back,act,chapter}:Props){
  const [index,select]=useState<number|null>(null);
  const kind=items[0].kind;
  const people=kind==='witness';
  const title=t(people?'callWitness':'presentProof');
  const fallback=items.find(r=>r.alternate||r.name==='无');
  const list=items.filter(r=>r!==fallback).map(r=>({r,name:replyName(r,t)}));
  if(!people){
    for(const o of list)o.name=recordFor(o.name,act,chapter)?.nameZh??o.name;
  }
  if(fallback&&!people){
    for(const e of evidenceRecords){
      if(e.act===act&&e.chapter===chapter&&!list.some(o=>o.name===e.nameZh)&&e.nameZh!=='未知证物'){
        list.push({r:fallback,name:e.nameZh});
      }
    }
  }
  // Do not preselect or put the correct result first.
  const rank=(name:string)=>evidenceRecords.indexOf(recordFor(name,act,chapter));
  list.sort(people?(a,b)=>a.name.localeCompare(b.name,'zh'):(a,b)=>rank(a.name)-rank(b.name));
  if(fallback)list.push({r:fallback,name:replyName(fallback,t)});
  const current=index===null?null:list[index];
  const art=current&&artFor(current.name,kind,act,chapter);
  const description=current&&!people&&recordFor(current.name,act,chapter)?.description;
  return <section className="court-options" aria-label={title}>
    <div className="trial-book">
      <Sprite book rect="0 608 2560 1440"/>
      <div className="trial-catalog">
        <h3>{title}</h3>
        <div>{list.map(({r,name},i)=>{
          const src=artFor(name,kind,act,chapter);
          return <button key={i} aria-pressed={current===list[i]} data-item={r.id} onClick={()=>select(i)}>
            {src&&<img alt="" src={src}/>}<span>{name}</span>
          </button>;
        })}</div>
      </div>
      <div className="trial-exhibit">
        {art&&<div><Sprite book rect={people?'2564 1011 986 1037':'2564 150 814 857'}/><img src={art} alt=""/></div>}
        {current?<><strong>{current.name}</strong>
          {description&&<p>{description}</p>}
          <button data-reply={current.r.id} onClick={()=>choose(current.r)}>{title}</button>
        </>:<strong>{t(people?'pickWitness':'pickProof')}</strong>}
        <button onClick={back}>{t('cancel')}</button>
      </div>
    </div>
  </section>;
}
