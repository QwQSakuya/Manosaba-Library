import type {Translate} from '../../i18n/interface';
import type {Reply} from './trial';
import {people} from '../cast/people';
import {evidenceRecords} from '../evidence/evidence-data';
import './trial.css';

// The tagger abbreviates several catalogue entries. Use one identity for
// matching art and for excluding a duplicate from the generic wrong answers.
const aliases:Record<string,string>={
  '蜡油':'蜡烛','铝盖':'铝制瓶盖','冷冻室':'地下冷冻室','安安的尸检结果':'安安的验尸结果',
  '电梯顶板的夹层':'电梯顶部的空间','艾玛尸体的照':'艾玛的尸体照片','艾玛的尸体':'艾玛的尸体照片',
  '钢笔':'希罗的钢笔','橘雪梨':'橘雪莉',
};
const normalized=(s:string)=>(aliases[s]??s).replaceAll('的','').replace('泽度','泽渡').replace('暗部','黑部');
const thumbs=import.meta.glob<string>('../../../assets/cg/evidence/thumbs/*.webp',{
  eager:true,query:'?url&no-inline',import:'default',
});

export function replyName(r:Reply,t:Translate,ja?:Record<string,string>){
  if(r.alternate)return t(r.kind==='evidence'?'otherProof':'otherWitness');
  if(r.kind==='witness')return people.find(p=>p.id===r.name)?.name[ja?'ja':'zh-Hans']??
    (r.name==='Jailer'?'看守':r.name==='Warden'?'典狱长':r.name);
  if(r.kind==='evidence'){
    const code='Clue_'+r.name.split('-').map(v=>v.padStart(3,'0')).join('_');
    return evidenceRecords.find(e=>e.id===code)?.nameZh??r.name;
  }
  return (ja?.[r.id]||r.name).replace(/<[^>]*>/g,'').trim();
}

export function recordFor(name:string,act?:number,chapter?:number){
  const matches=evidenceRecords.filter(e=>normalized(e.nameZh)===normalized(name));
  return matches.find(e=>e.act===act&&e.chapter===chapter)??matches[0];
}
export function artFor(name:string,kind:Reply['kind'],act?:number,chapter?:number){
  if(kind==='witness')return people.find(p=>p.name['zh-Hans'].endsWith(normalized(name))||p.name.ja===name)?.image;
  const item=recordFor(name,act,chapter);
  return item?thumbs['../../../assets/cg/evidence/thumbs/'+item.sprite]:undefined;
}

export function TrialOptions({items,t,choose,ja}:{
  items:Reply[]; t:Translate; choose:(r:Reply)=>void; ja?:Record<string,string>;
}){
  if(!items.length)return null;
  const kind=items[0].kind;
  const title=t(kind==='witness'?'callWitness':kind==='evidence'?'presentProof':items[0].parent?'branch':'objection');
  return <div className="trial-options" data-kind={kind} role="group" aria-label={title}>
    <small>{title}</small>
    <div>{items.map((r,i)=>{
      const name=replyName(r,t,ja);
      const image=r.kind==='argument'?undefined:artFor(name,r.kind);
      return <button key={r.id} data-reply={r.id} onClick={()=>choose(r)}>
        {image?<img alt="" src={image}/>:<i>{String(i+1).padStart(2,'0')}</i>}
        <span>{name}</span>
      </button>;
    })}</div>
  </div>;
}
