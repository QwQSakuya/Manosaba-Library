import { useEffect, useMemo, useRef, useState } from 'react';
import {people} from '../cast/people';
import type { Translate } from '../../i18n/interface';
import {
  type CharaSummary, type CharacterManifest, type Picks,
  SLOT_LABELS, FACE_CATEGORIES, PART_GROUPS, groupParts, formatPartName, slotName,
  initialPicks, initialVisibility, activeParts, headSets, headOf, matchesHead,
} from './workshop-logic';
import './workshop.css';

// The workshop's source assets live on R2; the bucket's CORS policy allows this site.
const localPreview = typeof location!=='undefined' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const BASED = localPreview ? '/web/chara/' : 'https://r2.manosaba-library.com/web/chara/';
const SCALE = 100;
const PAD = 250;

function nameFromHash() {
  if (typeof window === 'undefined') return '';
  const match = /^#workshop(?:\/(.+))?$/.exec(window.location.hash);
  if (!match?.[1]) return '';
  try { return decodeURIComponent(match[1].split('/')[0]); } catch { return ''; }
}
function assetUrl(character: string, file: string) {
  return BASED + encodeURIComponent(character) + '/' + file.split('/').map(encodeURIComponent).join('/') + '?v=20261220a';
}
function cleanFrameName(name: string) { return name.replace(/\?+\s*/g, '').trim() || name; }
function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

