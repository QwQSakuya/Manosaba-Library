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
export function loadNotes(): Note[] { return normalizeNotes(parse(localStorage.getItem(STORAGE.notes))); }
export function saveNotes(notes: Note[]) {
  localStorage.setItem(STORAGE.notes, JSON.stringify({ version: 1, notes: normalizeNotes(notes) } satisfies NoteStore));
}
export function createNote(title: string, body: string, target = ''): Note {
  const now = Date.now();
  return { id: noteId(), title: title.trim().slice(0, 200), body: body.slice(0, 20000).trim(), target, createdAt: now, updatedAt: now };
}

export function readPreferences(): Preferences {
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
export function readReel(): Reel { return restoreReelValue(parse(localStorage.getItem(STORAGE.theatre))); }
export function readAudio(): AudioLevels | null {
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
export function makeBackup(): Backup {
  return { app: 'manosaba-library', version: 1, exportedAt: new Date().toISOString(),
    preferences: readPreferences(), theatre: readReel(), audio: readAudio(), notes: { version: 1, notes: loadNotes() } };
}

export type BackupCheck = { ok: true; backup: Backup } | { ok: false; reason: 'json' | 'shape' | 'version' };
export function checkBackup(text: string): BackupCheck {
  const value = parse(text);
  if (!value) return { ok: false, reason: 'json' };
  if (!value || typeof value !== 'object') return { ok: false, reason: 'shape' };
  const b = value as Partial<Backup>;
  if (b.app !== 'manosaba-library' || typeof b.exportedAt !== 'string' || !b.preferences || typeof b.preferences !== 'object' || !b.theatre || typeof b.theatre !== 'object' || !b.notes || typeof b.notes !== 'object') return { ok: false, reason: 'shape' };
  if (b.version !== 1) return { ok: false, reason: 'version' };
  const p = b.preferences as Partial<Preferences>;
  const safePrefs: Preferences = {
    locale: p.locale && isLocale(p.locale) ? p.locale : defaultPrefs.locale,
    theme: p.theme === 'light' ? 'light' : 'dark', mode: p.mode === 'fast' ? 'fast' : 'full',
    motion: p.motion !== false, protect: p.protect !== false,
    progress: Number.isInteger(p.progress) && p.progress! >= 0 && p.progress! <= 12 ? p.progress! : 0,
  };
  const reel = restoreReelValue(b.theatre);
  const notes = normalizeNotes(b.notes);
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
export function writeBackup(backup: Backup) {
  localStorage.setItem(STORAGE.prefs, JSON.stringify(backup.preferences));
  localStorage.setItem(STORAGE.theatre, JSON.stringify(backup.theatre));
  if (backup.audio) localStorage.setItem(STORAGE.audio, JSON.stringify(backup.audio)); else localStorage.removeItem(STORAGE.audio);
  localStorage.setItem(STORAGE.notes, JSON.stringify(backup.notes));
}
export function saveRecovery(): Backup { const current = makeBackup(); localStorage.setItem(STORAGE.recovery, JSON.stringify(current)); return current; }
export function hasRecovery() { return !!localStorage.getItem(STORAGE.recovery); }
export function recoverLast(): boolean {
  const check = checkBackup(localStorage.getItem(STORAGE.recovery) ?? '');
  if (!check.ok) return false;
  writeBackup(check.backup); localStorage.removeItem(STORAGE.recovery); return true;
}
export function legacyTheme() { const value = localStorage.getItem('theme'); return value === 'light' || value === 'dark' ? value : null; }
const simplified: Record<string, string> = { '書':'书','讀':'读','筆':'笔','記':'记','圖':'图','館':'馆','錄':'录','證':'证','據':'据','與':'与','這':'这','為':'为','會':'会','來':'来','國':'国','實':'实','點':'点','選':'选','時':'时','間':'间','門':'门','關':'关','東':'东','風':'风','學':'学','畫':'画','號':'号','萬':'万','覺':'觉','觀':'观','傳':'传','說':'说','讓':'让','從':'从','還':'还','個':'个','們':'们','對':'对','嗎':'吗','裏':'里','裡':'里','後':'后','發':'发','現':'现','經':'经' };
export function normalizeSearch(text: string) {
  let out = '';
  for (const ch of text.normalize('NFKC').toLowerCase()) out += simplified[ch] ?? ch;
  return out;
}
