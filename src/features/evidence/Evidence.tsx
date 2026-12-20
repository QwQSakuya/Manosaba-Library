import { dismiss } from '../../components/dismiss';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Translate } from '../../i18n/interface';
import { evidenceRecords, evidenceById, evidenceCode, evidenceUnlock, type Evidence as EvidenceEntry } from './evidence-data';
import './evidence.css';

const sprites = import.meta.glob<string>('../../../assets/cg/evidence/*.webp', {
  eager: true, query: '?url&no-inline', import: 'default',
});
const thumbs = import.meta.glob<string>('../../../assets/cg/evidence/thumbs/*.webp', {
  eager: true, query: '?url&no-inline', import: 'default',
});
const unavailableNodes = new Set(['A1C1PreTrial']);

function spriteUrl(map: Record<string, string>, folder: string, sprite: string) {
  const url = map['../../../assets/cg/evidence/' + folder + sprite];
  if (!url) throw new Error('Missing evidence image: ' + sprite);
  return url;
}
function tokenize(value: string) {
  return value.trim().toLowerCase().split(/\s+/).filter(Boolean);
}
function haystack(entry: EvidenceEntry) {
  return [entry.nameZh, entry.name, entry.id, entry.category, entry.description, ...entry.relatedNodes].join('\n').toLowerCase();
}
function readHashEvidence(): string | null {
  if (typeof window === 'undefined') return null;
  const match = /^#evidence\/(.+)$/.exec(window.location.hash);
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]);
    return evidenceById.has(id) ? id : null;
  } catch {
    return null;
  }
}
function writeEvidenceHash(id: string | null) {
  if (typeof window === 'undefined' || !window.location.hash.startsWith('#evidence')) return;
  window.history.replaceState(null, '', id ? '#evidence/' + encodeURIComponent(id) : '#evidence');
}
function storyHref(entry: EvidenceEntry, node: string) {
  return '#story/' + (entry.act === 2 ? 'act02' : 'act01') + '/' + encodeURIComponent(node) + '/timeline';
}

