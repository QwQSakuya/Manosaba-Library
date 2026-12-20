import { openDB, type DBSchema, type IDBPTransaction } from 'idb';
import type { Preferences } from '../../components/preferences';
import type { Reel } from '../theatre/reel';

const validLocales = ['zh-Hans', 'zh-Hant', 'ja', 'en'];
const validGroups = ['featured', 'all', 'background', 'stills', 'kari', 'ending', 'saved'];
function isLocale(value: unknown): value is Preferences['locale'] { return typeof value === 'string' && validLocales.includes(value); }
function restoreReelValue(value: unknown): Reel {
  const r = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    group: validGroups.includes(r.group as string) ? r.group as Reel['group'] : 'featured',
    selected: typeof r.selected === 'string' ? r.selected : '',
    saved: Array.isArray(r.saved) ? [...new Set<string>(r.saved.filter((id: unknown): id is string => typeof id === 'string'))] : [],
    temporary: typeof r.temporary === 'string' ? r.temporary : '',
  };
}

export const STORAGE = {
  prefs: 'manosaba.ui.v2', theatre: 'manosaba.theatre.v2', audio: 'manosaba.audio.v1',
  notes: 'manosaba.library.v1', recovery: 'manosaba.library.recovery.v1',
} as const;

export type Note = { id: string; title: string; body: string; target: string; createdAt: number; updatedAt: number };
export type NoteStore = { version: 1; notes: Note[] };
export type AudioLevels = { voice: number; music: number; ambient: number; effects: number };
export type Backup = {
  app: 'manosaba-library'; version: 1; exportedAt: string;
  preferences: Preferences; theatre: Reel; audio: AudioLevels | null; notes: NoteStore;
};

const defaultPrefs: Preferences = { locale: 'zh-Hans', theme: 'dark', mode: 'full', motion: true, protect: true, progress: 0 };
const defaultAudio: AudioLevels = { voice: 0.9, music: 0.45, ambient: 0.45, effects: 0.7 };

function parse(raw: string | null): unknown {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
function time(value: unknown) { return typeof value === 'number' && Number.isFinite(value) ? value : Date.now(); }
function noteId() {
  try { if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID(); } catch { /* fallback */ }
  return 'note-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function normalizeNotes(value: unknown): Note[] {
  const list = Array.isArray(value) ? value : (value && typeof value === 'object' && Array.isArray((value as { notes?: unknown }).notes) ? (value as { notes: unknown[] }).notes : []);
  const seen = new Set<string>();
  return list.flatMap((entry): Note[] => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Partial<Note>;
    const body = typeof item.body === 'string' ? item.body.slice(0, 20000) : '';
    const title = typeof item.title === 'string' ? item.title.slice(0, 200) : '';
    if (!body.trim() && !title.trim()) return [];
    let id = typeof item.id === 'string' && item.id ? item.id : noteId();
    while (seen.has(id)) id = noteId();
    seen.add(id);
    return [{ id, title, body, target: typeof item.target === 'string' ? item.target : '', createdAt: time(item.createdAt), updatedAt: time(item.updatedAt) }];
  });
}
export function createNote(title: string, body: string, target = ''): Note {
  const now = Date.now();
  return { id: noteId(), title: title.trim().slice(0, 200), body: body.slice(0, 20000).trim(), target, createdAt: now, updatedAt: now };
}

