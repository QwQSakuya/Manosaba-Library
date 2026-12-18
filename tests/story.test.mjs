import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readAnnotations, exportOriginal } from '../scripts/annotations.mjs';

const read = name => JSON.parse(readFileSync(new URL('../' + name + '.json', import.meta.url), 'utf8'));
const pack = name => read('dist/story/' + name);
const index = pack('index');
const audit = pack('audit');

test('published chapter packs preserve all input records and voice mappings', () => {
  const { totals } = audit;
  assert.equal(totals.nodes, 441);
  assert.equal(totals.lines, 33706);
  assert.equal(totals.voiceMap, 25856);
  assert.equal(totals.voiceExtra, 332);
  assert.equal(totals.annotations, 879);
  assert.equal(totals.trial, 877);
  assert.equal(totals.daily, 2);
  for (const act of index.acts) {
    const originals = read('data/' + act.id);
    const annotations = read('data/annotations.' + act.id);
    const restored = {};
    const nodes = new Map();
    assert.deepEqual(act.meta, originals.meta);
    assert.deepEqual(act.annotationSource.unbound, {});
    for (const chapter of act.chapters) {
      const key = act.id + '/' + chapter;
      const chunk = pack(key);
      const text = pack(key + '.ja').scripts;
      const media = pack(key + '.media').scripts;
      for (const node of chunk.nodes) {
        assert.ok(!nodes.has(node.id));
        nodes.set(node.id, node);
        if (node.type === 'chapter') continue;
        const labels = node.dialogue.map(d => d.label);
        assert.deepEqual([...new Set(media[node.id].prints)], labels);
        for (const label of labels) assert.ok(text[node.id][label], label);
      }
      for (const [choice, annotation] of Object.entries(chunk.annotations)) {
        assert.ok(!Object.hasOwn(restored, choice));
        restored[choice] = annotation;
      }
    }
    assert.deepEqual(restored, annotations.trialChoices);
    assert.deepEqual(originals.nodes, act.nodes.map(n => nodes.get(n.id)));
  }
});

test('all directed edges, including map scripts and act changes, resolve', () => {
  const ids = new Map(index.acts.map(a => [a.id, new Set([...a.nodes, ...a.auxiliary].map(n => n.id))]));
  let options = 0;
  for (const act of index.acts) {
    for (const e of act.edges) {
      assert.ok(ids.get(act.id).has(e.from));
      assert.ok(ids.get(e.act ?? act.id).has(e.to));
      if (e.kind === 'choice') {
        assert.ok(Number.isInteger(e.cursor));
        assert.ok(e.choiceId);
        options++;
      }
    }
  }
  assert.equal(options, 49);
  assert.equal(index.acts.flatMap(a => a.auxiliary).length, 23);
  for (const kind of ['missing-range','reversed-range','missing-choice','unlinked-objection',
    'missing-target','external-script','choice-target-mismatch','unbound-annotation','isolated-node']) {
    assert.equal(audit.counts[kind] ?? 0, 0, kind);
  }
});

test('tagger mappings override guessed choices without replacing legacy links', () => {
  const chapter = pack('act02/05');
  const objections = chapter.objections['0205Trial20'];
  assert.deepEqual(objections.map(o => o.targets), [[2],[4],[6],[7,8]].map(
    row => row.map(n => '0205Trial20_Choice00' + n)));
  assert.match(chapter.annotations['0205Trial20_Choice007'].note, /Choice007/);
  assert.ok(chapter.nodes.find(n => n.id === '0205Trial20').dialogue
    .some(d => d.objectionLinks.some(l => l.choiceId === '0205Trial20_Choice001')));
  assert.ok(pack('act02/02').annotations['0202Adv12_Choice002']);
  assert.ok(audit.issues.find(i => i.kind === 'unclassified' && i.id === '0103Trial07_Choice001'));
});

test('script order captures the CG and BGM between two lines, including repeated toast positions', () => {
  const scripts = pack('act01/01.media').scripts;
  const cue = scripts['0101Adv04'].events.filter(e =>
    e.after === '0101Adv04_Narrative077' && e.before === '0101Adv04_Narrative078');
  assert.deepEqual(cue.filter(e => ['Still', 'StopBgm', 'PlayBgm'].includes(e.op)).map(e => e.op),
    ['Still', 'StopBgm', 'PlayBgm']);
  assert.equal(cue.find(e => e.op === 'Still').ref, 'Still_010_001');
  const files = cue.find(e => e.op === 'PlayBgm').files;
  assert.match(files[0], /Bgm_012_001_Loop/);
  assert.match(files[1], /Bgm_012_001_Intro/);
  assert.equal(scripts['0101Adv08'].prints.filter(label => label === 'Toast_001').length, 5);
  assert.equal(scripts['0101Adv11'].events.find(e => e.op === 'ChoiceMapArea').ref.length, 4);
});

test('the final chapter uses graph ownership for CG and dialogue', () => {
  assert.equal(index.acts[1].nodes.find(n => n.id === '0205Adv06').chapter, '06');
  const scenes = read('dist/theatre');
  for (const id of ['Still_480_001','Still_380_001']) {
    assert.equal(scenes.find(s => s.id === id).chapter, 11, id);
  }
});

test('tagger backup, single file, merged and fragment round trips preserve custom fields', () => {
  const raw = read('data/annotations.act01');
  const entry = { annotations: raw.trialChoices, linkMerges: { a: ['b'] },
    dialogueAnnotations: { line: { custom: true } }, dialogueGroups: { custom: [1] }, future: [2] };
  const backup = { type: 'manosaba-tagger-backup', version: 1, entries: { file: entry } };
  for (const input of [raw, entry, backup, { choices: [{ choiceId: 'custom', future: false }] }]) {
    const doc = readAnnotations(input, 'test');
    assert.deepEqual(exportOriginal(doc), input);
  }
  assert.throws(() => exportOriginal(readAnnotations(backup, 'test'), 'merged'), /Lossy/);
  assert.throws(() => readAnnotations({ entries: { broken: null } }, 'test'), /broken/);
  const conflict = readAnnotations({ choices: [
    { choiceId: 'x', isCorrect: 'neutral' }, { choiceId: 'x', isCorrect: true },
  ] }, 'test');
  assert.deepEqual(conflict.conflicts[0].fields, ['isCorrect']);
  assert.equal(conflict.records.get('x').value.isCorrect, 'neutral');
});