export default function Workshop({ t }: { t: Translate }) {
  const initial = nameFromHash() || 'ema';
  const [characters, setCharacters] = useState<CharaSummary[]>([]);
  const [indexError, setIndexError] = useState(false);
  const [charName, setCharName] = useState(initial);
  const [manifest, setManifest] = useState<CharacterManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [manifestError, setManifestError] = useState(false);
  const [picks, setPicks] = useState<Picks | null>(null);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [maskHidden, setMaskHidden] = useState(true);
  const [frameFile, setFrameFile] = useState('');
  const [composing, setComposing] = useState(false);
  const [ready, setReady] = useState(false);
  const [drawError, setDrawError] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [indexRetry, setIndexRetry] = useState(0);
  const [manifestRetry, setManifestRetry] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(0);
  const remembered = useRef(new Map<string,Picks>());
  const [layers,showLayers]=useState(false);
  const [inspect,zoom]=useState(false);
  const [backdrop,back]=useState(0);
  const [partGroup,setPartGroup]=useState('eyes');
  const [filter,filterNames]=useState('');

  // Store only choices. The staging canvas and fetched layers stay out of history.
  function snapshot(){
    return {picks,visible,maskHidden,frameFile,heads:new Map(remembered.current)};
  }
  type Snapshot=ReturnType<typeof snapshot>;
  const [past,remember]=useState<Snapshot[]>([]);
  const [future,forward]=useState<Snapshot[]>([]);
  function checkpoint(){
    const current=snapshot();
    remember(items=>[...items.slice(-29),current]);
    forward([]);
  }
  function restore(redo=false){
    const stack=redo?future:past;
    const next=stack.at(-1);
    if(!next || loading || manifest?.character!==charName)return;
    const current=snapshot();
    (redo?forward:remember)(stack.slice(0,-1));
    (redo?remember:forward)(items=>[...items,current]);
    remembered.current=new Map(next.heads);
    setPicks(next.picks);setVisible(next.visible);setMaskHidden(next.maskHidden);setFrameFile(next.frameFile);
  }
  useEffect(()=>{
    function keys(event:KeyboardEvent){
      if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z'||event.altKey||
        document.querySelector('dialog[open]')||(event.target instanceof HTMLElement&&event.target.closest('input,textarea,[contenteditable]')))return;
      event.preventDefault();restore(event.shiftKey);
    }
    window.addEventListener('keydown',keys);
    return ()=>window.removeEventListener('keydown',keys);
  });

  useEffect(() => {
    let cancelled = false;
    setIndexError(false);
    fetch(BASED + 'index.json?v=20261220a')
      .then(response => { if (!response.ok) throw new Error(String(response.status)); return response.json() as Promise<CharaSummary[]>; })
      .then(list => {
        if (cancelled) return;
        setCharacters(list);
        setCharName(current => list.some(character => character.name === current) ? current : (list.find(character => character.name === 'ema')?.name ?? list[0]?.name ?? ''));
      })
      .catch(() => { if (!cancelled) setIndexError(true); });
    return () => { cancelled = true; };
  }, [indexRetry]);

  useEffect(() => {
    const sync = () => { const next = nameFromHash(); if (next) setCharName(next); };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    if (!charName) return;
    if (window.location.hash.startsWith('#workshop')) {
      window.history.replaceState(null, '', '#workshop/' + encodeURIComponent(charName));
    }
    let cancelled = false;
    remembered.current.clear();remember([]);forward([]);
    setLoading(true); setManifestError(false); setManifest(null); setPicks(null); setVisible({});
    setMaskHidden(true); setFrameFile(''); setReady(false); setDrawError(false); setExportError(false);
    fetch(BASED + encodeURIComponent(charName) + '/manifest.json?v=20261220a')
      .then(response => { if (!response.ok) throw new Error(String(response.status)); return response.json() as Promise<CharacterManifest>; })
      .then(data => {
        if (cancelled) return;
        setManifest(data);
        if (data.mode === 'frames') {
          setFrameFile(data.frames?.[0]?.file ?? '');
        } else {
          const defaults = initialPicks(data);
          setPicks(defaults);
          setVisible(initialVisibility(data, defaults));
        }
        setLoading(false);
      })
      .catch(() => { if (!cancelled) { setLoading(false); setManifestError(true); } });
    return () => { cancelled = true; };
  }, [charName, manifestRetry]);

  const heads=useMemo(()=>manifest?headSets(manifest):[],[manifest]);
  const head=headOf(picks?.slots.HeadBase??'')??heads[0];
  const groups = useMemo(() => manifest ? groupParts(manifest,head) : {}, [manifest,head]);

  useEffect(() => {
    const data = manifest;
    const canvas = canvasRef.current;
    const token = ++drawing.current;
    if (!data || !canvas) return;
    let cancelled = false;
    setComposing(true); setDrawError(false);
    async function compose(canvas: HTMLCanvasElement) {
      if (!data) return;
      try {
        if (data.mode === 'frames') {
          const frame = (data.frames ?? []).find(entry => entry.file === frameFile);
          if (!frame) { if (!cancelled) { setComposing(false); setDrawError(true); } return; }
          const image = await loadImage(assetUrl(data.character, frame.file));
          if (cancelled || token !== drawing.current) return;
          canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
          ctx.drawImage(image, 0, 0);
          setReady(true); setComposing(false);
          return;
        }
        if (!picks) return;
        const active = activeParts(data, picks, visible, maskHidden);
        const loaded = await Promise.all(active.map(async part => {
          try { return { part, image: await loadImage(assetUrl(data.character, part.file)) }; }
          catch { return null; }
        }));
        if (cancelled || token !== drawing.current) return;
        const usable = loaded.filter((item): item is { part: typeof active[number]; image: HTMLImageElement } => item !== null);
        if (!usable.length || usable.length!==active.length) { setComposing(false); setDrawError(true); throw new Error('no parts'); }
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const { part, image } of usable) {
          const w = image.naturalWidth, h = image.naturalHeight;
          const pivotX = part.pivot?.[0] ?? 0.5, pivotY = part.pivot?.[1] ?? 0.5;
          const left = part.pos.x * SCALE - pivotX * w;
          const top = -part.pos.y * SCALE - pivotY * h;
          minX = Math.min(minX, left); maxX = Math.max(maxX, left + w);
          minY = Math.min(minY, top); maxY = Math.max(maxY, top + h);
        }
        const cw = Math.max(800, Math.ceil(maxX - minX) + PAD * 2);
        const ch = Math.max(1600, Math.ceil(maxY - minY) + PAD * 2);
        const ox = PAD - minX, oy = PAD - minY;
        canvas.width = cw; canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, cw, ch);
        ctx.globalAlpha = 1;
        for (const { part, image } of usable) {
          const w = image.naturalWidth, h = image.naturalHeight;
          const pivotX = part.pivot?.[0] ?? 0.5, pivotY = part.pivot?.[1] ?? 0.5;
          ctx.globalAlpha = part.color?.[3] ?? 1;
          ctx.drawImage(image, part.pos.x * SCALE + ox - pivotX * w, -part.pos.y * SCALE + oy - pivotY * h, w, h);
        }
        ctx.globalAlpha = 1;
        setReady(true); setComposing(false);
      } catch {
        if (!cancelled) { setComposing(false); setDrawError(true); }
      }
    }
    compose(canvas);
    return () => { cancelled = true; };
  }, [manifest, picks, visible, maskHidden, frameFile]);

  function chooseCharacter(name: string) {
    if (name === charName) return;
    showLayers(false); zoom(false); setPartGroup('eyes');
    setCharName(name);
    window.history.replaceState(null, '', '#workshop/' + encodeURIComponent(name));
  }
  function setFace(category: 'eyes' | 'mouth' | 'cheeks', value: string) {
    if((picks?.[category]??'')===value)return;
    checkpoint();
    setPicks(current => current ? { ...current, [category]: value || null } : current);
  }
  function switchHead(next:string) {
    if(!manifest || !picks || !head || head===next || !heads.includes(next)) return;
    checkpoint();
    remembered.current.set(head,picks);
    const target=remembered.current.get(next)??initialPicks(manifest,next);
    setPicks(target);
    // Non-face choices (arms, effects and masks) stay as the artist left them.
    setVisible(old=>{
      const result={...old};
      for(const part of manifest.parts??[]) {
        const slot=Object.keys(target.slots).find(key=>slotName(part.name,key));
        if(slot) result[part.file]=part.name===target.slots[slot];
      }
      return result;
    });
  }
  function setSlot(slot: string, value: string) {
    if((picks?.slots[slot]??'')===value)return;
    checkpoint();
    setVisible(old=>{
      const next={...old};
      for(const part of manifest?.parts??[]) if(slotName(part.name,slot))next[part.file]=part.name===value;
      return next;
    });
    setPicks(current => current ? { ...current, slots: { ...current.slots, [slot]: value || null } } : current);
  }
  function togglePart(file: string, checked: boolean) {
    checkpoint();
    setVisible(current => ({ ...current, [file]: checked }));
  }
  function resetDefaults() {
    if (!manifest || manifest.mode === 'frames') return;
    checkpoint();
    remembered.current.clear();
    const defaults = initialPicks(manifest);
    setPicks(defaults); setVisible(initialVisibility(manifest, defaults)); setMaskHidden(true);
  }
  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas || !ready || composing || drawError || manifest?.character !== charName) return;
    setExportError(false);
    canvas.toBlob(blob => {
      if (!blob) { setExportError(true); return; }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = (manifest?.character ?? 'chara') + '-portrait.png';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  const currentLabel = manifest ? manifest.character : charName;
  const currentSummary = characters.find(character => character.name === charName);
  const options=FACE_CATEGORIES.filter(([name])=>groups[name]?.length);
  const feature=options.find(([name])=>name===partGroup)?.[0]??options[0]?.[0];
  const slots=SLOT_LABELS.filter(([slot])=>picks && Object.hasOwn(picks.slots,slot));
  const framed=manifest?.mode==='frames';
  const portrait=people.find(p=>p.id.toLowerCase()===charName);
  const roster=characters.filter(c=>[c.name,c.label,c.labelEn].join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
  const selectedFace=feature?picks?.[feature]:null;
  const selectedPart=framed?manifest.frames?.find(f=>f.file===frameFile)?.name:selectedFace?.replace(/^(Eyes|Mouth|Cheeks)\d*_/, '');
  const zoomAllowed=!!ready && !drawError;
  const label= currentSummary?.label ?? currentLabel;
  const artLabel= currentSummary?.labelEn ?? currentLabel;


  return (
    <div className="workshop-page">
      {indexError ? <div className="workshop-error" role="status">
        <p>{t('workshopIndexError')}</p>
        <button type="button" onClick={() => setIndexRetry(value => value + 1)}>{t('retry')}</button>
      </div> : <div className="workshop-bench">
        <aside className="atelier-cast">
          <h1>Atelier <span>{t('workshop')}</span></h1>
          <label className="cast-filter"><i className="lens" aria-hidden="true"/>
            <input value={filter} type="search" onChange={e=>filterNames(e.target.value)} placeholder={t('workshopCharacters')} aria-label={t('workshopCharacters')}/>
            <small>{roster.length}</small>
          </label>
          <div className="atelier-roster">
            {roster.map(character=>{
              const person=people.find(p=>p.id.toLowerCase()===character.name.toLowerCase());
              return <button key={character.name} aria-pressed={charName===character.name}
                onClick={()=>chooseCharacter(character.name)}>
                {person?<img alt="" loading="lazy" src={person.image}/>:<i>{(character.labelEn??character.name)[0]}</i>}
                <span>{character.label??character.name}</span>
              </button>;
            })}
            {characters.length===0?<p>{t('workshopLoading')}</p>:!roster.length&&<button onClick={()=>filterNames('')}>{t('none')}　×</button>}
          </div>
        </aside>
        <div className="portrait-desk" data-surface={backdrop} data-zoom={inspect}>
          <div className="portrait-light" aria-hidden="true"><i/><b/></div>
          <div className="studio-tools">
            <div role="group" aria-label={t('background')}>
              {(['studioLight','light','dark'] as const).map((k,i)=>
                <button key={k} onClick={()=>back(i)} aria-pressed={backdrop===i} aria-label={t(k)} title={t(k)}><i/></button>)}
            </div>
            <span className="studio-history">
              <button disabled={!past.length} onClick={()=>restore()}>{t('undo')}</button>
              <button disabled={!future.length} onClick={()=>restore(true)}>{t('redo')}</button>
            </span>
            <button className="portrait-zoom" disabled={!zoomAllowed} onClick={()=>zoom(!inspect)} aria-pressed={inspect} aria-label={t('zoom')}>
              <i className="lens"/>{inspect?'−':'+'}
            </button>
          </div>
          <div className="workshop-stage" data-busy={loading||composing||!ready||drawError}>
            <canvas ref={canvasRef} aria-label={t('workshopCanvas')} onClick={()=>zoomAllowed&&zoom(!inspect)}/>
            {(loading || composing) && <div className="workshop-wait"><span aria-hidden="true">◇</span><b>{t('workshopLoading')}</b></div>}
            {manifestError && <div className="workshop-stage-error">
              <p>{t('workshopLoadError')}</p>
              <button type="button" onClick={() => setManifestRetry(value => value + 1)}>{t('retry')}</button>
            </div>}
            {drawError && !manifestError && <div className="workshop-stage-error"><p>{t('workshopDrawError')}</p>
              <button type="button" onClick={() => setManifestRetry(value => value + 1)}>{t('retry')}</button>
            </div>}
          </div>
          <div className="studio-caption" key={charName}>
            <div><small>{portrait?'Nº '+portrait.no:t('workshopFrame')}</small><strong>{label}</strong></div>
            <em>{artLabel}</em>
          </div>
        </div>
        <div className="atelier-settings">
          <div className="studio-head">
            <button aria-pressed={!layers} onClick={()=>showLayers(false)}>{framed?t('workshopFrame'):t('expression')}</button>
            {!framed && <button aria-pressed={layers} onClick={()=>showLayers(true)}>{t('workshopControls')}</button>}
            {!framed && <button className="workshop-reset" onClick={resetDefaults} title={t('workshopReset')} aria-label={t('workshopReset')}>↺</button>}
          </div>
          {heads.length>1 && <div className="head-family">
            <div role="group" aria-label={t('headSet')}>
              <b>{t('headSet')}</b>
              {heads.map(id=><button key={id} type="button" onClick={()=>switchHead(id)} aria-pressed={head===id}>
                {id}{!manifest?.parts?.some(part=>part.category==='eyes' && matchesHead(part.name,id)) && <small>{t('baseOnly')}</small>}
              </button>)}
            </div>
            <p aria-live="polite">{t(options.length?'headMatch':'headFixed')}</p>
          </div>}
          {manifest && <div className="studio-inspector" key={charName+layers+head}>
            {framed&&<div className="face-options frame-options">
              {manifest.frames?.map((frame,i)=><button key={frame.file} aria-pressed={frameFile===frame.file}
                title={cleanFrameName(frame.name)} aria-label={cleanFrameName(frame.name)} onClick={()=>{if(frame.file!==frameFile){checkpoint();setFrameFile(frame.file);}}}>
                <img loading="lazy" alt="" src={assetUrl(manifest.character,frame.file)}/><small>{String(i+1).padStart(2,'0')}</small>
              </button>)}
            </div>}
            {!framed&&!layers&&picks&&feature&&<>
              <div className="studio-tabs">{options.map(([id])=>
                <button key={id} aria-pressed={id===feature} onClick={()=>setPartGroup(id)}>{t(id)} <sup>{groups[id].length}</sup></button>)}
              </div>
              <p className="part-label">{selectedPart ? formatPartName(selectedPart) : t('noPart')}</p>
              <div className="face-options" key={feature+head}>
                {groups[feature].map((part,i)=><button key={part.file} title={formatPartName(part.name)}
                  aria-label={formatPartName(part.name)} aria-pressed={part.name===selectedFace}
                  onClick={()=>setFace(feature,part.name)}>
                  <img alt="" loading="lazy" src={assetUrl(manifest.character,part.file)}/>
                  <small>{String(i+1).padStart(2,'0')}</small>
                </button>)}
                <button aria-pressed={!selectedFace} onClick={()=>setFace(feature,'')}>{t('noPart')}</button>
              </div>
            </>}
            {!framed&&!layers&&!feature&&<button onClick={()=>showLayers(true)}>{t('workshopControls')}　→</button>}
            {!framed&&layers&&picks&&<>
              {slots.filter(([slot])=>slot!=='HeadBase').map(([slot,title])=><div className="part-slot" key={slot}><h3>{title}</h3>
                <div>{manifest.parts?.filter(p=>slotName(p.name,slot)&&matchesHead(p.name,head)).map(p=>
                  <button key={p.name} title={p.name} aria-pressed={picks.slots[slot]===p.name}
                    onClick={()=>setSlot(slot,p.name)}>{headOf(p.name)??p.name}</button>)}
                  {slot!=='HeadBase'&&<button aria-pressed={!picks.slots[slot]} onClick={()=>setSlot(slot,'')}>{t('noPart')}</button>}</div>
              </div>)}
              {[...PART_GROUPS,...(!maskHidden?[['mask',t('maskLayer')]]:[])].map(([category,title])=>{
                const list=(groups[category]??[]).filter(p=>!slots.some(([slot])=>slotName(p.name,slot)));
                if(!list.length)return null;
                return <details key={category} className="layer-accordion" open={category==='limb'}>
                  <summary>{title}<small>{list.filter(p=>visible[p.file]).length} / {list.length}</small></summary>
                  {list.map(p=><label key={p.file}><input type="checkbox" checked={visible[p.file]!==false} onChange={e=>togglePart(p.file,e.target.checked)}/>
                    <span>{formatPartName(p.name)}</span></label>)}
                </details>;
              })}
              <label className="hide-mask"><input type="checkbox" checked={maskHidden} onChange={e=>{checkpoint();setMaskHidden(e.target.checked);}}/>{t('workshopMask')}</label>
            </>}
          </div>}
          <div className="studio-export">
            {exportError&&<p role="alert">{t('workshopExportError')}</p>}
            <button className="workshop-download" disabled={!ready||composing||drawError||loading} onClick={downloadPng}>
              {t('workshopDownload')}<small>{ready&&canvasRef.current?canvasRef.current.width+' × '+canvasRef.current.height:''}</small>
              <svg width="22" height="24" viewBox="0 0 22 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M11 2v15m-6-6 6 6 6-6M3 21h16"/></svg>
            </button>
          </div>
        </div>
      </div>}
    </div>
  );
}
