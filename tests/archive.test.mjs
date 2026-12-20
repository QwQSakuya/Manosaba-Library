import { unpack } from '../src/features/archive/archive-data.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('../data/raw-index.json', import.meta.url), 'utf8'));
function classify(path) {
  const p = path.toLowerCase();
  if (p.includes('/audio/voice/')) return '语音';
  if (p.includes('/audio/bgm/')) return 'BGM';
  if (p.includes('/audio/sfx/')) return '音效';
  if (/\.(tga|png|webp)$/.test(p)) return '图片';
  if (/\.(m4v|mp4)$/.test(p)) return '视频';
  if (/\.(glb|fbx)$/.test(p)) return '模型';
  if (/\.(otf|ttf)$/.test(p)) return '字体';
  if (/\.(ogg|wav|mp3)$/.test(p)) return '音频';
  return '数据/脚本';
}

test('raw archive index holds 43,144 files, 12.36 GB and the legacy type buckets', () => {
  assert.equal(raw.total, 43144);
  assert.equal(raw.files.length, 43144);
  const total = raw.files.reduce((sum, file) => sum + file.bytes, 0);
  assert.ok(Math.abs(total / 1073741824 - 12.35649) < 0.001);
  const counts = {};
  for (const file of raw.files) { const type = classify(file.path); counts[type] = (counts[type] || 0) + 1; }
  assert.deepEqual(counts, { '数据/脚本': 14861, BGM: 91, 音效: 195, 语音: 26083, 图片: 1695, 视频: 4, 音频: 2, 字体: 5, 模型: 208 });
  const roots = {};
  for (const file of raw.files) { const root = file.path.split('/')[0]; roots[root] = (roots[root] || 0) + 1; }
  assert.deepEqual(roots, { Assemblies: 129, Assets: 32386, Scripts: 10629 });
  assert.equal(raw.files.find(file => file.path === 'Assemblies/Assembly-CSharp.dll').bytes, 197632);
});

test('Library replaces the archive.html exit with #archive', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#archive"/);
  assert.doesNotMatch(source, /archive: 'archive.html'/);
  assert.match(source, /const index = \/\^#archive/);
  assert.match(source, /archive \? 'archive'/);
});

test('static directory table restores every original path, size, category and ordering', () => {
  const data=JSON.parse(readFileSync(new URL('../dist/catalogue.json', import.meta.url),'utf8'));
  const {files}=unpack(data);
  assert.equal(files.length,raw.files.length);
  for(const [i,{path,bytes}] of raw.files.entries()){
    assert.equal(files[i].path,path);
    assert.equal(files[i].bytes,bytes);
    assert.equal(files[i].type,classify(path));
  }
});
