import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('./fixtures/chara/', import.meta.url);
const snapshotRoot = new URL('../public/chara/', import.meta.url);
const snapshot = existsSync(new URL('index.json', snapshotRoot));
const index = JSON.parse(readFileSync(new URL('index.json', root), 'utf8'));
const manifests = Object.fromEntries(index.map(c => [c.name, JSON.parse(readFileSync(new URL(c.name + '/manifest.json', root), 'utf8'))]));
const logic = await import(new URL('../src/features/workshop/workshop-logic.ts', import.meta.url).href);

test('chara manifest index keeps 31 workshop characters: 13 layered (1072 parts) + 18 frames (437 frames)', () => {
  assert.equal(index.length, 31);
  assert.equal(index.filter(c => c.mode === 'frames').length, 18);
  assert.equal(index.filter(c => c.mode !== 'frames').length, 13);
  let parts = 0, frames = 0, missing = [];
  for (const c of index) {
    const m = manifests[c.name];
    assert.equal(m.character, c.name);
    if (c.mode === 'frames') {
      assert.equal(m.mode, 'frames'); assert.equal(m.parts, undefined);
      frames += m.frames.length;
      for (const f of m.frames) if (snapshot && !existsSync(new URL(c.name + '/' + f.file, snapshotRoot))) missing.push(c.name + '/' + f.file);
    } else {
      parts += m.parts.length;
      for (const p of m.parts) if (snapshot && !existsSync(new URL(c.name + '/' + p.file, snapshotRoot))) missing.push(c.name + '/' + p.file);
    }
  }
  assert.equal(parts, 1072); assert.equal(frames, 437); assert.equal(missing.length, 0, missing.slice(0, 5).join(', '));
  assert.equal(manifests.yuki.frames.length, 20);
  assert.equal(manifests.ema.parts.length, 126);
});

test('workshop logic reproduces Ema defaults, face picks, slots and hides masks', () => {
  const ema = manifests.ema;
  const picks = logic.initialPicks(ema);
  assert.deepEqual(picks, { eyes: 'Eyes01_Normal_Open01', mouth: 'Mouth01_Normal_Open', cheeks: 'Cheeks01_Normal', slots: { HeadBase: 'HeadBase01', FacialLineDrawing: 'FacialLineDrawing01' } });
  const visible = logic.initialVisibility(ema, picks);
  assert.equal(visible['parts/Body.png'], true);
  assert.equal(visible['parts/ArmR01.png'], true);
  assert.equal(visible['parts/ArmR02_01.png'], false);
  const active = logic.activeParts(ema, picks, visible, true);
  assert.equal(active.length, 8);
  assert.deepEqual(active.map(p => p.name).sort(), ['ArmL01', 'ArmR01', 'Body', 'Cheeks01_Normal', 'Eyes01_Normal_Open01', 'FacialLineDrawing01', 'HeadBase01', 'Mouth01_Normal_Open'].sort());
  assert.equal(active[0].name, 'Body');
  assert.ok(active.every(p => p.category !== 'mask'));
 
  const next = logic.initialPicks(ema); next.eyes = 'Eyes01_Thinking_Closed01';
  assert.ok(logic.activeParts(ema, next, visible, true).some(p => p.name === 'Eyes01_Thinking_Closed01'));
  const unmasked = logic.initialVisibility(ema, picks);
  const mask = ema.parts.find(p => p.name === 'HairClippingMask01');
  unmasked[mask.file] = true;
  const withMask = logic.activeParts(ema, picks, unmasked, false);
  assert.ok(withMask.some(p => p.name === mask.name));
  assert.ok(logic.activeParts(ema, picks, unmasked, true).every(p => p.category !== 'mask'));
});

test('Library replaces the last legacy workshop exit with #workshop and has no external links left', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /const atelier = \/\^#workshop/);
  assert.match(source, /workshop \? 'workshop'/);
  assert.match(source, /href="#workshop"/);
  assert.doesNotMatch(source, /gallery\.html#workshop/);
  assert.doesNotMatch(source, /LiveLink/);
  assert.match(source, /t\('libraryWings'\)/);
  const workshop = readFileSync(new URL('../src/features/workshop/Workshop.tsx', import.meta.url), 'utf8');
  assert.match(workshop, /https:\/\/r2\.manosaba-library\.com\/web\/chara\//);
  assert.match(workshop, /image\.crossOrigin = 'anonymous'/);
  const gallery = readFileSync(new URL('../src/features/gallery/Gallery.tsx', import.meta.url), 'utf8');
  assert.match(gallery, /href="#workshop"/);
});
test('face sets use the head prefix and block cross-set parts even in the renderer',()=>{
  const sets=Object.values(manifests).filter(m=>logic.headSets(m).length>1);
  assert.deepEqual(sets.map(m=>m.character).sort(),['ema','hanna','hiro','meruru']);
  assert.equal(logic.headOf('Eyes01_Tearful_Open02'),'01');
  assert.equal(logic.headOf('ArmR02'),undefined);
  for (const m of sets) for (const head of ['01','02']) {
    const picks=logic.initialPicks(m,head);
    assert.equal(picks.slots.HeadBase,'HeadBase'+head);
    const visible=logic.initialVisibility(m,picks);
    const parts=logic.activeParts(m,picks,visible,true);
    assert.equal(parts.filter(p=>p.name.startsWith('HeadBase')).length,1);
    assert.equal(parts.filter(p=>p.category==='mouth').length,m.character==='hanna'&&head==='02'?0:1);
    const other=head==='01'?'02':'01';
    const mouth=m.parts.find(p=>p.name.startsWith('Mouth'+other));
    if(mouth)picks.mouth=mouth.name;
    const all=logic.activeParts(m,picks,{},false);
    assert.ok(all.every(p=>!p.name.startsWith('Mouth'+other)&&!p.name.startsWith('HairClippingMask'+other)));
    assert.ok(all.every(p=>!logic.headOf(p.name)||logic.headOf(p.name)===head));
  }
});
