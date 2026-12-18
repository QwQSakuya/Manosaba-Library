import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people } from '../cast/people';
import { type Frame, type Volume, pad } from './atlas';
import { type Chapter, type Media, responses, stillAt } from './transcript';
import { useBook } from './useBook';
import { firstSpeaker } from './captions';
import stream from '../../../data/r2-config.json';
import './reader.css';

type Props = {
  following?:string;
  book:Volume; frame:Frame; line:string; t:Translate; lang:Locale; animate:boolean;
  locate:(label:string)=>void; close:()=>void; goto:(id:string,read:boolean,line?:string)=>void;
};
type Japanese = Record<string,string>;

export default function Reader(props: Props) {
  const key = props.book.act.id + '/' + props.frame.chapter;
  const chapter = useBook<Chapter>(key);
  const media = useBook<{scripts:Record<string,Media>}>(key + '.media');
  const ja = useBook<{scripts:Record<string,Japanese>}>(key + '.ja');
  const failed = [chapter,media,ja].filter(x => x.error);
  return <>
    <button className="book-back" onClick={props.close}>←　{props.t('story')}</button>
    {failed.length > 0 ? <button className="book-message" onClick={() => failed.forEach(x=>x.retry())}>
      {props.t('missing')} · {props.t('retry')}</button> :
      chapter.data && media.data && ja.data ?
        <Pages {...props} chapter={chapter.data} media={media.data.scripts[props.frame.id]} ja={ja.data.scripts[props.frame.id]} /> :
        <span className="book-message">◇</span>}
  </>;
}

// Render only trusted typographic elements. All dialogue content stays as text.
function text(value:string) {
  return value.replace(/<br\s*\/?>\s*/gi,'').replace(/<\/?(?:color|size|b)(?:=[^>]*)?>/gi,'')
    .split(/(<ruby="[^"]*">[^<]*<\/ruby>)/gi).map((s,i) => {
      const ruby = s.match(/^<ruby="([^"]*)">([^<]*)<\/ruby>$/i);
      return ruby ? <ruby key={i}>{ruby[2]}<rt>{ruby[1]}</rt></ruby> : s;
    });
}

