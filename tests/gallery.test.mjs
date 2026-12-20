import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('../data/gallery-manifest.json', import.meta.url), 'utf8'));
const root = new URL('../assets/cg/', import.meta.url);
const available = raw.items.filter(item => existsSync(new URL(item.file, root)) && existsSync(new URL(item.thumb, root)));

test('gallery manifest keeps 17 categories and 947 items; 907 have local thumbs', () => {
  assert.equal(raw.categories.length, 17);
  assert.equal(raw.items.length, 947);
  assert.equal(new Set(raw.items.map(item => item.id)).size, 947);
  assert.equal(available.length, 907);
  assert.equal(raw.items.length - available.length, 40);
  const missing = raw.items.filter(item => !available.includes(item));
  assert.ok(missing.every(item => item.category === 'actions'));
  assert.ok(available.every(item => item.title && item.w > 0 && item.h > 0));
});

test('Library replaces the gallery exit with #gallery after the workshop legacy link was also retired', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#gallery"/);
  assert.doesNotMatch(source, /gallery: 'gallery.html'/);
  assert.doesNotMatch(source, /workshop: 'gallery\.html#workshop'/);
  assert.match(source, /const chamber = \/\^#gallery/);
  assert.match(source, /gallery \? 'gallery'/);
});
