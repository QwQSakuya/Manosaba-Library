import { wakeStill } from '../secrets/Secrets';
import { NoahTide } from '../secrets/NoahTide';
import { dismiss } from '../../components/dismiss';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Chooser } from '../../components/Chooser';
import type { Translate, Locale } from '../../i18n/interface';
import { galleryCategories, galleryItems, galleryById, type GalleryItem } from './gallery-data';
import './gallery.css';

import { availableItems, photoUrl } from './available';

const availableById = new Set(availableItems.map(item => item.id));
const categoryCount = new Map<string, number>();
for (const item of availableItems) categoryCount.set(item.category, (categoryCount.get(item.category) ?? 0) + 1);
const availableCategories = galleryCategories.filter(category => categoryCount.has(category.id));
const missingCount = galleryItems.length - availableItems.length;
const PAGE = 60;
const captions:Record<string,[string,string,string]>={
  angle:['角度像','アングル','Angles'],evidence:['證物','証拠品','Evidence'],misc:['其他','その他','Other'],
  background:['場景背景','背景','Backgrounds'],cutin:['切入插畫','カットイン','Cut-ins'],stainedglass:['彩窗','ステンドグラス','Stained glass'],
  character:['角色全身','全身像','Full figures'],kari:['事件插畫','イベント','Events'],map:['樓層地圖','マップ','Maps'],
  pin:['角色立繪','立ち絵','Portraits'],stills:['劇情 CG','スチル','Story CG'],ending:['結局','エンディング','Endings'],
  tricks:['詭計','トリック','Tricks'],profile:['人物檔案','プロフィール','Profiles'],font:['字體','フォント','Type'],ui:['介面','画面','Interface']
};
// The first entry can be a packed sprite sheet or a raw gradient.
const coverArt:Record<string,string>={
  background:'Background_009_001',ui:'Court_Stand',ending:'Still_061_001',
  evidence:'1-1-4_Rapier',misc:'butterfly_01',pin:'Pin_Ema',profile:'Profile_Hiro',
  map:'Map_1F_01@ZhHans',stainedglass:'RefuteCutIn_StainedGlass_001',
};
const covers=new Map(availableCategories.map(({id})=>[id,
  availableItems.find(item=>item.category===id&&item.id===coverArt[id])
  ??availableItems.find(item=>item.category===id)!
]));
const favourites=['all','stills','background','profile'];

type Spot = { category: string; id: string | null };
function readHash(): Spot {
  if (typeof window === 'undefined') return { category: 'all', id: null };
  const raw = window.location.hash.startsWith('#gallery') ? window.location.hash.slice(8) : '';
  if (!raw || raw === '/') return { category: 'stills', id: null };
  const parts = raw.replace(/^\/+/, '').split('/').filter(Boolean);
  let category: string;
  let id: string | null;
  try {
    category = parts[0] ? decodeURIComponent(parts[0]) : 'stills';
    id = parts[1] ? decodeURIComponent(parts.slice(1).join('/')) : null;
  } catch {
    return { category:'stills', id:null };
  }
  if (category !== 'all' && !categoryCount.has(category)) category = 'all';
  if (id) {
    const item = galleryById.get(id);
    if (!item || !availableById.has(id)) id = null;
    else if (category === 'all') category = item.category;
    else if (item.category !== category) category = item.category;
  }
  return { category, id };
}
function writeHash(category: string, id: string | null) {
  if (typeof window === 'undefined' || !window.location.hash.startsWith('#gallery')) return;
  window.history.replaceState(null, '', '#gallery/' + encodeURIComponent(category) + (id ? '/' + encodeURIComponent(id) : ''));
}

