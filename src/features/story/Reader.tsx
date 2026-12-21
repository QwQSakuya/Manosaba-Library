import { accessiblePhase, debate, trialTurn, type Reply } from './trial';
import { ChoiceArt, Testimony, TrialMenu } from './TrialMenu';
import { TrialOptions, replyName } from './TrialOptions';
import { LineNote } from '../personal/LineNote';
import { useSetting } from '../personal/useSetting';
import { dismiss } from '../../components/dismiss';
import { Chooser } from '../../components/Chooser';
import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people } from '../cast/people';
import { type Frame, type Volume, pad } from './atlas';
import { type Chapter, type Media, withCues, stillAt, visualAt, nextVisibleIndex, previousVisibleIndex, crossesChoice, autoDelay, soundAt } from './transcript';
import { parse } from './atlas';
import { useBook, prefetchBook } from './useBook';
import { firstSpeaker } from './captions';
import { sendQuote } from '../dialogue/transfer';
import type { TheatreState } from '../theatre/useTheatre';
import stream from '../../../data/r2-config.json';
import { Nameplate, PrinterFrame } from './PrinterFrame';
import { scriptBreaks, speakerColor, supportingName } from '../dialogue/typography';
import advContinue from '../../../assets/cg/misc/adv-replay-continue.webp?url';
import './reader.css';
import './projection.css';

export type ReplaySession = { auto:boolean; paused:boolean; jp:boolean };
type Props = {
  progress:number;
  session:ReplaySession|null; setSession:(value:ReplaySession|null)=>void;
  following?:string; nextBook?:string;
  book:Volume; frame:Frame; line:string; t:Translate; lang:Locale; animate:boolean;
  library:TheatreState['library'];
  locate:(label:string)=>void; close:()=>void; goto:(id:string,read:boolean,line?:string,carry?:ReplaySession)=>void;
};
type Japanese = Record<string,string>;

export default function Reader(props: Props) {
  const key = props.book.act.id + '/' + props.frame.chapter;
  const chapter = useBook<Chapter>(key);
  const media = useBook<{scripts:Record<string,Media>}>(key + '.media');
  const ja = useBook<{scripts:Record<string,Japanese>}>(key + '.ja');
  const script=media.data?.scripts[props.frame.id];
  const performance=useMemo(()=>script&&withCues(script,props.progress),[script,props.progress]);
  const failed = [chapter,media,ja].filter(x => x.error);
  useEffect(()=>{
    if(props.session && props.nextBook && props.nextBook!==key) prefetchBook(props.nextBook);
  },[props.session,props.nextBook,key]);
  return <>
    <button className="book-back" onClick={props.close}><svg viewBox="0 0 40 14" width="34" height="14" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 1 1 7l7 6M1 7h38"/></svg>{props.t('story')}</button>
    {failed.length > 0 ? <button className="book-message" onClick={() => failed.forEach(x=>x.retry())}>
      {props.t('missing')} · {props.t('retry')}</button> :
      chapter.data && performance && ja.data ?
        <Pages {...props} chapter={chapter.data} media={performance} ja={ja.data.scripts[props.frame.id]} /> :
        <div className="loading-leaf" role="status">{props.t("loading")}</div>}
  </>;
}

type ReplayLevels = { voice:number; music:number; ambient:number; effects:number };
const defaultLevels: ReplayLevels = { voice:.9, music:.45, ambient:.45, effects:.7 };
const levelControls = [['voice','voiceLevel'],['music','musicLevel'],['ambient','ambientLevel'],['effects','effectsLevel']] as const;
function audioPath(file:string) {
  const clean = file.replace(/\\/g,'/').replace(/^\/+/, '');
  return clean.startsWith('web/')
    ? stream.webBaseUrl + '/' + clean.slice(4).split('/').map(encodeURIComponent).join('/')
    : stream.baseUrl + '/' + clean.split('/').map(encodeURIComponent).join('/');
}
function loopTrack(files:string[] | undefined) {
  return files?.find(file => /loop/i.test(file)) ?? files?.[0] ?? '';
}

// Render only trusted typographic elements. All dialogue content stays as text.
function text(value:string) {
  return value.replace(/<\/?link(?:="[^"]*")?>/gi,'').replace(/<br\s*\/?>\s*/gi,'').replace(/<\/?(?:color|size|b)(?:=[^>]*)?>/gi,'')
    .split(/(<ruby="[^"]*">[^<]*<\/ruby>)/gi).map((s,i) => {
      const ruby = s.match(/^<ruby="([^"]*)">([^<]*)<\/ruby>$/i);
      return ruby ? <ruby key={i}>{ruby[2]}<rt>{ruby[1]}</rt></ruby> : s;
    });
}

