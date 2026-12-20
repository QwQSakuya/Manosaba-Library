import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('../data/audio-manifest.json', import.meta.url), 'utf8'));
const measured = JSON.parse(readFileSync(new URL('../src/features/audio/voice-durations.json', import.meta.url), 'utf8'));
const root = new URL('../assets/audio/', import.meta.url);

test('audio manifest keeps 195 sfx, 31 music tracks and 161 voice files with local files present', () => {
  assert.equal(raw.sfx.length, 195);
  assert.equal(raw.bgm.length, 31);
  assert.equal(raw.voice.length, 161);
  assert.equal(new Set(raw.voice.map(v => v.id)).size, 161);
  for (const item of [...raw.sfx, ...raw.bgm, ...raw.voice]) {
    assert.ok(item.file && item.id);
    assert.ok(existsSync(new URL(item.file, root)), item.file);
  }
  assert.deepEqual([...new Set(raw.sfx.map(v => v.category))], ['Common', 'Scenario', 'System']);
  assert.deepEqual([...new Set(raw.bgm.map(v => v.category))], ['Ambient', 'Common', 'Songs']);
});

test('voice rows use measured OGG durations, not the unreliable manifest duration field', () => {
  assert.equal(Object.keys(measured).length, 161);
  assert.ok(Object.values(measured).every(v => typeof v === 'number' && v > 0));
  assert.ok(Math.abs(measured.Act01_Chapter01_Ema - 1.550375) < 0.01);
  const manifest = raw.voice.find(v => v.id === 'Act01_Chapter01_Ema');
  assert.ok(Math.abs(manifest.duration - measured.Act01_Chapter01_Ema) > 1, 'manifest value is known-unsuitable');
});

test('Library replaces the audio.html exit with #audio', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#audio"/);
  assert.doesNotMatch(source, /audio: 'audio.html'/);
  assert.match(source, /const sound = \/\^#audio/);
  assert.match(source, /audio \? 'audio'/);
});
