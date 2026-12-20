import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { responses, autoDelay, crossesChoice, nextVisibleIndex, previousVisibleIndex, visualAt, stillAt, soundAt } from '../src/features/story/transcript.ts';

test('playback walks only visible lines and stops before a branch cursor', () => {
  const visible = [0, 2, 3, 6];
  assert.equal(nextVisibleIndex(visible, 0), 2);
  assert.equal(nextVisibleIndex(visible, 6), null);
  assert.equal(previousVisibleIndex(visible, 3), 2);
  assert.equal(previousVisibleIndex(visible, 0), null);
  assert.equal(crossesChoice(4, 2, 3), false);
  assert.equal(crossesChoice(4, 3, 4), true);
  assert.equal(crossesChoice(undefined, 3, 4), false);
  assert.equal(crossesChoice(4, 4, 5), false);
});

test('fallback timer grows with readable text and ignores markup', () => {
  assert.equal(autoDelay('——不对！'), 2400);
  assert.equal(autoDelay('字'.repeat(30)) > autoDelay('字'.repeat(10)), true);
  assert.equal(autoDelay('字<br>字, 字'), autoDelay('字字，字'));
  assert.equal(autoDelay('字'.repeat(500)), 12000);
});

test('visualAt follows still, hide-still and background cues without stale CG', () => {
  const pack = JSON.parse(readFileSync(new URL('../dist/story/act01/01.media.json', import.meta.url), 'utf8'));
  const script = pack.scripts['0101Adv04'];
  assert.equal(visualAt(script, 0).background, 'Background_004_001');
  assert.equal(stillAt(script, 94), 'Still_200_003');
  assert.equal(visualAt(script, 94).still, 'Still_200_003');
  assert.equal(stillAt(script, 99), undefined);
  assert.equal(visualAt(script, 99).background, 'Background_005_001');
});

test('soundAt follows BGM and ambient state and fires SFX only at their exact line', () => {
  const pack = JSON.parse(readFileSync(new URL('../dist/story/act01/01.media.json', import.meta.url), 'utf8'));
  const a = pack.scripts['0101Adv02'];
  assert.equal(soundAt(a, 0).music, undefined);
  assert.equal(soundAt(a, 4).music?.[0].endsWith('Bgm_021_001_Loop.ogg'), true);
  assert.equal(soundAt(a, 68).music?.[0].endsWith('Bgm_021_001_Loop.ogg'), true);
  assert.equal(soundAt(a, 69).music?.[0].endsWith('Bgm_023_001_Loop.ogg'), true);
  assert.deepEqual(soundAt(a, 1).effects.map(x => x.split('/').pop()), ['Sfx_Scenario_001 Wake up.ogg']);
  assert.deepEqual(soundAt(a, 4).effects, []);
  const b = pack.scripts['0101Adv04'];
  assert.equal(soundAt(b, 32).music, undefined);
  assert.equal(soundAt(b, 33).music?.[0].endsWith('Bgm_011_001_Loop.ogg'), true);
  assert.equal(soundAt(b, 129).music, undefined);
  assert.equal(soundAt(b, 130).music?.[0].endsWith('Bgm_010_001_Loop.ogg'), true);
  assert.equal(soundAt(b, 184).music?.some(x => x.endsWith('Bgm_012_001_Intro.ogg')), true);
  const c = pack.scripts['0101Adv18'];
  assert.equal(soundAt(c, 4).ambient?.[0].endsWith('Ambient_001_001 Natural bird.ogg'), true);
  assert.equal(soundAt(c, 17).ambient, undefined);
  assert.equal(soundAt(c, 17).music?.[0].endsWith('Bgm_017_001_Loop.ogg'), true);
});

test('trial main-path keeps correct answer ranges visible when a wrong range overlaps them', () => {
  for (const [file, id, hidden] of [['01','0101Trial07',73],['02','0102Trial08',68],['02','0102Trial09',44]]) {
    const chapter = JSON.parse(readFileSync(new URL('../dist/story/act01/' + file + '.json', import.meta.url), 'utf8'));
    const node = chapter.nodes.find(n => n.id === id);
    const r = responses(node, chapter);
    assert.equal(r.hide.size, hidden);
  }
  const chapter = JSON.parse(readFileSync(new URL('../dist/story/act01/01.json', import.meta.url), 'utf8'));
  const node = chapter.nodes.find(n => n.id === '0101Trial07');
  const r = responses(node, chapter);
  assert.equal(r.hide.has(63), true);
  assert.equal(r.hide.has(71), false);
  const visible = node.dialogue.map((_, i) => i).filter(i => !r.hide.has(i));
  assert.equal(nextVisibleIndex(visible, 62), 71);
});