function Pages({ book,frame,chapter,media,ja,t,lang,line,locate,goto,animate,following,library,session,setSession }: Props &
  { chapter:Chapter; media:Media; ja:Japanese }) {
  const node = chapter.nodes.find(n => n.id === frame.id)!;
  const {dialogue} = node;
  const positions=useMemo(()=>new Map(dialogue.map((l,i)=>[l.label,i])),[dialogue]);
  const [selected,setSelected]=useState<string>();
  const [phase,setPhase]=useState(0);
  const choices = book.act.edges.filter(e => e.kind === 'choice' && e.from === frame.id);
  const cursor = choices[0]?.cursor;
  const branch = choices.find(e=>e.choiceId===line);
  const trial = line==='Common_Return' ? undefined : node.trialChoices?.find(c=>c.id===line);
  const state=accessiblePhase(media,phase,positions.get(line),trial?.id);
  const graph=useMemo(()=>debate(node,media,state),[node,media,state]);
  const interactive=graph.roots.length>0;
  const trialRow=trial?graph.replies.get(trial.id)?.start:undefined;
  const active = (line==='choice'||branch) && cursor ? cursor-1 : trialRow ?? positions.get(line) ?? 0;
  const [all,setAll] = useState(false);
  const [jp,japanese] = useState(session?.jp ?? (lang === 'ja' || location.hash.endsWith('/ja')));
  useEffect(()=>{
    if(location.hash.endsWith('/ja')) japanese(true);
  },[line]);
  const [originals,setOriginals] = useState<Set<string>>(() => new Set());
  const [err,error] = useState(false);
  const [playing,setPlaying] = useState('');
  const sound = useRef<HTMLAudioElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const replayDialog = useRef<HTMLDialogElement>(null);
  const replaySound = useRef<HTMLAudioElement>(null);
  const replayTimer = useRef<number | undefined>(undefined);
  const replayGen = useRef(0);
  const replayAuto = useRef(session?.auto??false);
  const replayPaused = useRef(session?.paused??false);
  const replay=!!session;
  const [autoPlay,setAutoPlay] = useState(replayAuto.current);
  const [paused,setPaused] = useState(replayPaused.current);
  const [replayError,setReplayError] = useState(false);
  const replayMusic = useRef<HTMLAudioElement>(null);
  const replayAmbient = useRef<HTMLAudioElement>(null);
  const [levels,setLevels] = useSetting('audio',defaultLevels);

  const levelsRef = useRef(levels);
  levelsRef.current = levels;
  const expanded=all&&!replay;
  const turn=trialTurn(graph,active,graph.replies.get(trial?.id??selected??''));
  const {current:reply}=turn;
  const claim=reply?.prompt??0;
  const claims=graph.testimony.filter(i=>graph.roots.some(r=>r.prompt===i));
  const [question,ask]=useState('');
  const gate=useRef(false);
  const layout=media.debate?.layout[dialogue[active].label];
  const objections=graph.roots.filter(r=>r.prompt===active);
  const trialMenu=question==='follow'?turn.options:objections.filter(r=>r.link===question);
  const challenge=!!question&&trialMenu.length>0;
  const loop=interactive&&turn.finished&&(!reply||turn.retry||!!turn.options.length);
  function openQuestion(id:string){
    clearReplayTimer();gate.current=true;ask(id);
  }
  function leaveQuestion(done=cancelQuestion){
    dismiss(replayDialog.current?.querySelector<HTMLElement>('.court-options')??null,done,'0 0');
  }
  function cancelQuestion(){
    gate.current=false;ask('');
  }
  useEffect(()=>{cancelQuestion();},[active,replay]);
  const hint=media.cues?.find(c=>c.cursor===active)?.values;
  const still = stillAt(media, active);
  const parent = book.branches.some(n => n.id === frame.id) ? frame.parentId : null;
  const next = frame.type==='bd' ? undefined : book.list[book.list.findIndex(n=>n.id===frame.id)+1]?.id ?? following;

  const portrait = people.find(p => p.id === firstSpeaker(frame.id));
  const allRows=useMemo(()=>dialogue.map((_,i)=>i),[dialogue]);
  const playOrder=interactive&&!expanded?turn.order:allRows;
  const playNext = nextVisibleIndex(playOrder, active);
  const playPrev = previousVisibleIndex(playOrder, active);
  const playBlocked = !interactive&&crossesChoice(cursor, active, playNext);
  const replaySoundState = useMemo(() => soundAt(media, active), [media, active]);
  const { musicCue } = replaySoundState;
  const musicFile = loopTrack(replaySoundState.music);
  const intro = replaySoundState.music?.find(file => /_intro\./i.test(file) && file !== musicFile);
  const ambientFile = loopTrack(replaySoundState.ambient);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('manosaba:story-cg', {detail:{node:frame.id,id:still}}));
  }, [still,frame.id]);

  function scroll(i:number, smooth=false) {
    const panel = page.current;
    if (!panel) return;
    const row = panel.querySelector<HTMLElement>('.matched-option') ??
      panel.querySelector<HTMLElement>('[data-row="'+i+'"]');
    if (row) panel.scrollTo({top:row.offsetTop - panel.clientHeight*.24, behavior:smooth && animate ? 'smooth' : 'instant'});
  }
  useLayoutEffect(() => { scroll(active); }, [active,jp,expanded,line]);
  useEffect(() => {
    const player = sound.current!;
    return () => player.pause();
  }, []);
  useLayoutEffect(() => {
    const dialog = replayDialog.current;
    if (!dialog) return;
    if (replay && !dialog.open) dialog.showModal();
    else if (!replay && dialog.open) dialog.close();
  }, [replay]);
  useLayoutEffect(()=>{
    const dialog=replayDialog.current;
    if(!dialog?.open)return;
    // The selected button unmounts. Keep keyboard navigation inside Replay.
    if(challenge)dialog.querySelector<HTMLElement>('.court-options button')?.focus({preventScroll:true});
    else if(!dialog.contains(document.activeElement)) dialog.focus({preventScroll:true});
  },[challenge,active,replay]);
  useEffect(() => {
    if (!replay) return;
    const token = ++replayGen.current;
    clearReplayTimer();
    const player = replaySound.current;
    if (!player) return;
    player.onended = null;
    player.pause();
    player.removeAttribute('src');
    player.load();
    setPlaying('');
    setReplayError(false);
    const current = dialogue[active];
    if (!current) return;
    const voice = media.voices[current.label];
    if (voice) {
      player.volume = levelsRef.current.voice;
      player.src=audioPath(voice.path);
      player.onended=()=>{
        if(token!==replayGen.current) return;
        setPlaying('');
        afterLine(token);
      };
      player.onerror=()=>voiceFailure(token);
      if (!replayPaused.current) startVoice(token,current.label);
    } else if (replayAuto.current && !replayPaused.current) scheduleReplayTimer(token);
    return () => {
      if (replayGen.current === token) replayGen.current++;
      clearReplayTimer();
      player.onended = null;
      player.onerror = null;
      player.pause();
    };
  }, [replay, active]);
  useEffect(()=>{
    if(!replay)return;
    const bgm=replayMusic.current,amb=replayAmbient.current;
    return ()=>{bgm?.pause();amb?.pause();};
  },[replay]);
  useEffect(() => {
    if (replaySound.current) replaySound.current.volume = levels.voice;
    if (replayMusic.current) replayMusic.current.volume = levels.music;
    if (replayAmbient.current) replayAmbient.current.volume = levels.ambient;
  }, [levels, replay]);
  useEffect(() => {
    if (!replay || paused) return;
    const players = replaySoundState.effects.map(file => {
      const audio = new Audio(audioPath(file));
      audio.volume = levelsRef.current.effects;
      void audio.play().catch(() => {});
      return audio;
    });
    return () => { for (const audio of players) audio.pause(); };
  }, [replay, active, paused]);
  useEffect(() => {
    const player = replayMusic.current;
    if (!player) return;
    if (!replay || !musicFile) return;
    const play = (file: string, loop: boolean) => {
      player.loop = loop;
      player.src = audioPath(file);
      player.volume = levelsRef.current.music;
      if (!replayPaused.current) void player.play().catch(() => {});
    };
    const detach = () => { player.onended = null; player.onerror = null; };
    function startLoop() {
      detach();
      play(musicFile,true);
    }
    // Event identity is stable across adjacent lines. Seeking into the middle skips the intro.
    if (intro && musicCue?.cursor === active) {
      player.onended = startLoop;
      player.onerror = startLoop;
      play(intro,false);
    } else startLoop();
    return () => {
      detach();
      player.pause();
      player.removeAttribute('src');
      player.load();
    };
  }, [replay, musicCue, musicFile, intro]);
  useEffect(() => {
    const player = replayAmbient.current;
    if (!player) return;
    if (!replay || !ambientFile) {
      player.pause(); player.removeAttribute('src'); player.load(); delete player.dataset.track; return;
    }
    if (player.dataset.track !== ambientFile) {
      player.dataset.track = ambientFile; player.src = audioPath(ambientFile); player.loop = true;
    }
    player.volume = levelsRef.current.ambient;
    if (replayPaused.current) player.pause(); else void player.play().catch(() => {});
  }, [replay, ambientFile]);
  useEffect(() => {
    function step(e:KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') ||
        e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const row=e.key==='ArrowUp'?playPrev:playNext;
      if(row!==null)jump(row);
    }
    window.addEventListener('keydown',step);
    return () => window.removeEventListener('keydown',step);
  });
  function jump(i:number) {
    if (i < 0 || i >= dialogue.length) return;
    cancelQuestion();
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
  function toggleOriginal(i:number) {
    const label = dialogue[i].label;
    if (active !== i) jump(i);
    const toggle=()=>setOriginals(prev => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      return next;
    });
    if(originals.has(label)) dismiss(document.getElementById('original-'+i),toggle,'0 -6px');
    else toggle();
  }
  function speaker(name:string,print=false) {
    if (name === 'Narrative') return t('narration');
    const person = people.find(p=>p.id===name);
    const locale=jp?'ja':lang==='zh-Hant'?'zh-Hant':lang==='en' && !print?'en':'zh-Hans';
    if (person) return person.name[locale];
    return supportingName(name,locale);
  }
  function displayText(i:number) {
    const l = dialogue[i];
    return (jp ? ja[l.label] : l.text) || l.text || ja[l.label] || '';
  }
  function replayArt(i:number) {
    const seen = visualAt(media, i);
    const id = seen.still ?? seen.background;
    const scene = id ? library.all.find(s => s.id === id) : undefined;
    return scene?.image ?? frame.image.image;
  }
  function clearReplayTimer() {
    if (replayTimer.current != null) { window.clearTimeout(replayTimer.current); replayTimer.current = undefined; }
  }
  function scheduleReplayTimer(token:number) {
    clearReplayTimer();
    replayTimer.current = window.setTimeout(() => {
      replayTimer.current = undefined;
      if (token === replayGen.current) afterLine(token);
    }, autoDelay(displayText(active)));
  }
  function voiceFailure(token:number) {
    if(token!==replayGen.current || replayPaused.current)return;
    setPlaying('');
    setReplayError(true);
    if(replayAuto.current) scheduleReplayTimer(token);
  }
  function startVoice(token:number,label:string) {
    const player=replaySound.current!;
    setPlaying(label);
    // Missing, blocked or stalled media must never freeze the text.
    watchVoice(token);
    void player.play().catch(()=>voiceFailure(token));
  }
  function watchVoice(token:number) {
    const player=replaySound.current!;
    clearReplayTimer();
    const at=player.currentTime;
    replayTimer.current=window.setTimeout(()=>{
      if(token!==replayGen.current||replayPaused.current||player.ended)return;
      if(player.currentTime>at) watchVoice(token);
      else {player.pause();voiceFailure(token);}
    },5000);
  }
  function stepForward() {
    if(playBlocked||gate.current)return;
    if(loop){
      if(!reply)jump(0);
      else if(turn.retry)retryChoice();
      else openQuestion('follow');
      return;
    }
    const carry={auto:replayAuto.current,paused:replayPaused.current,jp};
    if(playNext!==null) jump(playNext);
    else if(parent) goto(parent,true,'choice',carry);
    else if(next) goto(next,true,'',carry);
    else { replayAuto.current=false; setAutoPlay(false); return; }
    replayGen.current++;
    clearReplayTimer();
  }
  function afterLine(token:number) {
    if (token !== replayGen.current || replayPaused.current || !replayAuto.current) return;
    // A testimony link must stay selectable even after the voice ends.
    if(objections.length||gate.current)return;
    stepForward();
  }
  function toggleReplayAuto() {
    const enabled=!replayAuto.current;
    replayAuto.current=enabled; setAutoPlay(enabled);
    if(!enabled){clearReplayTimer();return;}
    if(replayPaused.current||playBlocked||challenge)return;
    const player=replaySound.current!;
    if (!media.voices[dialogue[active].label] || replayError || player.error) scheduleReplayTimer(replayGen.current);
    else if(player.ended) afterLine(replayGen.current);
    else watchVoice(replayGen.current);
  }
  function toggleReplayPause() {
    if (!replayPaused.current) {
      replayPaused.current = true; setPaused(true);
      clearReplayTimer(); replaySound.current?.pause(); replayMusic.current?.pause(); replayAmbient.current?.pause(); setPlaying('');
      return;
    }
    replayPaused.current = false; setPaused(false);
    const line = dialogue[active]; if (!line) return;
    const player = replaySound.current;
    if (media.voices[line.label] && player?.hasAttribute('src')) {
      if (player.ended && replayAuto.current) afterLine(replayGen.current);
      else startVoice(replayGen.current,line.label);
    } else if (!media.voices[line.label] && replayAuto.current) {
      scheduleReplayTimer(replayGen.current);
    }
    if (replayMusic.current?.hasAttribute('src')) void replayMusic.current.play().catch(() => {});
    if (replayAmbient.current?.hasAttribute('src')) void replayAmbient.current.play().catch(() => {});
  }
  function openReplay() {
    setAll(false);
    sound.current?.pause(); setPlaying(''); error(false);
    replayAuto.current = true; setAutoPlay(true);
    replayPaused.current = false; setPaused(false);
    setReplayError(false); setSession({auto:true,paused:false,jp});
  }
  function leaveReplay() {
    replayGen.current++; clearReplayTimer();
    replayAuto.current = false; setAutoPlay(false);
    replayPaused.current = false; setPaused(false);
    setPlaying(''); setReplayError(false);
    replaySound.current?.pause();
    replayMusic.current?.pause();
    replayAmbient.current?.pause();
    dismiss(replayDialog.current,()=>{
      setSession(null);
      requestAnimationFrame(() => scroll(active));
    },'0 0');
  }
  function chooseReplay(edge: typeof choices[number]) {
    const item = node.choices[edge.option ?? -1];
    if (!item) return;
    if (item.isBadEnd) {
      goto(edge.to,true,"",{auto:replayAuto.current,paused:false,jp});
      return;
    }
    if (cursor == null) return;
    jump(cursor);
  }
  function chooseTrial(option:Reply){
    cancelQuestion();
    setPhase(state);setAll(false);setSelected(option.id);jump(option.start);
  }
  function returnToClaim(finished=false){
    const nextPhase=finished&&reply?reply.state:state;
    const rows=media.routes?.[nextPhase]?.rows??graph.testimony;
    setPhase(nextPhase);setSelected(undefined);setAll(false);
    jump(rows.includes(claim)?claim:rows.find(i=>i>claim)??rows[0]);
  }
  function retryChoice(){
    if(!reply?.retry){returnToClaim(true);return;}
    let parent=reply;
    for(let i=0;i<reply.retry&&parent.parent;i++)parent=parent.parent;
    const target=reply.state===state?parent:debate(node,media,reply.state).replies.get(parent.id);
    if(!target){returnToClaim(true);return;}
    setPhase(reply.state);setSelected(target.id);jump(target.end);
  }
  function options(items:Reply[]){
    return <TrialOptions items={items} t={t} choose={chooseTrial} ja={jp?ja:undefined}/>;
  }
  function statement(i:number,stage=false){
    const raw=(stage?scriptBreaks(displayText(i)):displayText(i)).replace(/<\/?link(?:="[^"]*")?>/gi,'');
    const words=jp?Array.from(displayText(i).matchAll(/<link="[^"]+">([\s\S]+?)<\/link>/g),m=>m[1]):dialogue[i].objectionLinks?.map(l=>l.text).filter(Boolean)??[];
    if(!words.length)return text(raw);
    const pattern=words.sort((a,b)=>b.length-a.length).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
    return raw.split(new RegExp('('+pattern+')','g')).map((part,k)=>
      k%2?<mark key={k}>{part}</mark>:<Fragment key={k}>{text(part)}</Fragment>);
  }
  const canStep=!challenge&&!playBlocked && (loop||playNext!==null || !!next || !!parent);
  const replayImage = replayArt(active);
  const replaySpeaker = dialogue[active].speaker;
  const replayName = replaySpeaker==='Narrative'?'':speaker(replaySpeaker,true);
  const [controls,setControls]=useState(false);
  const controller=useRef<HTMLButtonElement>(null);
  function closeControls() {
    dismiss(replayDialog.current?.querySelector<HTMLElement>('.replay-controls')??null,()=>{
      setControls(false);
      controller.current?.focus({preventScroll:true});
    },'24px 0');
  }
  useEffect(()=>{if(!replay)setControls(false);},[replay]);
  return <>
    <div className="book-cover">
      <img alt="" src={frame.image.image} onError={e => { if (e.currentTarget.getAttribute('src') !== frame.image.thumb) e.currentTarget.src = frame.image.thumb; }}/>
      {portrait && <img className="witness" src={portrait.image} alt=""/>}
      <div><small>{frame.code}　/　{frame.lines} {t('lines')}</small>
        <h1>{frame.name}</h1><h2>{frame.title}</h2></div>
    </div>
    <div className="book-body">
      <div className="book-tools">
        <div className="script-switch" data-jp={jp}>
          <button aria-pressed={!jp} onClick={() => japanese(false)}>{t('original')}</button>
          <button aria-pressed={jp} onClick={() => japanese(true)}>日本語</button>
        </div>
        {cursor != null && <button className="to-fork" onClick={()=>jump(cursor-1)}>
          {t('branch')}</button>}
        {interactive && <>
          <button aria-pressed={expanded} onClick={()=>{
            if(reply){returnToClaim();return;}
            setAll(!expanded);
          }}>{reply?t('anotherClaim'):expanded?t('mainPath'):t('expand')}</button>
          <details ref={details} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false;}}
            onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}}>
            <summary>{t('testimony')}{claims.length>1?' '+claims.length:''}</summary>
            <div className="claim-index">{claims.map(i=>{
              const line=dialogue[i];
              const words=jp?Array.from(displayText(i).matchAll(/<link="[^"]+">([\s\S]+?)<\/link>/g),m=>m[1]):line.objectionLinks?.map(o=>o.text);
              return <button key={line.label} aria-current={i===(reply?claim:active)}
                onClick={()=>{setPhase(state);setAll(false);setSelected(undefined);jump(i);}}>
                <small>{pad(i+1)}</small><span style={{'--witness':speakerColor(line.speaker)} as CSSProperties}>{speaker(line.speaker)}</span>
                <strong>{words?.map((word,k)=><em key={k}>{word}</em>)}</strong>
              </button>;
            })}</div>
          </details>
        </>}
        <button className="play-entry" onClick={openReplay} aria-haspopup="dialog" title={t('replayTitle')}>
          {t('play')}
        </button>
        <Chooser kind="line" className="line-picker" label={t('jump')} title={t('jump')} t={t}
          trigger={<span className="line-count"><b>{pad(active+1)}</b><i>/</i>{pad(dialogue.length)}</span>}>
          {close => <div className="line-index">
            {playOrder.map(i=><button key={dialogue[i].label} aria-pressed={active===i}
              onClick={()=>{close();jump(i);}}>{pad(i+1)}</button>)}
          </div>}
        </Chooser>
      </div>
      <audio ref={sound} onEnded={() => setPlaying('')} />
      {err && <button className="book-error" onClick={()=>error(false)}>{t('playError')} ×</button>}
      <div className="transcript" ref={page} tabIndex={0} lang={jp?'ja':'zh-Hans'}>
        {reply&&!expanded&&<aside className="trial-context">
          <button onClick={()=>returnToClaim()}>←　{t('testimony')} {pad(claim+1)}　{speaker(dialogue[claim].speaker)}</button>
          <q>{statement(claim)}</q>
          <strong>{replyName(reply,t,jp?ja:undefined)}</strong>
        </aside>}
        {playOrder.map(i=>{
          const l=dialogue[i];
          const objections=interactive&&!reply&&!expanded?graph.roots.filter(r=>r.prompt===i):[];
          return <Fragment key={l.label}>
            {trial && expanded && i===active && <aside className="matched-option">
              <small>{trialRow==null?t('unmappedOption'):t('branch')}</small>
              {text((jp && ja[trial.id]) || trial.text)}
            </aside>}
            <div className="utterance" data-row={i} data-other={expanded&&graph.owner.has(i)} data-narration={l.speaker==='Narrative'} aria-current={i===active}>
              <button className="quotation" onClick={() => jump(i)}>
                <small><b>{pad(i+1)}</b><em style={{'--speaker':speakerColor(l.speaker)} as CSSProperties} data-speaker={l.speaker}>{speaker(l.speaker)}</em></small>
                <span>{statement(i)}</span>
              </button>
              {(active === i || (!jp && originals.has(l.label))) && <div className="line-source">
                {active === i && <button className="source-toggle compose-line" onClick={() => sendQuote(
                  l.speaker==='Narrative'?'':speaker(l.speaker,true),
                  speakerColor(l.speaker),
                  (jp ? ja[l.label] : l.text) || l.text || ja[l.label] || ''
                )}>{t('dialogue')} →</button>}
                {active===i && (hint?.preview||hint?.trigger) && <div className="source-line">{[hint.trigger,hint.preview].filter(Boolean).join(' · ')}</div>}
                {active===i && <LineNote t={t} target={['#story',book.act.id,frame.id,'read',l.label,parse(location.hash).origin].join('/')+(jp?'/ja':'')}
                  title={frame.title+' · '+pad(i+1)+'　'+speaker(l.speaker)}
                  quote={displayText(i).replace(/<[^>]+>/g,'')}/>}
                {!jp && ja[l.label] && <button className="source-toggle"
                  aria-expanded={originals.has(l.label)}
                  aria-controls={originals.has(l.label) ? 'original-'+i : undefined}
                  aria-label={t('sourceLine') + ' · ' + pad(i+1)}
                  onClick={() => toggleOriginal(i)}>{t('sourceShort')}</button>}
                {!jp && originals.has(l.label) && <div className="source-line" id={'original-'+i} lang="ja">
                  {text(ja[l.label] || l.text)}
                </div>}
              </div>}
              {media.voices[l.label] && <button className="voice" aria-label={t('replay')}
                aria-pressed={playing===l.label} onClick={()=>play(i)}>
                <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
                  <path d="M2 10v4m4-8v12m4-16v20M14 8v8m4-11v14m4-10v6" stroke="currentColor" strokeWidth="1.4"/>
                </svg></button>}
              {active===i&&!!objections.length&&options(objections)}
            </div>
            {i+1 === cursor && <div className="options">{choices.map(edge=>{
              const item = node.choices[edge.option!];
              return <button key={edge.choiceId} aria-current={edge===branch} onClick={()=>item.isBadEnd ? goto(edge.to,true) : jump(i+1)}>
                ◆　{text((jp && ja[edge.choiceId!]) || item.text)}　↗</button>;
            })}</div>}
          </Fragment>;
        })}
        {reply&&!expanded&&options(reply.children)}
        {reply&&!expanded&&!reply.children.length&&reply.retry!=null?
          <button className="open-scene trial-retry" onClick={retryChoice}>↰　{t('reconsider')}</button>:
        parent ? <button className="open-scene" onClick={()=>goto(parent,true,'choice')}>↰ {t('returnTo')}</button> :
          next && (!interactive||expanded||reply&&!reply.children.length) && <button className="open-scene" onClick={()=>goto(next,true)}>{t('next')} →</button>}
      </div>
    </div>
    <dialog onKeyDown={e=>{
      if(e.currentTarget.dataset.leaving || e.target instanceof HTMLInputElement||e.ctrlKey||e.altKey||e.metaKey)return;
      if(challenge)return;
      if(e.key===' ' && e.target instanceof HTMLButtonElement && !e.target.classList.contains('stage-step'))return;
      if(e.key==='ArrowRight' || e.key===' ' || (e.key==='Enter'&&e.target===e.currentTarget)){
        e.preventDefault(); if(canStep)stepForward();
      }else if(e.key==='ArrowLeft' && playPrev!==null){e.preventDefault();jump(playPrev);}
    }} ref={replayDialog} className="replay-dialog" aria-labelledby="replay-title"
      onCancel={event => { event.preventDefault(); controls ? closeControls() : challenge ? leaveQuestion() : leaveReplay(); }}>
      {replay && <div className="replay-stage">
        <button className="stage-step" onClick={stepForward} disabled={!canStep} aria-label={t('next')} />
        <img className="replay-art" key={replayImage} src={replayImage} alt="" />
        <div className="replay-wash" aria-hidden="true" />
        <PrinterFrame upper/>
        {controls && <button className="control-shade" aria-label={t('close')} onClick={closeControls}/>}
        <div className="replay-top" data-expanded={controls}>
          <button className="replay-pause" title={paused?t('resumePlay'):t('pausePlay')} aria-label={paused?t('resumePlay'):t('pausePlay')} onClick={toggleReplayPause}>
            <svg viewBox="0 0 42 42" aria-hidden="true">
              <circle cx="21" cy="21" r="18" stroke="currentColor" strokeOpacity=".3" fill="none"/>
              <circle cx="21" cy="21" r="18" pathLength="100" transform="rotate(-90 21 21)" strokeDasharray={100*(active+1)/dialogue.length+' 100'} stroke="currentColor" fill="none"/>
              <path fill="currentColor" d={paused?'M17 14l11 7-11 7z':'M16 15h3v12h-3zM23 15h3v12h-3z'}/>
            </svg>
          </button>
          <button className="replay-menu" ref={controller} aria-label={t('menu')} aria-expanded={controls} aria-controls="replay-controls"
            onClick={()=>controls?closeControls():setControls(true)}>
            <svg viewBox="0 0 32 26" aria-hidden="true" stroke="currentColor" fill="none">
              <path d={controls?'M7 4l18 18M25 4L7 22':'M2 8h28M9 17h21'}/>
            </svg>
          </button>
          <button className="replay-exit" title={t('backToReader')} aria-label={t('backToReader')} onClick={leaveReplay}>
            <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M14 5h10v18H14M11 8l-6 6 6 6M5 14h14"/>
            </svg>
          </button>
        </div>
        <div className="replay-controls" id="replay-controls" hidden={!controls}>
          <div className="replay-title"><span id="replay-title">{t('replayTitle')}</span><i>{frame.code}</i></div>
          <div className="replay-skip">
            <button onClick={() => playPrev != null && jump(playPrev)} disabled={playPrev == null} aria-label={t('prev')}>⟵</button>
            <span className="replay-count">{pad(active+1)}<i>/</i>{pad(dialogue.length)}</span>
            <button onClick={stepForward} disabled={!canStep} aria-label={t('next')}>⟶</button>
          </div>
          <button className="replay-auto" aria-pressed={autoPlay} onClick={toggleReplayAuto}>{t('autoPlay')}<i/></button>
          <div className="replay-mix-panel">
            <h3>{t('sound')}</h3>
                  {levelControls.map(([key,label]) => (
                    <label key={key} className="replay-level">
                      <span>{t(label)}</span>
                      <input type="range" min="0" max="1" step="0.05" value={levels[key]} aria-label={t(label)}
                        onChange={event => { const value = Number(event.currentTarget.value); setLevels(previous => ({ ...previous, [key]: value })); }} />
                      <output>{Math.round(levels[key] * 100)}%</output>
                    </label>
                  ))}
          </div>
          <button className="replay-leave" onClick={leaveReplay}>←　{t('backToReader')}</button>
        </div>
        {layout&&!reply?<div aria-live="polite" className="replay-testimony" inert={challenge||controls} key={active}>
          <Testimony line={dialogue[active]} position={layout} raw={scriptBreaks(displayText(active))}
            available={new Set(objections.map(o=>o.link))} challenge={openQuestion} render={text}/>
          <div className="debate-nav">
            <button aria-label={t('prev')} onClick={()=>jump(playPrev??graph.testimony.at(-1)!)}>←</button>
            <span>{replayName}</span>
            <button aria-label={t('keepListening')} onClick={stepForward}>→</button>
          </div>
        </div>:<div className="replay-adv" inert={challenge||controls} aria-live="polite" aria-atomic="true">
          <PrinterFrame/>
          {canStep && <img className="replay-adv-continue" src={advContinue} alt="" aria-hidden="true" />}
          {replayName && <Nameplate name={replayName} color={speakerColor(replaySpeaker)} lang={jp?'ja':'zh'}/>}
          <p className="replay-adv-text" lang={jp?'ja':'zh-Hans'} key={active}
            onClick={e=>{if(canStep && e.currentTarget.scrollHeight<=e.currentTarget.clientHeight+1) stepForward();}}>{statement(active,true)}</p>
        </div>}
        {!challenge&&reply?.notices.has(active)&&<div className="trial-notice" role="status">{reply.notices.get(active)}</div>}
        {challenge&&<TrialMenu key={question} items={trialMenu} t={t} ja={jp?ja:undefined} hero={book.act.id==='act02'}
          buttons={media.debate?.buttons??{}} choose={r=>leaveQuestion(()=>chooseTrial(r))} back={()=>leaveQuestion()}
          act={Number(book.act.id.slice(-2))} chapter={Number(frame.chapter)}/>}
        {playNext===null && !loop && !challenge && !playBlocked && <button className="replay-last"
          onClick={canStep?stepForward:leaveReplay}>{parent?t('returnTo'):next?t('next'):t('backToReader')}　→</button>}
        {playBlocked && <div className="replay-choice-layer">
          <div className="replay-choices" role="group" aria-label={t('choicePrompt')}>
            <p className="replay-choices-title">{t('choicePrompt')}</p>
            {choices.map(edge => {
              const item = node.choices[edge.option ?? -1];
              return item ? <button key={edge.choiceId} className="replay-choice" data-option={edge.option} onClick={() => chooseReplay(edge)}>
                <ChoiceArt/>
                <span>{text((jp && edge.choiceId && ja[edge.choiceId]) || item.text)}</span>
              </button> : null;
            })}
          </div>
        </div>}
        {replayError && <button className="book-error replay-error" onClick={() => setReplayError(false)}>{t('playError')} ×</button>}
        <audio ref={replaySound} />
        <audio ref={replayMusic} className="replay-music" />
        <audio ref={replayAmbient} className="replay-ambient" loop />
      </div>}
    </dialog>
  </>;
}