export default function Gallery({ t, locale, protect, progress, shot, finishShot, animate }: {
  t: Translate; locale:Locale; protect: boolean; progress: number; shot:boolean; finishShot:()=>void; animate:boolean;
}) {
  const initial = readHash();
  const [category, setCategory] = useState(initial.category);
  const [openId, setOpenId] = useState<string | null>(initial.id);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [revealed, setRevealed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const gated = protect && progress < 12 && !revealed;
  // An intentional four-click visit grants exactly this print, never the rest of a gated collection.
  const [gift, setGift] = useState(shot && initial.id === wakeStill);
  const isolated = gated && gift && openId === wakeStill;
  const blocked = gated && !isolated;
  const [waking, setWaking] = useState(() => {
    const params = new URLSearchParams(location.search);
    return gift || (params.get('wakeup') === '1' && params.get('open') === initial.id);
  });
  const [opening, setOpening] = useState(false);
  const print = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const sync = () => {
      const spot = readHash();
      setGift(false);
      setWaking(false);
      setCategory(spot.category);
      setOpenId(spot.id);
      setQuery('');
      setLimit(PAGE);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (node && !blocked && openId && !node.open) node.showModal();
    if (node?.open && (blocked || !openId)) node.close();
    if (shot) finishShot();
  }, [blocked, openId, shot, finishShot]);

  useEffect(() => {
    if (!waking || blocked || !openId) return;
    const image = print.current;
    if (!animate || !image) { setWaking(false); return; }
    let cancelled = false;
    let timer = 0;
    function open() {
      if (cancelled || timer) return;
      setOpening(true);
      timer = window.setTimeout(() => setWaking(false), 1450);
    }
    const fallback = window.setTimeout(open, 2500);
    void image.decode().then(open, open);
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(fallback); };
  }, [waking, blocked, openId, animate]);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = availableItems.filter(item => {
      if (category !== 'all' && item.category !== category) return false;
      if (!tokens.length) return true;
      const cat = galleryCategories.find(entry => entry.id === item.category)?.label ?? '';
      const hay = (item.title + ' ' + item.id + ' ' + item.category + ' ' + cat+' '+(captions[item.category]??[]).join(' ')).toLowerCase();
      return tokens.every(token => hay.includes(token));
    });
    return list;
  }, [category, query]);
  const shown = filtered.slice(0, limit);
  const selected = openId ? galleryById.get(openId) ?? null : null;
  const selectedIndex = selected ? filtered.findIndex(item => item.id === selected.id) : -1;

  function categoryLabel(id: string | undefined) {
    if(id==='all')return t('any');
    const index=['zh-Hant','ja','en'].indexOf(locale);
    return (id && captions[id]?.[index]) || galleryCategories.find(entry=>entry.id===id)?.label || id || '';
  }
  function pickCategory(next: string) {
    setCategory(next);
    setLimit(PAGE);
    setOpenId(null);
    writeHash(next, null);
  }
  function changeQuery(value: string) {
    setQuery(value);
    setLimit(PAGE);
  }
  function clearFilters() {
    setQuery('');
    setCategory('all');
    setLimit(PAGE);
    writeHash('all', null);
  }
  function openItem(item: GalleryItem) {
    setOpenId(item.id);
    writeHash(category, item.id);
  }
  function closeItem() {
    dismiss(dialog.current,()=>{
      setGift(false);
      setWaking(false);
      setOpenId(null);
      writeHash(category, null);
    });
  }
  function stepItem(delta: number) {
    if (isolated || !selected || selectedIndex < 0 || !filtered.length) return;
    const next = filtered[(selectedIndex + delta + filtered.length) % filtered.length];
    setWaking(false);
    setOpenId(next.id);
    writeHash(category, next.id);
  }
  function onDialogKey(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    stepItem(event.key === 'ArrowLeft' ? -1 : 1);
  }

  // Space the hanging prints across the results so alternate takes don't repeat in a row.
  const samples = Math.min(5, shown.length);
  const highlights = Array.from({length:samples},(_,i)=>shown[Math.floor(i*shown.length/samples)]);
  const masthead = (
    <div className="salon-title">
      <div>
        <em>Illustrations</em>
        <h1>{t('galleryTitle')}</h1>
        <div className="salon-links">
          <a href="#archive"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 8h18v13H3zM5 5h14M7 2h10M9 12h6"/></svg>{t('archive')}<span aria-hidden="true">↗</span></a>
          <a href="#workshop">{t('workshop')} <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      {!gated && shown.length>0 && <div className="contact-strip">
        {highlights.map(item=><button key={item.id} aria-label={item.title} aria-haspopup="dialog" onClick={()=>openItem(item)}>
          <img alt="" src={photoUrl(item.thumb)}/>
        </button>)}
      </div>}
    </div>
  );

  if (blocked) {
    return (
      <div className="gallery-page gallery-page--guarded">
        {masthead}
        <div className="gallery-shield">
          <p className="gallery-kicker"><span>{t('protect')}</span></p>
          <h2>{t('galleryGuardTitle')}</h2>
          <p>{t('galleryGuardBody')}</p>
          <button type="button" onClick={() => setRevealed(true)}>{t('galleryGuardReveal')} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    );
  }

  return (
    <div className="gallery-page">
      {!isolated && <>{masthead}

      <div className="gallery-toolbar">
        <div className="gallery-search">
          <i aria-hidden="true" />
          <input type="search" value={query} onChange={event => changeQuery(event.target.value)} aria-label={t('gallerySearch')}
            placeholder={t('gallerySearch')} autoComplete="off" spellCheck={false} />
          {query && <button type="button" aria-label={t('clear')} onClick={() => changeQuery('')}>×</button>}
        </div>
        <p className="gallery-count" aria-live="polite"><b>{filtered.length}</b> / {availableItems.length}</p>
      </div>

      <div className="gallery-cats" role="group" aria-label={t('evidenceCategory')}>
        {(favourites.includes(category)?favourites:[...favourites.slice(0,3),category]).map(id=>
          <button key={id} type="button" aria-pressed={category===id} onClick={()=>pickCategory(id)}>
            {categoryLabel(id)}<sup>{id==='all'?availableItems.length:categoryCount.get(id)}</sup>
          </button>)}
        <Chooser t={t} kind="gallery" className="gallery-browse" title={t('sectionsArt')} label={t('sectionsArt')}
          trigger={<span>{t('sectionsArt')}</span>}>
          {close=><>
            <div className="gallery-shelves">
              {availableCategories.map(({id})=><button type="button" key={id} aria-pressed={category===id}
                onClick={()=>{close();pickCategory(id);}}>
                <img data-collection={id} src={photoUrl(covers.get(id)!.thumb)} loading="lazy" alt=""/>
                <span>{categoryLabel(id)}</span><small>{categoryCount.get(id)}</small>
              </button>)}
            </div>
            {missingCount>0&&<p className="gallery-missing">{missingCount} {t('galleryMissing')}</p>}
          </>}
        </Chooser>
      </div>

      {filtered.length ? (
        <>
          <div key={category} className="gallery-masonry">
            {shown.map((item, i) => <button type="button" key={item.id} className="gallery-card"
              style={{ '--i': Math.min(i, 26) } as CSSProperties}
              aria-haspopup="dialog" aria-label={item.title + ' · ' + categoryLabel(item.category)}
              onClick={() => openItem(item)}>
              <span className="gallery-frame" style={{ aspectRatio: String(Math.max(.64, Math.min(1.9, item.w / item.h))) }}>
                <img src={photoUrl(item.thumb)} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="gallery-copy">
                <strong>{item.title}</strong>
                <small>{categoryLabel(item.category)} · {item.w} × {item.h}</small>
              </span>
            </button>)}
          </div>
          {shown.length < filtered.length && <div className="gallery-loadmore">
            <button type="button" onClick={() => setLimit(current => current + PAGE)}>
              {t('galleryMore')} <span>{shown.length} / {filtered.length} ↓</span>
            </button>
          </div>}
        </>
      ) : (
        <div className="gallery-empty">
          <span aria-hidden="true">◇</span>
          <p>{t('galleryEmpty')}</p>
          <button type="button" onClick={clearFilters}>{t('clear')}</button>
        </div>
      )}

      </>}
      <dialog ref={dialog} className="gallery-dialog" data-wake={waking ? opening ? 'opening' : 'closed' : undefined} aria-labelledby="gallery-open-title"
        onCancel={event => { event.preventDefault(); closeItem(); }}
        onClick={event => { if (event.target === event.currentTarget) closeItem(); }} onKeyDown={onDialogKey}>
        {selected && <div className="gallery-viewer">
          <div className="gallery-viewer-top">
            <p className="gallery-overline">{categoryLabel(selected.category)} · {String(selectedIndex < 0 ? 0 : selectedIndex + 1).padStart(3, '0')} / {String(filtered.length).padStart(3, '0')}</p>
            <button type="button" className="gallery-close" aria-label={t('close')} onClick={closeItem}>×</button>
          </div>
          <div className="gallery-viewer-stage">
            <img ref={print} key={selected.id} src={photoUrl(selected.file)} alt={selected.title} />
            {selected.id==='Profile_Noah' && <NoahTide/>}
          </div>
          <div className="gallery-viewer-bar">
            <div className="gallery-viewer-title">
              <h2 id="gallery-open-title">{selected.title}</h2>
              <p>{selected.id}{!isolated && selected.original && <>　<a className="raw-original" href={'#archive/images/'+encodeURIComponent(selected.original)}>{t('archive')} ↗</a></>}</p>
            </div>
            <dl className="gallery-meta">
              <div><dt>{t('galleryDimensions')}</dt><dd>{selected.w} × {selected.h}</dd></div>
              {selected.original && <div><dt>{t('galleryOriginal')}</dt><dd>{selected.original}</dd></div>}
            </dl>
            <a className="gallery-download" href={photoUrl(selected.file)} download={selected.id + '.webp'}>{t('galleryDownload')} ↓</a>
          </div>
          {!isolated && <div className="gallery-viewer-nav">
            <button type="button" onClick={() => stepItem(-1)}>← {t('prev')}</button>
            <span>{t('gallery')} · {categoryLabel(selected.category)}</span>
            <button type="button" onClick={() => stepItem(1)}>{t('next')} →</button>
          </div>}
        </div>}
      </dialog>
    </div>
  );
}
