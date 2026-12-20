import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dossiers } from '../src/features/cast/dossiers.ts';

const people = JSON.parse(readFileSync(new URL('../src/features/cast/portraits.json', import.meta.url), 'utf8'));
const factKeys = ['height','weight','blood','constellation','hand','grade','first','second','hobby','talent','likes','dislikes','family','nickname','dream'];

test('all 13 prisoners have a complete dossier with sourced facts and spoiler lore', () => {
  assert.deepEqual(Object.keys(dossiers).sort(), people.map(p => p.id).sort());
  for (const person of people) {
    const d = dossiers[person.id];
    assert.ok(d.bio.length > 80, person.id + ' bio');
    assert.equal(d.pages.intro, person.bookStart);
    assert.equal(d.pages.profile, person.bookStart + 1);
    for (const key of factKeys) assert.ok(d.facts[key]?.length, person.id + ' fact ' + key);
    assert.ok(d.wound.length > 1 && d.complex.length > 1, person.id + ' wound');
    assert.ok(d.witch.sin.length > 1 && d.witch.magic.length > 1 && d.witch.effect.length > 15, person.id + ' witch');
    assert.ok(d.relations.length > 0, person.id + ' relations');
    for (const rel of d.relations) {
      assert.ok(rel.text.length > 10 && rel.source.length > 0, person.id + ' relation provenance');
      if (rel.to) assert.ok(dossiers[rel.to], person.id + ' relation target ' + rel.to);
    }
  }
});

test('dossier page citations are distinct source pages and source relations stay symmetric where named', () => {
  for (const d of Object.values(dossiers)) {
    const pages = [d.pages.intro, d.pages.profile, d.pages.wound, d.pages.witch];
    assert.equal(new Set(pages).size, 4, d.id + ' distinct pages');
    assert.ok(pages.every(p => Number.isInteger(p) && p > 0 && p < 100));
  }
  assert.ok(dossiers.Hiro.relations.some(r => r.to === 'Ema'));
  assert.ok(dossiers.AnAn.relations.some(r => r.to === 'Leia') && dossiers.AnAn.relations.some(r => r.to === 'Miria'));
  assert.ok(dossiers.Ema.relations.some(r => r.to === 'Hiro'));
});