function Pages({ book,frame,chapter,media,ja,t,lang,line,locate,goto,animate,following }: Props &
  { chapter:Chapter; media:Media; ja:Japanese }) {
  const node = chapter.nodes.find(n => n.id === frame.id)!;
  const {dialogue} = node;
  const {hide,answers,positions} = useMemo(() => responses(node,chapter), [node,chapter]);
  const choices = book.act.edges.filter(e => e.kind === 'choice' && e.from === frame.id);
  const cursor = choices[0]?.cursor;
  const active = line === 'choice' && cursor ? cursor-1 : positions.get(line) ?? 0;
  const [all,setAll] = useState(false);
  const [jp,japanese] = useState(lang === 'ja');
  const [err,error] = useState(false);
  const [playing,setPlaying] = useState('');
  const sound = useRef<HTMLAudioElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const expanded = all || hide.has(active);
  const still = stillAt(media, active);
  const parent = book.branches.some(n => n.id === frame.id) ? frame.parentId : null;
  const next = book.list[book.list.findIndex(n=>n.id===frame.id)+1]?.id ?? following;
  const portrait = people.find(p => p.id === firstSpeaker(frame.id));
  useEffect(() => {
    if (still) window.dispatchEvent(new CustomEvent('manosaba:story-cg', {detail:{node:frame.id,id:still}}));
  }, [still,frame.id]);

  function scroll(i:number, smooth=false) {
    const panel = page.current!;
    const row = panel.querySelector<HTMLElement>('[data-row="'+i+'"]');
    if (row) panel.scrollTo({top:row.offsetTop - panel.clientHeight*.24, behavior:smooth && animate ? 'smooth' : 'instant'});
  }
  useLayoutEffect(() => { scroll(active); }, [active,jp,expanded]);
  useEffect(() => {
    const player = sound.current!;
    return () => player.pause();
  }, []);
  useEffect(() => {
    function step(e:KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') ||
        e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? -1 : 1;
      let next = active+delta;
      while (!expanded && hide.has(next)) next += delta;
      if (dialogue[next]) locate(dialogue[next].label);
    }
    window.addEventListener('keydown',step);
    return () => window.removeEventListener('keydown',step);
  });
  function jump(i:number) {
    if (i < 0 || i >= dialogue.length) return;
    if (details.current) details.current.open = false;
    if (i===active) scroll(i,true);
    locate(dialogue[i].label);
  }
  function play(i:number) {
    const label = dialogue[i].label;
    const player = sound.current!;
    error(false);
    if (playing === label) { player.pause(); setPlaying(''); return; }
    const url = stream.baseUrl + '/' + media.voices[label].path.split('/').map(encodeURIComponent).join('/');
    player.src = url;
    setPlaying(label);
    locate(label);
    void player.play().catch(() => {
      if (player.src === url && player.error) { error(true); setPlaying(''); }
    });
  }
  function speaker(name:string) {
    if (name === 'Narrative') return t('narration');
    const person = people.find(p=>p.id===name);
    if (person) return person.name[jp?'ja':lang];
    const extras: Record<string,string[]> = { Warden:['典狱长','典獄長'], Jailer:['看守','看守'], Unknown:['？？？','？？？'], Yuki:['雪','ユキ'] };
    return extras[name]?.[jp?1:0] ?? name;
  }
  return <>
    <div className="book-cover">
      <img alt="" src={frame.image.image} onError={e => { if (e.currentTarget.getAttribute('src') !== frame.image.thumb) e.currentTarget.src = frame.image.thumb; }}/>
      {portrait && <img className="witness" src={portrait.image} alt=""/>}
      <div><small>{frame.code}　/　{frame.lines} {t('lines')}</small>
        <h1>{frame.name}</h1><h2>{frame.title}</h2></div>
    </div>
    <div className="book-body">
      <div className="book-tools">
        <button aria-pressed={!jp} onClick={() => japanese(false)}>{t('original')}</button>
        <button aria-pressed={jp} onClick={() => japanese(true)}>日本語</button>
        {cursor != null && <button onClick={()=>jump(cursor-1)}>◇ {t('branch')}</button>}
        {answers.length > 0 && <>
          <button aria-pressed={expanded} onClick={()=>{
            if (expanded && hide.has(active)) jump(0);
            setAll(!expanded);
          }}>{expanded ? t('mainPath') : t('expand')}</button>
          <details ref={details}><summary>{t('objection')} {answers.length} ⌄</summary>
            <div>{answers.map(({answer,id,name,start},i) =>
              <button key={i} disabled={start < 0 && !answer.badEndId}
                onClick={() => answer.badEndId ? goto(answer.badEndId,true) : jump(start)}>
                {answer.isCorrect === true ? '◆ ' : '◇ '}{text(jp && !answer.evidence && !answer.witness && ja[id] || name)}
                {answer.witness && !name.includes(answer.witness) && ' · ' + answer.witness}
                {start >= 0 && <small>#{pad(start+1)}</small>}
              </button>)}</div>
          </details>
        </>}
        <select value={active} aria-label={t('jump')} onChange={e=>jump(Number(e.target.value))}>
          {dialogue.map((l,i)=><option key={l.label} value={i}>#{pad(i+1)}</option>)}
        </select>
      </div>
      <audio ref={sound} onEnded={() => setPlaying('')} />
      {err && <button className="book-error" onClick={()=>error(false)}>{t('playError')} ×</button>}
      <div className="transcript" ref={page} tabIndex={0} lang={jp?'ja':'zh-Hans'}>
        {dialogue.map((l,i) => {
          if (!expanded && hide.has(i)) return null;
          const targets = chapter.objections[node.id]?.filter(o=>o.label===l.label).flatMap(o => o.targets) ?? [];
          const objections = targets.flatMap(id => answers.find(a=>a.id===id && a.start>=0) ?? []);
          return <Fragment key={l.label}>
            <div className="utterance" data-row={i} data-other={hide.has(i)} data-narration={l.speaker==='Narrative'} aria-current={i===active}>
              <button className="quotation" onClick={() => jump(i)}>
                <small><b>{pad(i+1)}</b><em>{speaker(l.speaker)}</em></small>
                <span>{text((jp ? ja[l.label] : l.text) || l.text || ja[l.label] || '—')}</span>
              </button>
              {media.voices[l.label] && <button className="voice" aria-label={t('replay')}
                aria-pressed={playing===l.label} onClick={()=>play(i)}>
                <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
                  <path d="M2 10v4m4-8v12m4-16v20M14 8v8m4-11v14m4-10v6" stroke="currentColor" strokeWidth="1.4"/>
                </svg></button>}
              {objections.map((o,k) => <button key={k} className="object" onClick={()=>jump(o.start)}>
                ◇ {t('objection')} {objections.length > 1 && k+1} ↗</button>)}
            </div>
            {i+1 === cursor && <div className="options">{choices.map(edge=>{
              const item = node.choices[edge.option!];
              return <button key={edge.choiceId} onClick={()=>item.isBadEnd ? goto(edge.to,true) : jump(i+1)}>
                ◆　{text((jp && ja[edge.choiceId!]) || item.text)}　↗</button>;
            })}</div>}
          </Fragment>;
        })}
        {parent ? <button className="open-scene" onClick={()=>goto(parent,true,'choice')}>↰ {t('returnTo')}</button> :
          next && <button className="open-scene" onClick={()=>goto(next,true)}>{t('next')} →</button>}
      </div>
    </div>
  </>;
}
