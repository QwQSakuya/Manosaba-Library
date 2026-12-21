import { dismiss } from '../../components/dismiss';
import { Cross } from '../../components/Chooser';
import { speakerColor, supportingColor } from './typography';
import { useEffect, useRef, useState, useLayoutEffect, type RefObject } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people } from '../cast/people';
import type { Scene } from '../theatre/scenes';
import { images, render, type Artwork } from './render';
import { receiveQuote } from './transfer';
import './dialogue.css';

type Props={ scenes:Scene[]; locale:Locale; t:Translate };
const coco=people.find(p=>p.id==='Coco')!;

function RailSteps({track,t,label}:{track:RefObject<HTMLDivElement|null>;t:Translate;label:string}) {
  function slide(direction:number) {
    const el=track.current!;
    el.scrollBy({left:direction*el.clientWidth*.8});
  }
  return <div className="rail-steps">
    <button aria-label={label+' · '+t('prev')} onClick={()=>slide(-1)}>‹</button>
    <button aria-label={label+' · '+t('next')} onClick={()=>slide(1)}>›</button>
  </div>;
}

export default function Dialogue({scenes,locale,t}: Props) {
  const [quote]=useState(receiveQuote);
  const [art,set]=useState<Artwork>(()=>({
    name:quote?.name ?? coco.name[locale],color:quote?.color ?? speakerColor(coco.id),
    body:quote?.body ?? t('exampleText'),size:48,span:1414,
    panel:false,width:2560,mark:false,background:scenes[0].image,
  }));
  const [load]=useState(images);
  const canvas=useRef<HTMLCanvasElement>(null);
  const proof=useRef<HTMLDialogElement>(null);
  const enlarged=useRef<HTMLCanvasElement>(null);
  function showProof(){
    const draw=enlarged.current,source=canvas.current;
    if(!draw||!source)return;
    draw.width=source.width;draw.height=source.height;
    draw.getContext('2d')?.drawImage(source,0,0);
    proof.current?.showModal();
  }
  function hideProof(){
    dismiss(proof.current,()=>{
      proof.current?.close();
      if(enlarged.current)enlarged.current.width=0;
    });
  }
  const [page,setPage]=useState(0);
  const [total,setTotal]=useState(1);
  const [state,status]=useState<'loading'|'ready'|'error'>('loading');
  const [note,notify]=useState<'copiedPng'|'copyIssue'|'imageIssue'|'exportIssue'>();
  const [upload,store]=useState('');
  const [attempt,retry]=useState(0);

  const [busy,saving]=useState(false);
  const picker=useRef<HTMLInputElement>(null);
  const portraits=useRef<HTMLDivElement>(null);
  const backgrounds=useRef<HTMLDivElement>(null);
  const request=useRef(0);
  const selected=people.find(p=>Object.values(p.name).includes(art.name));
  const height=Math.round(art.width*(art.panel?852:1440)/2560);

  useLayoutEffect(()=>{
    const rail=portraits.current!;
    const target=rail.querySelector<HTMLElement>('[aria-pressed=true]');
    if(target) rail.scrollLeft=target.offsetLeft-(rail.clientWidth-target.offsetWidth)/2;
  },[]);

  function patch(next:Partial<Artwork>) {
    if (next.name!==undefined && next.color===undefined) {
      const name=next.name.trim();
      const person=people.find(p=>Object.values(p.name).includes(name));
      const color=person?speakerColor(person.id):supportingColor(name);
      if (color) next.color=color;
    }
    if (next.body!==undefined || next.size || next.span) setPage(0);
    if (next.background!==undefined) request.current++;
    set(old=>({...old,...next}));
    notify(undefined);
  }

  useLayoutEffect(()=>{
    let cancelled=false;
    status('loading');
    const frame=requestAnimationFrame(()=>{
      render(canvas.current!,art,page,load,()=>cancelled).then(result=>{
        if (!result || cancelled) return;
        setPage(result.index);
        setTotal(result.total);
        status('ready');
      }).catch(()=>{ if (!cancelled) status('error'); });
    });
    return ()=>{cancelled=true;cancelAnimationFrame(frame);};
  },[art,page,load,attempt]);

  useEffect(()=>()=>{ if(upload) URL.revokeObjectURL(upload); },[upload]);
  useEffect(()=>()=>{request.current++;},[]);

  async function importImage(file:File) {
    const seq=++request.current;
    const url=URL.createObjectURL(file);
    const image=new Image();
    image.src=url;
    try {
      await image.decode();
      if (seq!==request.current) {URL.revokeObjectURL(url); return;}
      store(url);
      patch({background:url,panel:false});
    } catch {
      URL.revokeObjectURL(url);
      if(seq===request.current) notify('imageIssue');
    }
  }

  async function output(copy:boolean) {
    if (busy || state!=='ready') return;
    saving(true);
    notify(undefined);
    try {
      const data=new Promise<Blob>((resolve,reject)=>canvas.current!.toBlob(
        blob=>blob?resolve(blob):reject(new Error('PNG')),'image/png'));
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({'image/png':data})]);
        notify('copiedPng');
      } else {
        const a=document.createElement('a');
        const url=URL.createObjectURL(await data);
        a.href=url;
        a.download='Manosaba-'+(selected?.id ?? 'Dialogue')+'-'+(page+1)+'.png';
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
      }
    } catch { notify(copy?'copyIssue':'exportIssue'); }
    finally { saving(false); }
  }

  return <div className="script-room">
    <div className="proof">
      <div className="proof-title">
        <h1 lang="en">Dialogue</h1>
        <span>{t('dialogue')}</span>
        {quote && <a href={quote.from}>← {t('story')}</a>}
      </div>
      <div className="darkroom" data-alpha={!art.background} aria-busy={state==='loading'}>
        <canvas ref={canvas} aria-label={t('dialogue')} aria-hidden={state==='error'} />
        {state==='error' && <button onClick={()=>retry(n=>n+1)}>{t('renderIssue')} · {t('retry')} ↻</button>}
      </div>
      <div className="proof-line">
        <span>{art.width} × {height} px</span>
        <button className="proof-open" disabled={state!=='ready'} onClick={showProof}>{t('proofView')} ↗</button>
        <dialog ref={proof} className="proof-view" aria-label={t('proofView')} onClick={hideProof}
          onCancel={event=>{event.preventDefault();hideProof();}}>
          <button aria-label={t('close')}><Cross/></button>
          <canvas ref={enlarged} aria-label={t('dialogue')}/>
        </dialog>
        <div className="turns">
          <button disabled={page===0} onClick={()=>setPage(page-1)} aria-label={t('prev')}>⟵</button>
          <output>{page+1}　/　{total}</output>
          <button disabled={page+1>=total} onClick={()=>setPage(page+1)} aria-label={t('next')}>⟶</button>
        </div>
      </div>
      <div className="proof-line">
        <b>{t('background')}</b>
        <RailSteps track={backgrounds} label={t('background')} t={t}/>
        <button onClick={()=>picker.current?.click()}>＋ {t('useLocal')}</button>
        <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp"
          onChange={e=>{ const file=e.target.files?.[0]; if(file) void importImage(file); e.target.value=''; }}/>
      </div>
      <div className="film-options" ref={backgrounds}>
        <button aria-pressed={!art.background} onClick={()=>patch({background:''})}>{t('clearBack')}</button>
        {upload && <button aria-pressed={art.background===upload} onClick={()=>patch({background:upload})}>
          <img src={upload} alt={t('useLocal')}/></button>}
        {scenes.map(scene=><button key={scene.id} aria-pressed={art.background===scene.image}
          onClick={()=>patch({background:scene.image})} title={scene.names[locale]}>
          <img src={scene.thumb} alt={scene.names[locale]}/></button>)}
      </div>
    </div>

    <div className="manuscript">
      <div className="proof-line">
        <b>{t('actorName')}</b>
        <RailSteps track={portraits} label={t('actorName')} t={t}/>
        <button aria-pressed={!art.name} onClick={()=>patch({name:''})}>{t('narration')}</button>
      </div>
      <div className="voice-options" ref={portraits}>
        {people.map(p=><button key={p.id} title={p.name[locale]} aria-pressed={selected===p}
          onClick={()=>patch({name:p.name[locale]})}>
          <img src={p.image} alt={p.name[locale]} /></button>)}
      </div>
      <div className="speaker-edit">
        <input value={art.name} aria-label={t('actorName')} placeholder={t('narration')} maxLength={64}
          onChange={e=>patch({name:e.target.value})}/>
        <label title={t('firstColor')} style={{background:art.color}}>
          <input type="color" aria-label={t('firstColor')} value={art.color} onChange={e=>patch({color:e.target.value})}/>
        </label>
      </div>
      <label className="write"><b>{t('scriptText')}</b>
        <textarea rows={4} maxLength={6000} value={art.body} onChange={e=>patch({body:e.target.value})}/>
      </label>
      <div className="type-tools">
        {(['size','span'] as const).map(key=><label key={key}>
          {key==='size'?t('textSize'):t('measure')} <output>{art[key]}</output>
          <input type="range" min={key==='size'?36:900} max={key==='size'?80:2100}
            style={{backgroundSize:((key==='size'?(art.size-36)/44:(art.span-900)/1200)*100)+'% 1px,100% 1px'}}
            value={art[key]} onChange={e=>patch({[key]:+e.target.value})}/>
        </label>)}
      </div>
      <div className="proof-line formats">
        <button aria-pressed={!art.panel} onClick={()=>patch({panel:false})}>16 : 9</button>
        <button aria-pressed={art.panel} onClick={()=>patch({panel:true})}>{t('cropPanel')}</button>
        <button aria-pressed={art.mark} onClick={()=>patch({mark:!art.mark})}>{art.mark?'◆':'◇'} {t('indicator')}</button>
      </div>
      <div className="proof-line sizes">
        {[1280,1920,2560,3840].map(width=><button key={width} aria-pressed={art.width===width}
          onClick={()=>patch({width})}>{width}</button>)}
      </div>
      <div className="proof-line export-tools">
        <button disabled={state!=='ready'||busy} onClick={()=>output(false)}>{t('savePng')}　↓</button>
        <button disabled={state!=='ready'||busy} onClick={()=>output(true)}>{t('copyPng')}</button>
      </div>
      <div role="status">{note && t(note)}</div>
    </div>
  </div>;
}
