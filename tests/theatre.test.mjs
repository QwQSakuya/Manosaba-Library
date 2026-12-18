// Run after npm run build using node --test tests/theatre.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { advance, collections, empty, playback, restoreReel } from '../src/features/theatre/reel.ts';

const load = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const scenes = load('../dist/theatre.json');
const featured = scenes.filter(s => s.featured);
const at = (progress, saved = []) => collections(featured, scenes, progress, saved);

test('each published frame has two local files and a unique ID', () => {
  const all = at(12);
  assert.deepEqual([all.background.length, all.stills.length, all.kari.length, all.ending.length],
    [109, 172, 32, 9]);
  assert.equal(new Set(scenes.map(s => s.id)).size, 322);
  for (const s of scenes) {
    for (const path of [s.image, s.thumb]) {
      const file = path.slice(path.lastIndexOf('/_astro/'));
      assert.ok(file.startsWith('/_astro/') && existsSync(new URL('../dist' + file, import.meta.url)), path);
    }
  }
});

test('all script references resolve to valid nodes and frames', () => {
  const ids = new Set([1,2].flatMap(n => load('../data/act0' + n + '.json').nodes.map(node => node.id)));
  const refs = load('../src/features/theatre/references.json');
  const index = new Map(scenes.map(s => [s.id, s.nodes]));
  for (const [node, frames] of Object.entries(refs)) {
    assert.ok(ids.has(node), node);
    for (const frame of frames) assert.ok(index.get(frame)?.includes(node), frame);
  }
  assert.ok(index.get('Still_010_001').includes('0101Adv04'));
});

test('early progress excludes unplaced and bad-ending-only art, preserves hidden saves', () => {
  const saved = ['Still_010_001','Background_009_001','Still_570_001'];
  assert.equal(at(0).all.length, 13);
  assert.deepEqual(at(0, saved).saved.map(s => s.id), [saved[1]]);
  assert.deepEqual(at(1, saved).saved.map(s => s.id), saved.slice(0, 2));
  assert.ok(at(11).all.every(s => s.featured || s.nodes.some(node => !node.includes('Bad'))));
  assert.deepEqual(at(12, saved).saved.map(s => s.id), saved);
});

test('a temporary frame survives reload and the first input restores the exact saved position', () => {
  const saved = ['Background_012_001', 'Background_009_001'];
  const reel = restoreReel(JSON.stringify({ group: 'saved', saved, selected: saved[1], temporary: 'Still_010_001' }));
  const state = playback(reel, at(1, saved));
  assert.equal(state.temporary.id, 'Still_010_001');
  for (const offset of [-1, 1, 3]) {
    const restored = advance(reel, state.list, state.index, offset);
    assert.deepEqual(restored, { ...reel, temporary: '' });
    assert.equal(advance(restored, state.list, state.index, 1).selected, saved[0]);
  }
});

test('selecting another category keeps its order on the next step and preserves the user list', () => {
  const saved = ['Background_012_001', 'Background_009_001'];
  const library = at(12, saved);
  for (const group of ['background', 'stills', 'kari', 'ending']) {
    const reel = { ...empty, saved, group, selected: library[group].at(-1).id };
    const { list, index } = playback(reel, library);
    const after = advance(reel, list, index, 1);
    assert.equal(after.selected, library[group][0].id);
    assert.equal(after.group, group);
    assert.deepEqual(after.saved, saved);
  }
});

test('missing lists, corrupt storage and duplicate saves degrade safely', () => {
  assert.deepEqual(restoreReel('{'), empty);
  const reel = restoreReel('{"group":"saved","saved":["missing","missing",1]}');
  assert.deepEqual(reel.saved, ['missing']);
  assert.equal(playback(reel, at(0, reel.saved)).group, 'featured');
});
