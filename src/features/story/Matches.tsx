import { useEffect, useRef, useState } from 'react';
import type { Hit } from './lookup.worker';
import { people } from '../cast/people';
import type { Locale, Translate } from '../../i18n/interface';

let engine:Worker|undefined;
let serial=0;
type Result={hits:Hit[];total:number;restricted?:boolean;error?:boolean};

export default function Matches({term,limit,locale,t,scope='all',close,preview,hasResults}:{
  preview?:(art:string)=>void;hasResults?:boolean;
  term:string;limit:number;locale:Locale;t:Translate;scope?:'story'|'refs'|'all';close?:()=>void;
}) {
  const [data,setData]=useState<Result>();
  const [offset,more]=useState(0);
  const [attempt,retry]=useState(0);
  const last=useRef(0);
  useEffect(()=>{
    const id=++serial;
    last.current=id;
    function receive(e:MessageEvent<Result&{id:number}>) {
      if(e.data.id!==last.current)return;
      setData(old=>offset&&old&&!e.data.error?{...e.data,hits:old.hits.concat(e.data.hits)}:e.data);
    }
    function fail(){setData({hits:[],total:0,error:true});engine?.terminate();engine=undefined;}
    const timer=setTimeout(()=>{
      try{
        engine??=new Worker(new URL('./lookup.worker.ts',import.meta.url),{type:'module'});
        engine.addEventListener('message',receive);
        engine.addEventListener('error',fail);
        engine.postMessage({id,query:term,limit,offset,scope,url:new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/')+'lookup.json',document.baseURI).href});
      }catch{fail();}
    },offset?0:115);
    return ()=>{clearTimeout(timer);engine?.removeEventListener('message',receive);engine?.removeEventListener('error',fail);};
  },[term,limit,offset,attempt,scope]);
  if (!data) return <p className="hit-status" role="status">{t('searching')}</p>;
  if (data.error) return <button className="hit-status" onClick={()=>{setData(undefined);more(0);retry(n=>n+1);}}>{t('missing')} · {t('retry')}</button>;
  const extra:Record<string,string[]>={Warden:['典狱长','典獄長','典獄長','Warden'],Jailer:['看守','看守','看守','Jailer'],Unknown:['？？？','？？？','？？？','???'],Yuki:['雪','雪','ユキ','Yuki']};
  const q=term.split(/\s+/)[0].toLowerCase();
  if(!data.total && !data.restricted && hasResults)return null;
  return <div className="text-hits">
    <p className="hit-status" role="status">{data.total?t('textMatches')+'   ·   '+data.total:data.restricted?t('hiddenMatches'):t('none')} {data.total>0 && data.restricted && <span>{t('progressOnly')}</span>}</p>
    {data.hits.map(hit=>{
      const who=people.find(p=>p.id===hit.name);
      const pos=hit.snippet.toLowerCase().indexOf(q);
      const start=Math.max(0,pos-32);
      const highlight=()=>{if(who)preview?.(who.image);};
      return <a onMouseEnter={highlight} onFocus={highlight} key={hit.href} href={hit.href+(hit.jp?'/ja':'')} onClick={close}>
        <small>{hit.section==='story'?hit.caption:t(hit.section)}</small>
        <b>{who?.name[locale]??(hit.name==='Choice'?t('branch'):hit.name==='Narrative'?t('narration'):extra[hit.name]?.[['zh-Hans','zh-Hant','ja','en'].indexOf(locale)]??hit.name)}</b>
        {hit.snippet && <span>{start>0?'…':''}{pos<0?hit.snippet.slice(0,125):<>{hit.snippet.slice(start,pos)}<mark>{hit.snippet.slice(pos,pos+q.length)}</mark>{hit.snippet.slice(pos+q.length,pos+q.length+96)}</>}</span>}
      </a>;
    })}
    {data.total>data.hits.length && <button className="more-hits" onClick={()=>more(data.hits.length)}>{t('galleryMore')}　↓</button>}
  </div>;
}
