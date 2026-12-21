import { dismiss } from '../../components/dismiss';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { turnEdition } from './turn';
import type { Preferences } from '../../components/preferences';
import type { Translate } from '../../i18n/interface';
import type { TheatreState } from '../theatre/useTheatre';
import { Chooser, Progress } from '../../components/Chooser';
import { people } from '../cast/people';
import { volumes, chronology, volumeAt, advance, adjacent, nextReadingVolume, illustrate, link, parse, pad, type Atlas, type Place, type Frame } from './atlas';
import { useBook } from './useBook';
import { firstSpeaker, heading } from './captions';
import './story.css';
import Reader, {type ReplaySession} from './Reader';
import Timeline, {ChapterIndex} from './Timeline';
import './instruments.css';

type Props = { prefs: Preferences; t: Translate; update: (p: Partial<Preferences>) => void;
  library: TheatreState['library']; animate: boolean };

export default function Story(props: Props) {
  const { data, error, retry } = useBook<Atlas>('index');
  const [place, set] = useState(() => parse(location.hash));
  const replace = useRef(false);
  useLayoutEffect(() => {
    if (replace.current && location.hash.startsWith('#story')) history.replaceState(null, '', link(place));
    replace.current = false;
  }, [place]);
  useEffect(() => {
    const sync = () => { replace.current = false; set(parse(location.hash)); };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  function navigate(next: Place | ((p:Place) => Place), push = false) {
    replace.current = !push;
    if (push && typeof next !== 'function') history.pushState(null, '', link(next));
    set(next);
  }
  return data ? <MapView {...props} data={data} place={place} navigate={navigate} /> :
    <div className="atlas pending" role="status">{error ? <button onClick={retry}>{props.t('missing')} · {props.t('retry')}</button> : <div className="loading-leaf">{props.t('loading')}</div>}</div>;
}

function Arrow({left = false}) {
  return <svg width="38" height="14" aria-hidden="true" viewBox="0 0 38 14" style={{rotate:left?'180deg':'0deg'}}>
    <path d="M0 7H36M28 1L36 7L28 13" fill="none" stroke="currentColor" /></svg>;
}

function Plate({frame, large = false}: {frame: Frame; large?: boolean}) {
  const who = people.find(p => p.id === firstSpeaker(frame.id));
  return <>
    <img alt="" src={frame.image.thumb} />
    {large && <img className="full-print" alt="" src={frame.image.image}
      onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />}
    {who && <img className="speaker-print" alt="" src={who.image}/>}
  </>;
}

function MapView({ data, place, navigate, prefs, t, update, library, animate }: Props & {
  data: Atlas; place: Place; navigate: (place: Place | ((p:Place) => Place), push?: boolean) => void;
}) {
  const books = useMemo(() => volumes(data.acts), [data]);
  const book = volumeAt(books,place);
  const { section, act, list } = book;
  const chapters = prefs.protect ? prefs.progress : 12;
  const locked = chapters < book.progress;
  const frames = useMemo(() => illustrate(book, library.all, library.featured)
    .map(f => ({ ...f, title:heading(f.id) ?? f.title })), [book, library]);
  const selected = frames.find(f => f.id === place.node) ?? frames[0];
  const index = list.findIndex(n => n.id === selected.id);
  const side = index < 0;
  const pos = side ? list.findIndex(n => n.id === selected.parentId) : index;
  const frame = frames[pos];
  const { view, origin } = place;
  const scroll = view === 'scroll';
  const reader = view === 'read';
  const [query,search]=useState('');
  const [session,setSession]=useState<ReplaySession|null>(null);
  useEffect(()=>{
    const stop=()=>setSession(null);
    window.addEventListener('hashchange',stop);
    return ()=>window.removeEventListener('hashchange',stop);
  },[]);
  useLayoutEffect(()=>{ if(!reader || locked) setSession(null); },[reader,locked]);
  const [size, resize] = useState(window.innerWidth);

  const gesture = useRef({ x: 0, y: 0, dragged: false });
  const wheel = useRef({ time: 0, sum: 0 });
  const current = { ...place, node: selected.id };
  const goto = (id: string, read = false, line = '', carry?:ReplaySession) => {
    const target = continuation?.list[0].id===id ? continuation.act.id : act.id;
    setSession(carry??null);
    navigate({ ...current, line, act:target, node:id, view:read?'read':origin },read&&!carry);
  };
  const readScene = (f: Frame) => goto(f.id, true, f.id === selected.id ? place.line : '');
  const choose = (f: Frame) => f === selected ? readScene(f) : goto(f.id);
  const branches = (f: Frame) => frames.slice(list.length).filter(n => n.parentId === f.id);

  const sequence = useMemo(()=>chronology(books,chapters),[books,chapters]);
  const cursor = sequence.findIndex(e=>e.v===book && e.node.id===selected.id);
  function jumpTo(i:number) {
    const event=sequence[i];
    if(!event)return;
    search('');
    navigate({...current,act:event.v.act.id,node:event.node.id,line:''});
  }
  const previous = adjacent(books,book,-1,chapters);
  const following = adjacent(books,book,1,chapters);
  const continuation = nextReadingVolume(books,book,chapters);
  function turn(delta: number) {
    if (!scroll) return jumpTo(cursor+delta);
    search('');
    navigate(p => advance(books,p,delta,chapters));
  }
  const back = () => dismiss(document.querySelector('.atlas.reading'),()=>navigate({ ...current, view: origin }),'0 9px');
  const stopTurn=useRef<(()=>void)|null>(null);
  useLayoutEffect(()=>()=>stopTurn.current?.(),[reader,locked,animate,selected.id]);
  function switchView(id: 'timeline'|'scroll') {
    if (view === id) return;
    const switchTo = () => navigate({ ...current, view:id, origin:id });
    stopTurn.current?.();
    if(!animate || !Element.prototype.animate) return switchTo();
    stopTurn.current=turnEdition(switchTo);
  }
  useEffect(() => {
    const onSize = () => resize(window.innerWidth);
    window.addEventListener('resize', onSize);
    return () => window.removeEventListener('resize', onSize);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open],main[inert]') || e.altKey || e.ctrlKey || e.metaKey ||
          (e.target instanceof HTMLElement && e.target.matches('select,input,textarea'))) return;
      if (e.key === 'Escape') {
        if (session) setSession(null);
        else if (reader) back();
        else if (side) goto(frame.id);
        else location.hash = 'theatre';
      } else if (!reader && !locked) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          turn(e.key === 'ArrowRight' ? 1 : -1);
        }
        if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          if (scroll) goto(list[e.key === 'Home' ? 0 : list.length - 1].id);
          else jumpTo(e.key === 'Home' ? 0 : sequence.length-1);
        }
        if (e.key === 'Enter' && e.target === document.body) readScene(selected);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const chapterPicker = (cover=false) => <Chooser className={cover?'map-entry':'volumes'} t={t} title={t('chooseChapter')} kind="chapters" label={t('chooseChapter')}
    trigger={cover?<>{t('storyMap')}<small>{chronology(books,12).length} {t('scenesCount')}</small></>:<><span className="act-number">Act {act.id === 'act01' ? 'I' : 'II'}</span>
      <span className="chapter-number">{section.chapter==='common'?'EX':prefs.locale==='en'?'Ch. '+section.chapter:section.chapter+' '+t('chapter')}</span>
      <span className="chapter-phase">{t(book.phase)}</span></>}>
    {close => <ChapterIndex {...{books,book,t,library}} limit={chapters} choose={v=>{
      close();search("");
      navigate({...current,act:v.act.id,node:v.list[0].id,view:origin,line:''},true);
    }}/>}
  </Chooser>;
  const contextHost = document.getElementById('story-context');
  const chapterControl = contextHost ? createPortal(chapterPicker(), contextHost) : chapterPicker();
  if (locked) return <div className="atlas locked">
    {chapterControl}
    <div className="frontispiece">
      <img src={library.featured[0].image} alt="" /><img src={people[0].image} alt="" />
    </div>
    <div className="lock-copy">
      <small>MANOSABA　/　{t('story')}</small>
      <h1>The <i>Prison</i><br/>Archive</h1>
      {chapterPicker(true)}
      <p>{t('start')}</p>
      <div className="archive-entry">
        <Progress t={t} prefs={prefs} update={update} />
        <button className="all-routes" onClick={()=>update({protect:true,progress:12})}>
          {t('allChapters')} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  </div>;
  if (reader) return <div className="atlas reading">
    {chapterControl}
    <Reader progress={chapters} key={act.id + selected.id} book={book} frame={selected} line={place.line}
      locate={line => navigate({ ...current, line })} close={back} goto={goto} library={library}
      lang={prefs.locale} t={t} animate={animate}
      session={session} setSession={setSession} following={continuation?.list[0].id} nextBook={continuation && continuation.act.id+'/'+continuation.list[0].chapter} />
  </div>;

  const gap = Math.max(128, Math.min(285, size * (size < 700 ? .36 : .148)));
  const range = size<700 ? 4 : 9;
  const windowed = frames.slice(Math.max(0,pos-range),Math.min(pos+range+1,list.length));
  const siblings = branches(frame);
  const branchButton = (n: Frame) => <button className="detour" key={n.id}
    aria-current={n.id === selected.id ? 'true' : undefined} onClick={() => readScene(n)}>
    <small>↳ {n.code}</small> <span>{n.title}</span></button>;

  const action = <button className="open-scene" onClick={() => readScene(selected)}>{t('read')}</button>;
  return <div className={'atlas ' + view} data-still={!animate}>
    {chapterControl}
    {!scroll ? <Timeline {...{books,book,selected,library,t,query,search,sequence,cursor}} limit={chapters} locale={prefs.locale}
      unlock={<Progress prefs={prefs} update={update} t={t}/>}
      pick={(v,f)=>navigate({...current,act:v.act.id,node:f?.id??v.list[0].id,line:''})}
      open={(v,f,play)=>{
        setSession(play?{auto:true,jp:prefs.locale==='ja',paused:false}:null);
        navigate({...current,act:v.act.id,node:f.id,view:'read',line:v===book&&f.id===selected.id?place.line:''},true);
      }}/> : <div className="sheets" onWheel={e => {
      if (e.ctrlKey || e.metaKey) return;
      const w = wheel.current;
      if (e.timeStamp - w.time > 220) w.sum = 0;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.sign(d) !== Math.sign(w.sum)) w.sum = 0;
      w.sum += d * (e.deltaMode ? 30 : 1);
      if (Math.abs(w.sum) >= 48 && e.timeStamp - w.time > 68) {
        turn(Math.sign(w.sum));
        w.sum = 0;
        w.time = e.timeStamp;
      }
    }} onPointerDown={e => {
      gesture.current = { x: e.clientX, y:e.clientY, dragged:false };
    }} onPointerMove={e => {
      const g = gesture.current;
      if (e.buttons !== 1 || !e.isPrimary || Math.abs(e.clientY - g.y) > Math.abs(e.clientX - g.x)) return;
      if (Math.abs(e.clientX - g.x) > (g.dragged ? Math.min(115,gap * .65) : 36)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        turn(Math.sign(g.x - e.clientX));
        g.x = e.clientX;
        g.y = e.clientY;
        g.dragged = true;
      }
    }} onClickCapture={e => {
      if (gesture.current.dragged && e.detail) { e.stopPropagation(); gesture.current.dragged = false; }
    }}>

        <div className="mast"><h1>The <i>Prison</i> Archive</h1>
          <div><strong>{t('story')}</strong><small>VOL. {section.chapter === 'common' ? 'EX' : section.chapter}　 /　 {pad(list.length)} + {pad(book.branches.length)}</small></div>
        </div>
        <div className="leaves">
          {pos < 5 && <div className="endpaper left" style={{'--count':pos} as CSSProperties}/>}
          {list.length-pos <= 5 && <div className="endpaper right" style={{'--count':list.length-pos-1} as CSSProperties}/>}
          {windowed.map(n => {
          const d = frames.indexOf(n) - pos;
          return <button key={n.id} style={{'--d':d, '--rise': d*d*.43+'%'} as CSSProperties}
            aria-current={!d} aria-label={n.code + ' ' + n.title} onClick={() => choose(n)}>
            <Plate frame={n} large={!d}/>
            <small>{n.number}</small>{d ? <em>{n.title.slice(0,10)}</em> : <b>↗</b>}
          </button>;
        })}</div>
        <div className="legend"><small>{selected.number}</small><strong>{selected.title}</strong>{action}
          <div>{side ? <button onClick={() => goto(frame.id)}>↰ {t('returnTo')}</button> : siblings.map(branchButton)}</div>
        </div>
    </div>}
    <div className="binding">
      <div className="editions">
        {(['timeline','scroll'] as const).map(id => <button key={id} aria-pressed={view === id}
          onClick={() => switchView(id)}><i/>{t(id)}</button>)}
      </div>
      {!scroll ? <div className="timeline-progress"><Progress prefs={prefs} update={update} t={t}/></div> : list.length > 1 && <div className="register">
        {list.map((n,i) => <i key={n.id} data-fork={!!n.choices} data-here={i === pos}/>)}
        <input type="range" aria-label={t('story')} min={1} max={list.length} value={pos+1}
          onChange={e => goto(list[Number(e.target.value)-1].id)} />
      </div>}
      <div className="turn">
        <button aria-label={t('prev')} disabled={scroll ? !side && !pos && !previous : cursor===0} onClick={() => turn(-1)}><Arrow left/></button>
        <small>{scroll ? <>{pad(pos+1)}　/　{pad(list.length)}</> : t(book.phase)}</small>
        <button aria-label={t('next')} disabled={scroll ? !side && pos === list.length-1 && !following : cursor===sequence.length-1} onClick={() => turn(1)}><Arrow/></button>
      </div>
    </div>
  </div>;
}
