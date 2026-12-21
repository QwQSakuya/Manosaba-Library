import { dismiss } from '../../components/dismiss';
import {Cross} from '../../components/Chooser';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Translate, Locale } from '../../i18n/interface';
import type { Preferences } from '../../components/preferences';
import type { TheatreState } from '../theatre/useTheatre';
import {
  type Note, type Backup, checkBackup, backupCounts, backupFilename, createNote, hasRecovery, legacyTheme,
  loadNotes, makeBackup, normalizeSearch, recoverLast, changeNote, NoteConflict, watchLibrary, writeBackup,
} from './personal-store';
import './personal.css';

type Tab = 'saved' | 'notes' | 'backup';
const tabs: Tab[] = ['saved', 'notes', 'backup'];
type Draft = { original: Note | null; title: string; body: string; target: string };

function tabFromHash(): Tab {
  const value = window.location.hash.replace(/^#library\/?/, '').split('/')[0];
  return value === 'notes' || value === 'backup' ? value : 'saved';
}
function readFlash() {
  try { const value = sessionStorage.getItem('manosaba.library.flash'); sessionStorage.removeItem('manosaba.library.flash'); return value ?? ''; } catch { return ''; }
}

export default function Personal({ t, locale, prefs, update, theatre, showScenes }: {
  showScenes:()=>void;
  t: Translate; locale: Locale; prefs: Preferences; update: (p: Partial<Preferences>) => void; theatre: TheatreState;
}) {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteQuery, setNoteQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [noteError, setNoteError] = useState('');
  const [candidate, setCandidate] = useState<Backup | null>(null);
  const [backupError, setBackupError] = useState('');
  const [recovery,setRecovery] = useState(false);
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    function refresh() {
      void Promise.all([loadNotes(),hasRecovery()]).then(([items,available])=>{
        if(active){setNotes(items);setRecovery(available);}
      }).catch(()=>{if(active)setNoteError(t('myLibStoreFailed'));});
    }
    const stop = watchLibrary('notes',refresh);
    refresh();
    return ()=>{active=false;stop();};
  }, [locale]);
  const [flash, setFlash] = useState(readFlash);
  const [legacy, setLegacy] = useState<'light' | 'dark' | null>(() => { try { return legacyTheme(); } catch { return null; } });
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setTab(tabFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  function chooseTab(next: Tab) {
    setTab(next);
    window.history.replaceState(null, '', '#library' + (next === 'saved' ? '' : '/' + next));
  }
  function tabKeys(event: ReactKeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    let index = tabs.indexOf(tab);
    if (event.key === 'ArrowLeft') index = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
    else if (event.key === 'Home') index = 0;
    else index = tabs.length - 1;
    chooseTab(tabs[index]);
    document.getElementById('personal-tab-' + tabs[index])?.focus();
  }
  function openScene(id: string) {
    theatre.choose('saved', id);
    window.location.hash = 'theatre';
  }

  const sortedNotes = useMemo(() => [...notes].sort((a, b) => b.updatedAt - a.updatedAt), [notes]);
  const visibleNotes = useMemo(() => {
    const query = normalizeSearch(noteQuery.trim());
    return sortedNotes.filter(note => !query || normalizeSearch(note.title + ' ' + note.body).includes(query));
  }, [sortedNotes, noteQuery]);
  const saved = theatre.library.saved;
  const date = (value: number) => new Date(value).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });

  function beginNew() { setNoteError(''); setDraft({ original: null, title: '', body: '', target: '' }); }
  function beginEdit(note: Note) {
    setNoteError(''); setDraft({ original: note, title: note.title, body: note.body, target: note.target });
    requestAnimationFrame(() => document.getElementById('personal-note-form')?.scrollIntoView({ block: 'center' }));
  }
  async function commitNote(original:Note|null,next:Note|null) {
    if (busy) return;
    setBusy(true);
    try {
      await changeNote(original,next);
      if (next || draft?.original?.id === original?.id) setDraft(null);
      setNoteError('');
      setNotes(await loadNotes());
    } catch(error) {
      setNoteError(t(error instanceof NoteConflict?'myLibNoteConflict':'myLibStoreFailed'));
    } finally { setBusy(false); }
  }
  function submitNote() {
    if (!draft || (!draft.title.trim() && !draft.body.trim())) { setNoteError(t('myLibNoteNeed')); return; }
    void commitNote(draft.original,createNote(draft.title,draft.body,draft.target));
  }
  function deleteNote(note: Note) {
    if (window.confirm(t('myLibDeleteConfirm'))) void commitNote(note,null);
  }

  async function exportBackup() {
    setBackupError('');
    try {
      const body = JSON.stringify(await makeBackup(), null, 2);
      const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = backupFilename(); document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch { setBackupError(t('myLibStoreFailed')); }
  }
  async function readBackupFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setBackupError(''); setCandidate(null);
    try {
      const result = checkBackup(await file.text());
      if (!result.ok) { setBackupError(t(result.reason === 'json' ? 'myLibInvalidJson' : result.reason === 'version' ? 'myLibInvalidVersion' : 'myLibInvalidShape')); return; }
      setCandidate(result.backup);
    } catch { setBackupError(t('myLibInvalidJson')); }
  }
  async function applyBackup(action: 'imported'|'recovered') {
    if (busy || (action==='imported'&&!candidate)) return;
    setBusy(true);
    try {
      const success = action==='imported' ? await writeBackup(candidate!) : await recoverLast();
      if (!success) { setBackupError(t('myLibInvalidShape')); setBusy(false); return; }
    } catch { setBackupError(t('myLibStoreFailed')); setBusy(false); return; }
    setCandidate(null);
    try { sessionStorage.setItem('manosaba.library.flash', action); } catch { /* Optional feedback only */ }
    window.location.reload();
  }
  function applyLegacy() {
    if (!legacy) return; update({ theme: legacy }); setLegacy(null); setFlash('legacy');
  }

  return (
    <div className="personal-page">
      <div className="private-title">
        <div><em>Ex libris</em><h1>{t('myLibrary')}</h1></div>
        <p>{t('myLibIntro')}</p>
      </div>

      <div className="personal-facts">
        <div><small>{t('myLibSaved')}</small><strong>{saved.length}</strong></div>
        <div><small>{t('myLibNotes')}</small><strong>{notes.length}</strong></div>
        <div><small>{t('myLibProgress')}</small><strong>{prefs.progress}<span> / 12</span></strong></div>
        <p><i aria-hidden="true">◇</i> {t('myLibLocalOnly')}</p>
      </div>

      <div className="personal-tabs" role="tablist" aria-label={t('myLibrary')} onKeyDown={tabKeys}>
        {tabs.map(key => <button key={key} role="tab" id={'personal-tab-' + key} aria-selected={tab === key}
          aria-controls={'personal-panel-' + key} tabIndex={tab === key ? 0 : -1} onClick={() => chooseTab(key)}>
          <span>{t(key === 'saved' ? 'myLibSaved' : key === 'notes' ? 'myLibNotes' : 'myLibBackup')}</span>
          <sup>{key === 'saved' ? saved.length : key === 'notes' ? notes.length : 'JSON'}</sup>
        </button>)}
      </div>

      {flash && <div className="personal-flash" role="status">
        {t(flash === 'imported' ? 'myLibImported' : flash === 'recovered' ? 'myLibRecovered' : 'myLibLegacyDone')}
        <button type="button" aria-label={t('clear')} onClick={() => setFlash('')}>×</button>
      </div>}

      {tab === 'saved' && <div className="personal-panel" role="tabpanel" id="personal-panel-saved" aria-labelledby="personal-tab-saved">
        <div className="personal-panel-head"><div><h2>{t('myLibSaved')}</h2><p>{t('myLibSavedIntro')}</p></div>
          <span>{saved.length} / {t('myLibSaved')}</span></div>
        {!saved.length ? <div className="personal-empty">
          <button className="blank-album" onClick={showScenes} aria-label={t('collection')}>
            {theatre.library.featured.slice(1,4).map(scene=><img key={scene.id} src={scene.thumb} alt=""/>)}
          </button>
          <p>{t('emptyList')}</p><button onClick={showScenes}>{t('collection')} →</button>
        </div> : <ol className="personal-saved">
          {saved.map((scene, index) => <li className="personal-card" key={scene.id}>
            <button type="button" className="personal-card-open" onClick={() => openScene(scene.id)} aria-label={t('myLibOpen') + ' · ' + scene.names[locale]}>
              <img src={scene.thumb} alt="" loading="lazy" /><span className="personal-card-no">{String(index + 1).padStart(2, '0')}</span>
              <span className="personal-card-cat">{scene.category}</span>
            </button>
            <div className="personal-card-body">
              <h3>{scene.names[locale]}</h3><p>{scene.id}</p>
              <div className="personal-card-actions">
                <button type="button" onClick={() => openScene(scene.id)}>{t('myLibOpen')} →</button>
                <span className="personal-card-move">
                  <button type="button" disabled={index === 0} onClick={() => theatre.shift(scene.id, -1)} aria-label={t('myLibUp')}>↑</button>
                  <button type="button" disabled={index === saved.length - 1} onClick={() => theatre.shift(scene.id, 1)} aria-label={t('myLibDown')}>↓</button>
                </span>
                <button type="button" className="personal-remove" onClick={() => theatre.toggle(scene.id)}>{t('myLibRemove')}</button>
              </div>
            </div>
          </li>)}
        </ol>}
      </div>}

      {tab === 'notes' && <div className="personal-panel" role="tabpanel" id="personal-panel-notes" aria-labelledby="personal-tab-notes">
        <div className="personal-panel-head"><div><h2>{t('myLibNotes')}</h2><p>{t('myLibNotesIntro')}</p></div>
          <button type="button" className="personal-new" disabled={busy} onClick={beginNew}>{t('myLibNewNote')} <span aria-hidden="true">＋</span></button></div>

        {!draft && noteError && <p className="personal-error" role="alert">{noteError}</p>}
        {draft && <form className="personal-note-form" id="personal-note-form" onSubmit={event => { event.preventDefault(); submitNote(); }}>
          <div className="personal-form-head"><span>{draft.original ? t('myLibEdit') : t('myLibNewNote')}</span>
            <button type="button" aria-label={t('myLibCancel')} onClick={e=>dismiss(e.currentTarget.closest('form'),()=>{setDraft(null);setNoteError('');})}><Cross/></button></div>
          <label><span>{t('myLibNoteTitle')}</span><input type="text" value={draft.title} maxLength={200} onChange={e => setDraft({ ...draft, title: e.target.value })} autoFocus /></label>
          <label><span>{t('myLibNoteBody')}</span><textarea value={draft.body} rows={5} maxLength={20000} onChange={e => setDraft({ ...draft, body: e.target.value })} /></label>
          {(saved.length>0||draft.target)&&<label><span>{t('myLibNoteAttach')}</span><select value={draft.target} onChange={e => setDraft({ ...draft, target: e.target.value })}>
            <option value="">{t('myLibNoAttach')}</option>
            {saved.map(scene => <option key={scene.id} value={scene.id}>{scene.names[locale]}</option>)}
            {draft.target && !saved.some(scene => scene.id === draft.target) && <option value={draft.target}>{draft.target}</option>}
          </select></label>}
          <div className="personal-form-foot"><span role="status">{noteError}</span>
            <button type="button" onClick={e=>dismiss(e.currentTarget.closest('form'),()=>{setDraft(null);setNoteError('');})}>{t('myLibCancel')}</button>
            <button type="submit" className="personal-primary" disabled={busy || (!draft.title.trim() && !draft.body.trim())}>{draft.original ? t('myLibUpdateNote') : t('myLibSaveNote')}</button></div>
        </form>}

        {notes.length>0 && <div className="personal-note-tools">
          <label className="personal-note-search"><i aria-hidden="true" /><input type="search" value={noteQuery} onChange={e => setNoteQuery(e.target.value)}
            placeholder={t('myLibSearchNotes')} aria-label={t('myLibSearchNotes')} />
            {noteQuery && <button type="button" aria-label={t('clear')} onClick={() => setNoteQuery('')}>×</button>}</label>
          <span>{visibleNotes.length} / {notes.length}</span>
        </div>}

        {!notes.length ? !draft && <div className="personal-empty">
          <svg width="126" height="90" viewBox="0 0 126 90" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M7 17Q35 7 61 24Q88 7 116 17V72Q85 63 61 81Q34 64 7 72Z M61 24V81"/>
            <path opacity=".5" d="M18 28Q34 24 51 33 M18 38Q34 34 51 43 M18 48Q34 44 51 53 M71 34Q90 24 104 28 M71 44Q91 34 104 38"/>
            <path fill="var(--paper)" d="M86 2Q90 15 103 16Q90 18 86 31Q83 18 70 16Q83 15 86 2Z"/>
          </svg>
          <p>{t('myLibNoNotes')}</p>
          <button type="button" disabled={busy} onClick={beginNew}>{t('myLibNewNote')} →</button></div>
        : !visibleNotes.length ? <div className="personal-empty"><span aria-hidden="true">◇</span><p>{t('myLibNoResults')}</p>
          <button type="button" onClick={() => setNoteQuery('')}>{t('clear')}</button></div>
        : <ul className="personal-notes">
          {visibleNotes.map(note => {
            const target = note.target ? saved.find(scene => scene.id === note.target) : undefined;
            return <li className="personal-note" key={note.id}>
              <div className="personal-note-top"><time>{date(note.updatedAt)}</time>
                <div><button type="button" disabled={busy} onClick={() => beginEdit(note)}>{t('myLibEdit')}</button>
                  <button type="button" disabled={busy} onClick={() => deleteNote(note)}>{t('myLibDelete')}</button></div></div>
              {note.title && <h3>{note.title}</h3>}<p className="personal-note-body">{note.body}</p>
              {note.target && <p className="personal-note-target">{t('myLibAttached')} · {target
                ? <button type="button" onClick={() => openScene(note.target)}>{target.names[locale]} →</button>
                : /^#story\/act0[12]\/\w+\/read\/\w+\/(timeline|scroll)(\/ja)?$/.test(note.target)
                  ? <a href={note.target}>{t('read')}　⟶</a>
                  : <span>{note.target}</span>}</p>}
            </li>;
          })}
        </ul>}
      </div>}

      {tab === 'backup' && <div className="personal-panel" role="tabpanel" id="personal-panel-backup" aria-labelledby="personal-tab-backup">
        <div className="personal-panel-head"><div><h2>{t('myLibBackup')}</h2><p>{t('myLibBackupIntro')}</p></div></div>
        <div className="personal-backup-grid">
          <div className="personal-backup-card">
            <span className="personal-backup-no">01</span><h3>{t('myLibExport')}</h3>
            <p>{t('myLibExportNote')}</p>
            <button type="button" className="personal-primary" onClick={exportBackup}>{t('myLibExport')} ↓</button>
          </div>
          <div className="personal-backup-card">
            <span className="personal-backup-no">02</span><h3>{t('myLibImport')}</h3>
            <p>{t('myLibImportHint')}</p>
            <label className="personal-upload">{t('myLibImport')} <span aria-hidden="true">↑</span>
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={readBackupFile} aria-label={t('myLibImport')} />
            </label>
          </div>
        </div>
        {backupError && <p className="personal-error" role="alert">{backupError}</p>}
        {candidate && <div className="personal-preview">
          <div><small>{t('myLibPreview')}</small><p>{t('myLibBackupFrom')} {candidate.exportedAt.slice(0, 10)}</p></div>
          <div className="personal-preview-counts"><span>{t('myLibSaved')} <b>{backupCounts(candidate).saved}</b></span>
            <span>{t('myLibNotes')} <b>{backupCounts(candidate).notes}</b></span><span>{t('myLibProgress')} <b>{backupCounts(candidate).progress} / 12</b></span></div>
          <p>{t('myLibApplyWarn')}</p>
          <div><button type="button" onClick={e=>dismiss(e.currentTarget.closest('.personal-preview'),()=>setCandidate(null))}>{t('myLibCancel')}</button>
            <button type="button" className="personal-primary" disabled={busy} onClick={()=>applyBackup('imported')}>{t('myLibApply')}</button></div>
        </div>}
        {recovery && <div className="personal-recovery"><h3>{t('myLibRecovery')}</h3><p>{t('myLibRecoveryHint')}</p>
          <button type="button" disabled={busy} onClick={()=>applyBackup('recovered')}>{t('myLibRestore')} ↺</button></div>}
        {legacy && <div className="personal-legacy"><h3>{t('myLibLegacy')}</h3><p>{t('myLibLegacyText')}</p>
          <button type="button" onClick={applyLegacy}>{t('myLibUseLegacy')}</button></div>}
        <p className="personal-store-note">{t('myLibStoreNote')}</p>
      </div>}
    </div>
  );
}
