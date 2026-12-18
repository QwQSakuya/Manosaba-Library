// Convert the supplied Naninovel localization files. Never rewrite source files.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { strict as assert } from 'node:assert';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/story_locales.mjs <localization directory>');
const data = new URL('../data/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, data), 'utf8'));
const byId = new Map();
for (const i of [1, 2]) {
  for (const node of read('act0' + i + '.json').nodes) {
    if (node.dialogue) byId.set(node.id, node);
  }
}
const localized = {};
const skipped = [];
const changes = [];
const clean = s => s.replace(/<\/?link(?:=".*?")?>|\s/g, '');
for (const name of readdirSync(dir, { recursive: true }).sort()) {
  if (!name.endsWith('.bytes')) continue;
  const id = basename(name, '.bytes').replace(/^Act(\d+)_Chapter(\d+)_/, '$1$2');
  const text = readFileSync(join(dir, name), 'utf8').replaceAll('\r', '');
  const blocks = text.split(/^# /m).slice(1);
  if (!blocks.length) { skipped.push(id); continue; }
  const node = byId.get(id);
  assert(node && !Object.hasOwn(localized, id), 'Unrecognized or duplicate script: ' + name);
  const lines = new Map(node.dialogue.map(d => [d.label, d.text]));
  const labels = {};
  const choiceLabels = [];
  for (const block of blocks) {
    const [label, ...rest] = block.trimEnd().split('\n');
    const jp = rest.filter(s => s.startsWith('; ') && !s.startsWith('; >'));
    assert.equal(jp.length, 1, label);
    assert(!Object.hasOwn(labels, label), 'Duplicated label ' + label);
    labels[label] = jp[0].slice(2);
    const zh = rest.filter(s => !s.startsWith(';')).join('\n').trim();
    if (lines.has(label) && clean(lines.get(label)) !== clean(zh)) changes.push([id, label]);
    if (node.choices?.length && /_Choice\d+$/.test(label)) {
      const choice = node.choices[choiceLabels.length];
      assert(choice && clean(choice.text) === clean(zh).replace(/^回答：/, ''), 'Choice order mismatch: ' + label);
      choiceLabels.push(label);
    }
  }
  assert.equal(node.choices.length, choiceLabels.length, id);
  for (const label of lines.keys()) assert(Object.hasOwn(labels, label), id + ': ' + label);
  localized[id] = { labels, choiceLabels };
}
assert.equal(Object.keys(localized).length, byId.size, 'Missing localization scripts');
console.log('Scripts', byId.size, 'empty scripts', skipped.length, 'zh-Hans differences', changes.length, changes.slice(0, 4));
writeFileSync(new URL('story-ja.json', data), JSON.stringify(localized, null, 1) + '\n');