export default function Evidence({ t, protect, progress }: { t: Translate; protect: boolean; progress: number }) {
  const base = useMemo(
    () => evidenceRecords.filter(entry => !protect || evidenceUnlock(entry) <= progress),
    [protect, progress],
  );
  const allowed = useMemo(() => new Set(base.map(entry => entry.id)), [base]);
  const initial = (() => {
    const id = readHashEvidence();
    return id && allowed.has(id) ? id : null;
  })();

  const [selectedId, setSelectedId] = useState<string | null>(initial);
  const [open, setOpen] = useState(Boolean(initial));
  const [query, setQuery] = useState('');
  const [act, setAct] = useState<'all' | 0 | 1 | 2>('all');
  const [chapter, setChapter] = useState<'all' | number>('all');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!window.location.hash.startsWith('#evidence')) return;
    if (window.location.hash.startsWith('#evidence/') && !selectedId) writeEvidenceHash(null);
    const sync = () => {
      const id = readHashEvidence();
      const next = id && allowed.has(id) ? id : null;
      setSelectedId(next);
      setOpen(Boolean(next));
      if (window.location.hash.startsWith('#evidence/') && !next) writeEvidenceHash(null);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
    // The initial hash is enough for the mount; subsequent navigation from our own UI writes the hash directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open, selectedId]);

  const tokens = useMemo(() => tokenize(query), [query]);
  const afterQuery = useMemo(
    () => base.filter(entry => tokens.every(token => haystack(entry).includes(token))),
    [base, tokens],
  );
  const actCounts = useMemo(() => ({
    all: afterQuery.length,
    0: afterQuery.filter(entry => entry.act === 0).length,
    1: afterQuery.filter(entry => entry.act === 1).length,
    2: afterQuery.filter(entry => entry.act === 2).length,
  }), [afterQuery]);
  const chapterPool = useMemo(
    () => afterQuery.filter(entry => act === 'all' || entry.act === act),
    [afterQuery, act],
  );
  const chapterValues = [...new Set(chapterPool.map(entry => entry.chapter))].sort((a, b) => a - b);
  const chapterCounts = chapterValues.map(value => ({ value, count: chapterPool.filter(entry => entry.chapter === value).length }));
  const filtered = useMemo(() => {
    const list = chapter === 'all' ? chapterPool : chapterPool.filter(entry => entry.chapter === chapter);
    return [...list].sort((a, b) => (a.act - b.act) || (a.chapter - b.chapter) || (a.scene - b.scene) || a.id.localeCompare(b.id));
  }, [chapterPool, chapter]);

  const selected = selectedId ? evidenceById.get(selectedId) ?? null : null;
  const selectedIndex = selected ? filtered.findIndex(entry => entry.id === selected.id) : -1;
  const lockedCount = evidenceRecords.length - base.length;

  function goAct(next: 'all' | 0 | 1 | 2) {
    setAct(next);
    setChapter('all');
  }
  function clearFilters() {
    setQuery('');
    setAct('all');
    setChapter('all');
  }
  function openEvidence(entry: EvidenceEntry) {
    setSelectedId(entry.id);
    setOpen(true);
    writeEvidenceHash(entry.id);
  }
  function closeEvidence() {
    dismiss(dialog.current,()=>{
      setOpen(false);
      writeEvidenceHash(null);
    });
  }
  function stepEvidence(delta: number) {
    if (!selected || selectedIndex < 0 || !filtered.length) return;
    const next = filtered[(selectedIndex + delta + filtered.length) % filtered.length];
    setSelectedId(next.id);
    writeEvidenceHash(next.id);
  }
  function onDialogKey(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    stepEvidence(event.key === 'ArrowLeft' ? -1 : 1);
  }
  function actLabel(value: 0 | 1 | 2) {
    return value === 0 ? t('evidencePrologue') : value === 1 ? t('evidenceAct1') : t('evidenceAct2');
  }
  function chapterLabel(value: number) {
    return value === 0 ? t('evidencePrologue') : t('chapter') + ' ' + value;
  }
  function detailChapter(entry: EvidenceEntry) {
    return entry.act === 0 ? '—' : String(entry.chapter);
  }

  const allActChoices: { value: 'all' | 0 | 1 | 2; label: string; count: number }[] = [
    { value: 'all', label: t('any'), count: actCounts.all },
    { value: 0, label: t('evidencePrologue'), count: actCounts[0] },
    { value: 1, label: t('evidenceAct1'), count: actCounts[1] },
    { value: 2, label: t('evidenceAct2'), count: actCounts[2] },
  ];
  const actChoices = allActChoices.filter(choice => choice.value === 'all' || choice.count > 0);

  return (
    <div className="evidence-page">
      <div className="cabinet-title">
        <div>
          <em>Exhibits</em>
          <h1>{t('evidence')}</h1>
          <p>{t('evidenceIntro')}</p>
        </div>
        <div className="exhibit-tray">
          {filtered.filter((_,i)=>i % Math.max(1,Math.floor(filtered.length/3))===0).slice(0,3)
            .map(entry=><button key={entry.id} onClick={()=>openEvidence(entry)} aria-label={entry.nameZh} aria-haspopup="dialog">
              <img src={spriteUrl(thumbs,'thumbs/',entry.sprite)} alt=""/>
            </button>)}
        </div>
      </div>

      <div className="evidence-toolbar">
        <div className="evidence-search">
          <i aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={t('evidenceSearch')}
            placeholder={t('evidenceSearch')} autoComplete="off" spellCheck={false} />
          {query && <button type="button" aria-label={t('clear')} onClick={() => setQuery('')}>×</button>}
        </div>
        <div className="evidence-act-tabs" role="group" aria-label={t('evidenceActWord')}>
          {actChoices.map(choice => <button type="button" key={String(choice.value)} aria-pressed={act === choice.value}
            onClick={() => goAct(choice.value)}>
            {choice.label}<sup>{choice.count}</sup>
          </button>)}
        </div>
      </div>

      <div className="evidence-filterline">
        <div className="evidence-chapter-tabs" role="group" aria-label={t('chapter')}>
          <button type="button" aria-pressed={chapter === 'all'} onClick={() => setChapter('all')}>
            {t('any')}<sup>{chapterPool.length}</sup>
          </button>
          {chapterCounts.map(item => <button type="button" key={item.value} aria-pressed={chapter === item.value}
            onClick={() => setChapter(item.value)}>
            {chapterLabel(item.value)}<sup>{item.count}</sup>
          </button>)}
        </div>
        <p className="evidence-count" aria-live="polite">
          <b>{filtered.length}</b> / {base.length}
          {protect && <span className="evidence-protected">{t('evidenceProtected')}{lockedCount > 0 && <> · {lockedCount} {t('evidenceLocked')}</>}</span>}
        </p>
      </div>

      {filtered.length ? (
        <div className="evidence-grid">
          {filtered.map((entry, i) => <button type="button" key={entry.id} className="evidence-card"
            style={{ '--i': Math.min(i, 24) } as CSSProperties}
            aria-haspopup="dialog" aria-label={entry.nameZh + ' · ' + evidenceCode(entry)}
            onClick={() => openEvidence(entry)}>
            <span className="evidence-print">
              <img src={spriteUrl(thumbs, 'thumbs/', entry.sprite)} alt="" loading="lazy" decoding="async" />
              <span className="evidence-print-code">{evidenceCode(entry)}</span>
            </span>
            <span className="evidence-card-copy">
              <strong>{entry.nameZh}</strong>
              <small>{chapterLabel(entry.chapter)}{entry.act ? ' · ' + actLabel(entry.act as 1 | 2) : ''}</small>
            </span>
          </button>)}
        </div>
      ) : (
        <div className="evidence-empty">
          <span aria-hidden="true">◇</span>
          <p>{t('evidenceEmpty')}</p>
          <button type="button" onClick={clearFilters}>{t('clear')}</button>
        </div>
      )}

      <dialog ref={dialog} className="evidence-dialog" aria-labelledby="evidence-name"
        onCancel={event => { event.preventDefault(); closeEvidence(); }}
        onClick={event => { if (event.target === event.currentTarget) closeEvidence(); }} onKeyDown={onDialogKey}>
        {selected && <div className="evidence-sheet">
          <div className="evidence-photo">
            <span className="evidence-photo-code">{evidenceCode(selected)}</span>
            <img key={selected.id} src={spriteUrl(sprites, '', selected.sprite)} alt={selected.nameZh} />
          </div>
          <div className="evidence-file">
            <div className="evidence-file-top">
              <p className="evidence-overline">EXHIBIT · {String(selectedIndex < 0 ? 0 : selectedIndex + 1).padStart(3, '0')} / {String(filtered.length).padStart(3, '0')}</p>
              <button type="button" className="evidence-close" aria-label={t('close')} onClick={closeEvidence}>×</button>
            </div>
            <h2 id="evidence-name" lang="zh-Hans">{selected.nameZh}</h2>
            <p className="evidence-id" lang="en">{selected.id} · {selected.category}</p>
            <p className="evidence-desc" lang="zh-Hans">{selected.description.trim() || t('evidenceNoDescription')}</p>
            <dl className="evidence-meta">
              <div><dt>{t('evidenceActWord')}</dt><dd>{selected.act === 0 ? t('evidencePrologue') : actLabel(selected.act as 1 | 2)}</dd></div>
              <div><dt>{t('chapter')}</dt><dd>{detailChapter(selected)}</dd></div>
              <div><dt>{t('evidenceScene')}</dt><dd>{selected.scene}</dd></div>
              <div><dt>{t('evidenceCategory')}</dt><dd>{selected.category}</dd></div>
            </dl>
            <div className="evidence-related">
              <h3>{t('evidenceRelated')}</h3>
              {selected.relatedNodes.length ? (
                <div className="evidence-nodes">
                  {selected.relatedNodes.map(node => unavailableNodes.has(node)
                    ? <span className="evidence-node is-unavailable" key={node}>{node}</span>
                    : <a className="evidence-node" key={node} href={storyHref(selected, node)}>{node}<span aria-hidden="true">→</span></a>)}
                </div>
              ) : <p className="evidence-none">{t('evidenceNoRelated')}</p>}
            </div>
            {filtered.length > 1 && <div className="evidence-pager">
              <button type="button" onClick={() => stepEvidence(-1)}><small>{t('prev')}</small><span>← {filtered[(selectedIndex - 1 + filtered.length) % filtered.length].nameZh}</span></button>
              <button type="button" onClick={() => stepEvidence(1)}><small>{t('next')}</small><span>{filtered[(selectedIndex + 1) % filtered.length].nameZh} →</span></button>
            </div>}
          </div>
        </div>}
      </dialog>
    </div>
  );
}
