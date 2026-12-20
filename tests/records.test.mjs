import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('../data/records.json', import.meta.url), 'utf8'));
const records = [...raw.lore, ...raw.rules];

test('records and rules dataset keeps all 18 lore entries, 5 rule sets and its cross references', () => {
  assert.equal(raw.lore.length, 18);
  assert.equal(raw.rules.length, 5);
  assert.equal(raw.rules.reduce((n, r) => n + r.sections.reduce((m, s) => m + s.items.length, 0), 0), 37);
  assert.equal(new Set(records.map(r => r.id)).size, records.length);
  const ids = new Set(raw.lore.map(r => r.id));
  for (const entry of raw.lore) {
    assert.ok(entry.title && entry.category && entry.paragraphs.length && entry.source.length);
    assert.ok(entry.paragraphs.every(p => p.trim().length > 0));
    for (const id of entry.relatedTerms ?? []) assert.ok(ids.has(id), entry.id + ' related term ' + id);
  }
  for (const rule of raw.rules) {
    assert.ok(rule.num && rule.title && rule.sections.length && rule.source.length);
    assert.ok(rule.sections.every(s => s.title && s.items.length));
  }
});

test('the Library menu replaces the records.html exit with the in-site #records route', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#records"/);
  assert.doesNotMatch(source, /records: 'records.html'/);
  assert.match(source, /data-page=\{page\}/);
  assert.match(source, /const page = studio \? 'dialogue' : story \? 'story' : records \? 'records'/);
});