function legacyPreferences(): Preferences {
  const value = parse(localStorage.getItem(STORAGE.prefs));
  const p = value && typeof value === 'object' ? value as Partial<Preferences> : {};
  return {
    locale: p.locale && isLocale(p.locale) ? p.locale : defaultPrefs.locale,
    theme: p.theme === 'light' ? 'light' : 'dark',
    mode: p.mode === 'fast' ? 'fast' : 'full',
    motion: p.motion !== false, protect: p.protect !== false,
    progress: Number.isInteger(p.progress) && p.progress! >= 0 && p.progress! <= 12 ? p.progress! : 0,
  };
}
function legacyReel(): Reel { return restoreReelValue(parse(localStorage.getItem(STORAGE.theatre))); }
function legacyAudio(): AudioLevels | null {
  const value = parse(localStorage.getItem(STORAGE.audio));
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<AudioLevels>;
  return {
    voice: typeof v.voice === 'number' && v.voice >= 0 && v.voice <= 1 ? v.voice : defaultAudio.voice,
    music: typeof v.music === 'number' && v.music >= 0 && v.music <= 1 ? v.music : defaultAudio.music,
    ambient: typeof v.ambient === 'number' && v.ambient >= 0 && v.ambient <= 1 ? v.ambient : defaultAudio.ambient,
    effects: typeof v.effects === 'number' && v.effects >= 0 && v.effects <= 1 ? v.effects : defaultAudio.effects,
  };
}
export type BackupCheck = { ok: true; backup: Backup } | { ok: false; reason: 'json' | 'shape' | 'version' };
export function checkBackup(text: string): BackupCheck {
  const value = parse(text);
  if (!value) return { ok: false, reason: 'json' };
  if (!value || typeof value !== 'object') return { ok: false, reason: 'shape' };
  const b = value as Partial<Backup>;
  if (b.app !== 'manosaba-library' || typeof b.exportedAt !== 'string' || !b.preferences || typeof b.preferences !== 'object' || !b.theatre || typeof b.theatre !== 'object' || !b.notes || typeof b.notes !== 'object') return { ok: false, reason: 'shape' };
  if (b.version !== 1) return { ok: false, reason: 'version' };
  if (Array.isArray(b.preferences) || Array.isArray(b.theatre) ||
      (!Array.isArray(b.notes) && !Array.isArray(b.notes.notes))) return { ok:false, reason:'shape' };
  const p = b.preferences as Partial<Preferences>;
  const safePrefs: Preferences = {
    locale: p.locale && isLocale(p.locale) ? p.locale : defaultPrefs.locale,
    theme: p.theme === 'light' ? 'light' : 'dark', mode: p.mode === 'fast' ? 'fast' : 'full',
    motion: p.motion !== false, protect: p.protect !== false,
    progress: Number.isInteger(p.progress) && p.progress! >= 0 && p.progress! <= 12 ? p.progress! : 0,
  };
  const reel = restoreReelValue(b.theatre);
  const notes = normalizeNotes(b.notes);
  if (notes.length !== (Array.isArray(b.notes) ? b.notes.length : b.notes.notes.length)) return { ok:false, reason:'shape' };
  const a = b.audio && typeof b.audio === 'object' ? b.audio as Partial<AudioLevels> : null;
  const audio = a ? {
    voice: typeof a.voice === 'number' && a.voice >= 0 && a.voice <= 1 ? a.voice : defaultAudio.voice,
    music: typeof a.music === 'number' && a.music >= 0 && a.music <= 1 ? a.music : defaultAudio.music,
    ambient: typeof a.ambient === 'number' && a.ambient >= 0 && a.ambient <= 1 ? a.ambient : defaultAudio.ambient,
    effects: typeof a.effects === 'number' && a.effects >= 0 && a.effects <= 1 ? a.effects : defaultAudio.effects,
  } : null;
  return { ok: true, backup: { app: 'manosaba-library', version: 1, exportedAt: b.exportedAt, preferences: safePrefs, theatre: reel, audio, notes: { version: 1, notes } } };
}
export function backupCounts(backup: Backup) {
  return { saved: backup.theatre.saved.length, notes: backup.notes.notes.length, progress: backup.preferences.progress };
}
export function backupFilename(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return 'manosaba-library-' + date.getFullYear() + p(date.getMonth() + 1) + p(date.getDate()) + '-' + p(date.getHours()) + p(date.getMinutes()) + '.json';
}
type Settings = Pick<Backup, 'preferences'|'theatre'|'audio'>;
interface LibraryDB extends DBSchema {
  notes: { key: string; value: Note };
  settings: { key: keyof Settings; value: Settings[keyof Settings] };
  recovery: { key: 'previous'; value: Backup };
}
const stores = ['settings','notes','recovery'] as const;
const dbName = 'manosaba.library.v2';
function openLibrary() {
  return openDB<LibraryDB>(dbName, 1, {
    upgrade(db, _old, _next, tx) {
      // Migrate once, inside the version-change transaction. Keep the old keys intact.
      const settings = db.createObjectStore('settings');
      const notes = db.createObjectStore('notes', { keyPath: 'id' });
      const recovery = db.createObjectStore('recovery');
      try {
        const writes: Promise<unknown>[] = [
          settings.put(legacyPreferences(), 'preferences'),
          settings.put(legacyReel(), 'theatre'),
          settings.put(legacyAudio(), 'audio'),
        ];
        for (const note of normalizeNotes(parse(localStorage.getItem(STORAGE.notes)))) writes.push(notes.add(note));
        const previous = checkBackup(localStorage.getItem(STORAGE.recovery) ?? '');
        if (previous.ok) writes.push(recovery.put(previous.backup, 'previous'));
        // The open request rejects if any of these requests aborts the upgrade.
        void Promise.all([...writes, tx.done]).catch(() => {});
      } catch { tx.abort(); }
    },
  });
}
let connection: ReturnType<typeof openLibrary> | undefined;
function database() {
  return connection ??= openLibrary().catch(error => { connection = undefined; throw error; });
}

