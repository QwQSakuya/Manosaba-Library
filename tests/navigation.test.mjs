import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { volumes, chronology, nextReadingVolume, parse, volumeAt } from '../src/features/story/atlas.ts';

const json = name => JSON.parse(readFileSync(new URL('../dist/' + name + '.json', import.meta.url), 'utf8'));
const books = volumes(json('story/index').acts);
const index = json('lookup');

test('the bilingual search index has a unique, progress-safe target for every original line', () => {
  const seen = new Set();
  const chapters = new Map();
  for (const part of index.sections) {
    const path = 'story/' + part.act + '/' + part.chapter;
    if (!chapters.has(path)) chapters.set(path, json(path).nodes);
    for (const scene of part.scenes) {
      const key = part.act + '/' + scene.id;
      assert.ok(!seen.has(key), key);
      seen.add(key);
      const book = volumeAt(books,parse('#story/' + key + '/read'));
      assert.equal(part.progress,book.progress);
      const source = chapters.get(path).find(n => n.id === scene.id);
      assert.equal(scene.options.length,(source.choices?.length??0)+(source.trialChoices?.length??0));
      assert.ok(scene.options.every(([id,zh,ja])=>id && zh && ja),key);
      assert.deepEqual(scene.lines.map(l => l[0]),source.dialogue.map(l => l.label));
      assert.ok(scene.lines.every(l => l[0] && typeof l[2] === 'string' && l[3]),key);
    }
  }
  assert.equal(seen.size,books.reduce((n,b) => n + b.list.length + b.branches.length,0));
  assert.ok(index.refs.some(r => r.section === 'records'));
  assert.ok(index.refs.some(r => r.section === 'evidence'));
  assert.equal(index.pairs['獄'],'狱');
});

test('continuous playback crosses acts, skips ending collections and respects every progress boundary', () => {
  for (let limit=1; limit<=12; limit++) {
    const available=books.filter(v => v.phase!=='bad' && v.progress<=limit);
    let v=books[0];
    for (const expected of available) {
      assert.equal(v,expected);
      v=nextReadingVolume(books,v,limit);
    }
    assert.equal(v,undefined);
  }
  for (const v of books.filter(v => v.phase==='bad')) assert.equal(nextReadingVolume(books,v,12),undefined);
});

test('timeline covers all unlocked scenes once, with branches anchored to the source in both acts', () => {
  for(let limit=0;limit<=12;limit++){
    const sequence=chronology(books,limit);
    const expected=books.filter(v=>v.progress<=limit).flatMap(v=>[...v.list,...v.branches]);
    assert.equal(sequence.length,expected.length);
    assert.deepEqual(new Set(sequence.map(e=>e.node)),new Set(expected));
    for(const [i,event] of sequence.entries()){
      assert.equal([...event.v.list,...event.v.branches][event.index],event.node);
      if(event.fork){
        const parent=sequence[i-event.fork];
        assert.equal(parent.v,event.v);
        assert.equal(parent.node.id,event.node.parentId);
      }
    }
  }
});
