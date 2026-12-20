import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('../data/evidence.json', import.meta.url), 'utf8'));
const evidence = raw.evidence;
const unlock = entry => entry.act === 0 ? 0 : entry.chapter + (entry.act === 2 ? 5 : 0);

test('evidence dataset keeps all 136 exhibits, sprite files and related trial nodes', () => {
  assert.equal(evidence.length, 136);
  assert.equal(new Set(evidence.map(e => e.id)).size, 136);
  assert.equal(evidence.filter(e => e.category === '证物').length, 136);
  assert.equal(evidence.filter(e => !e.description).length, 6);
  assert.equal(evidence.filter(e => e.description).length, 130);
  assert.equal(new Set(evidence.flatMap(e => e.relatedNodes)).size, 11);
  for (const e of evidence) {
    assert.ok(e.id && e.nameZh && e.category && e.scene >= 1);
    assert.equal(e.w, 512); assert.equal(e.h, 512);
    assert.ok(existsSync(new URL('../assets/cg/evidence/' + e.sprite, import.meta.url)), e.id + ' sprite');
    assert.ok(existsSync(new URL('../assets/cg/evidence/thumbs/' + e.sprite, import.meta.url)), e.id + ' thumb');
  }
});

test('evidence unlock buckets follow the story progress scale', () => {
  const expected = { 0: 6, 1: 13, 2: 10, 3: 14, 4: 9, 5: 19, 6: 10, 7: 11, 8: 8, 9: 13, 11: 23 };
  const buckets = {};
  for (const e of evidence) { const p = unlock(e); buckets[p] = (buckets[p] ?? 0) + 1; }
  assert.deepEqual(buckets, expected);
  assert.equal(Object.values(buckets).reduce((a, b) => a + b, 0), 136);
});

test('Library replaces the evidence.html exit with #evidence and routes /#evidence', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#evidence"/);
  assert.doesNotMatch(source, /evidence: 'evidence.html'/);
  assert.match(source, /const exhibits = \/\^#evidence/);
  assert.match(source, /evidence \? 'evidence'/);
});