type Change = keyof Settings | 'notes' | 'all';
const channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel(dbName) : null;
function notify(change: Change) {
  // A failed notification must never turn an already committed import into a retry.
  try { channel?.postMessage(change); } catch { /* refetch on focus */ }
}
export function watchLibrary(key: Change, refresh: () => void) {
  const receive = (e: MessageEvent) => { if (e.data === key || e.data === 'all') refresh(); };
  channel?.addEventListener('message', receive);
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  return () => {
    channel?.removeEventListener('message', receive);
    window.removeEventListener('focus', refresh);
    window.removeEventListener('pageshow', refresh);
  };
}

export async function getSetting<K extends keyof Settings>(key: K) {
  return (await (await database()).get('settings',key)) as Settings[K];
}
export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await (await database()).put('settings',value,key);
  notify(key);
}
export async function loadNotes() { return (await database()).getAll('notes'); }
export class NoteConflict extends Error {}

// Only the selected ID is written. A stale edit or deletion must not overwrite a newer revision.
export async function changeNote(original: Note | null, next: Note | null) {
  if (!original && !next) throw new Error('Missing note');
  const tx = (await database()).transaction('notes', 'readwrite');
  try {
    if (original) {
      const stored = await tx.store.get(original.id);
      if (!stored || stored.updatedAt !== original.updatedAt || stored.title !== original.title ||
          stored.body !== original.body || stored.target !== original.target || stored.createdAt !== original.createdAt) {
        throw new NoteConflict();
      }
      if (next) await tx.store.put({ ...next, id:original.id, createdAt:stored.createdAt,
        updatedAt:Math.max(Date.now(),stored.updatedAt+1) });
      else await tx.store.delete(original.id);
    } else await tx.store.add(next!);
    await tx.done;
  } catch (error) {
    await tx.done.catch(() => {});
    throw error;
  }
  notify('notes');
}

type Snapshot = IDBPTransaction<LibraryDB, typeof stores, 'readonly'|'readwrite'>;
async function snapshot(tx: Snapshot): Promise<Backup> {
  const settings = tx.objectStore('settings');
  const [preferences,theatre,audio,notes] = await Promise.all([
    settings.get('preferences'),settings.get('theatre'),settings.get('audio'),tx.objectStore('notes').getAll(),
  ]);
  return { app:'manosaba-library', version:1, exportedAt:new Date().toISOString(),
    preferences:preferences as Preferences, theatre:theatre as Reel, audio:audio as AudioLevels|null,
    notes:{ version:1, notes } };
}
export async function makeBackup() { return snapshot((await database()).transaction(stores)); }
export async function hasRecovery() { return !!(await (await database()).count('recovery')); }

// Snapshot, replacement and recovery are one commit, even if a request throws synchronously.
async function replace(incoming?: Backup) {
  const tx = (await database()).transaction(stores,'readwrite');
  const recovery = tx.objectStore('recovery');
  const settings = tx.objectStore('settings');
  const notes = tx.objectStore('notes');
  try {
    const next = incoming ?? await recovery.get('previous');
    if (!next) return false;
    if (incoming) await recovery.put(await snapshot(tx),'previous');
    else await recovery.delete('previous');
    await settings.put(next.preferences,'preferences');
    await settings.put(next.theatre,'theatre');
    await settings.put(next.audio,'audio');
    await notes.clear();
    for (const note of next.notes.notes) await notes.add(note);
    await tx.done;
  } catch(error) {
    try { tx.abort(); } catch { /* transaction already aborted */ }
    await tx.done.catch(() => {});
    throw error;
  }
  notify('all');
  return true;
}
export function writeBackup(backup: Backup) { return replace(backup); }
export function recoverLast() { return replace(); }
export function legacyTheme() { const value = localStorage.getItem('theme'); return value === 'light' || value === 'dark' ? value : null; }
const simplified: Record<string, string> = { '書':'书','讀':'读','筆':'笔','記':'记','圖':'图','館':'馆','錄':'录','證':'证','據':'据','與':'与','這':'这','為':'为','會':'会','來':'来','國':'国','實':'实','點':'点','選':'选','時':'时','間':'间','門':'门','關':'关','東':'东','風':'风','學':'学','畫':'画','號':'号','萬':'万','覺':'觉','觀':'观','傳':'传','說':'说','讓':'让','從':'从','還':'还','個':'个','們':'们','對':'对','嗎':'吗','裏':'里','裡':'里','後':'后','發':'发','現':'现','經':'经' };
export function normalizeSearch(text: string) {
  let out = '';
  for (const ch of text.normalize('NFKC').toLowerCase()) out += simplified[ch] ?? ch;
  return out;
}
