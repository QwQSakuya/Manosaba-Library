import 'fake-indexeddb/auto';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = new Map();
const storage = { getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(String(key), String(value)), removeItem: key => map.delete(key), clear: () => map.clear() };
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
let store, run = 0;

const prefs = { locale: 'zh-Hans', theme: 'dark', mode: 'full', motion: true, protect: true, progress: 1 };
const reel = { group: 'saved', selected: 'Still_010_001', saved: ['Still_010_001', 'Background_009_001', 'Still_570_001'], temporary: '' };
const note = { id: 'n1', title: '讀後記', body: '這是圖書館的筆記', target: 'Still_010_001', createdAt: 1, updatedAt: 2 };
function seed() {
  storage.setItem('manosaba.ui.v2', JSON.stringify(prefs));
  storage.setItem('manosaba.theatre.v2', JSON.stringify(reel));
  storage.setItem('manosaba.audio.v1', JSON.stringify({ voice: .8, music: .4, ambient: .4, effects: .6 }));
  storage.setItem('manosaba.library.v1', JSON.stringify({ version: 1, notes: [note] }));
}
beforeEach(async () => {
  map.clear();
  globalThis.indexedDB = new IDBFactory();
  store = await import('../src/features/personal/personal-store.ts?test=' + ++run);
});

test('notes are sanitized, deduplicated and legacy bare arrays still load', () => {
  const notes = store.normalizeNotes({ version: 1, notes: [note, { ...note, title: 'second' }, null, { title: '', body: '' }, { id: 'x', title: 'T', body: 'B' }] });
  assert.equal(notes.length, 3); assert.equal(new Set(notes.map(n => n.id)).size, 3);
  assert.equal(store.normalizeNotes([note]).length, 1);
  assert.equal(store.normalizeNotes('broken').length, 0);
});

test('backup round-trip validates, previews, applies and recovers the previous state', async () => {
  seed(); const b = await store.makeBackup();
  assert.deepEqual(store.backupCounts(b), { saved: 3, notes: 1, progress: 1 });
  assert.equal(store.backupFilename(new Date(2026, 11, 19, 20, 5)), 'manosaba-library-20261219-2005.json');
  assert.equal(store.checkBackup('{bad').reason, 'json');
  assert.equal(store.checkBackup(JSON.stringify({ app: 'other' })).reason, 'shape');
  assert.equal(store.checkBackup(JSON.stringify({ ...b, version: 2 })).reason, 'version');
  for (const notes of [{}, {notes:'bad'}, {notes:[null]}]) {
    assert.equal(store.checkBackup(JSON.stringify({...b,notes})).reason,'shape');
  }
  const ok = store.checkBackup(JSON.stringify(b)); assert.equal(ok.ok, true);
  const changed = JSON.parse(JSON.stringify(b)); changed.preferences.progress = 2; changed.theatre.saved = ['Background_009_001']; changed.notes.notes.push({ ...note, id: 'n2', title: '匯入' });
  await store.writeBackup(changed);
  assert.equal((await store.getSetting('preferences')).progress, 2);
  assert.deepEqual((await store.getSetting('theatre')).saved, ['Background_009_001']);
  assert.equal((await store.loadNotes()).length, 2);
  assert.equal(await store.hasRecovery(), true); assert.equal(await store.recoverLast(), true);
  assert.equal((await store.getSetting('preferences')).progress, 1);
  assert.equal((await store.loadNotes()).length, 1); assert.equal(await store.hasRecovery(), false);
});

test('independent ID transactions preserve both inserts, reject stale edits and do not resurrect deletions', async () => {
  seed();
  const a=store.createNote('a','first'), b=store.createNote('b','second');
  await Promise.all([store.changeNote(null,a),store.changeNote(null,b)]);
  assert.deepEqual(new Set((await store.loadNotes()).map(n=>n.id)), new Set(['n1',a.id,b.id]));
  await assert.rejects(store.changeNote(null,a),{name:'ConstraintError'});
  await store.changeNote(a,{...a,title:'revised'});
  await assert.rejects(store.changeNote(a,null), store.NoteConflict);
  await store.changeNote(b,null);
  await assert.rejects(store.changeNote(b,{...b,body:'stale'}), store.NoteConflict);
  assert.deepEqual((await store.loadNotes()).map(n=>n.title).sort(),['revised',note.title]);
});

test('failure after clearing notes rolls back every setting and the previous recovery, including on retry', async t => {
  seed();
  const before=await store.makeBackup();
  const old=structuredClone(before);
  old.preferences.progress=6;
  old.notes.notes[0].title='old';
  await store.writeBackup(old);
  const incoming=structuredClone(before);
  incoming.preferences.progress=12;
  incoming.theatre.saved=[];
  incoming.audio=null;
  incoming.notes.notes.push({...note,id:'n2'});
  const add=IDBObjectStore.prototype.add;
  const failure=t.mock.method(IDBObjectStore.prototype,'add',function(value,...args){
    if(this.name==='notes' && value.id==='n2')throw new DOMException('full','QuotaExceededError');
    return add.call(this,value,...args);
  });
  for(let i=0;i<2;i++){
    await assert.rejects(store.writeBackup(incoming),{name:'QuotaExceededError'});
    assert.deepEqual({...await store.makeBackup(), exportedAt:old.exportedAt},old);
    assert.equal(await store.hasRecovery(),true);
  }
  failure.mock.restore();
  assert.equal(await store.recoverLast(),true);
  assert.deepEqual({...await store.makeBackup(),exportedAt:before.exportedAt},before);
  await store.writeBackup(old);
  await store.writeBackup(incoming);
  assert.equal(await store.recoverLast(),true);
  assert.deepEqual({...await store.makeBackup(),exportedAt:old.exportedAt},old);
});

test('search normalization bridges common traditional/simplified characters, and legacy theme is detected', () => {
  assert.equal(store.normalizeSearch('這是圖書館的筆記'), store.normalizeSearch('这是图书馆的笔记'));
  assert.equal(store.legacyTheme(), null); storage.setItem('theme', 'light'); assert.equal(store.legacyTheme(), 'light');
});

test('Library exposes #library and the personal page implements notes and backup controls', () => {
  const library = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(library, /const privateShelf = \/\^#library/);
  assert.match(library, /personal \? 'personal'/);
  assert.match(library, /href="#library"/);
  assert.match(library, /<Personal t=\{t\}/);
  const page = readFileSync(new URL('../src/features/personal/Personal.tsx', import.meta.url), 'utf8');
  assert.match(page, /checkBackup/); assert.match(page, /writeBackup/); assert.match(page, /personal-tabs/);
});
