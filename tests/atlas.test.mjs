import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { volumes, illustrate, parse, link, advance, volumeAt } from '../src/features/story/atlas.ts';
import { debate } from '../src/features/story/trial.ts';
import { stillAt } from '../src/features/story/transcript.ts';
import { firstSpeaker, heading } from '../src/features/story/captions.ts';

const read = name => JSON.parse(readFileSync(new URL('../dist/' + name + '.json', import.meta.url), 'utf8'));
const { acts } = read('story/index');
const books = volumes(acts);
const art = read('theatre');
const featured = art.filter(s => s.featured);

test('each dialogue node is reachable exactly once per act, including bad endings and common scripts', () => {
  for (const act of acts) {
    const groups = books.filter(b => b.act === act);
    const playable = groups.flatMap(v => [...v.list, ...v.branches]);
    assert.deepEqual(playable.map(n=>n.id).sort(), act.nodes.filter(n=>n.lines).map(n=>n.id).sort());
    for (const v of groups) {
      const available = art.filter(s => s.featured || s.chapter <= v.progress);
      const frames = illustrate(v,available,featured);
      for (const f of frames) {
        assert.ok(f.title && f.name && available.includes(f.image), f.id);
        if (f.id === '0205Adv06') assert.equal(v.progress,11);
        if (f.chapter === 'common') assert.equal(v.progress,12);
      }
    }
  }
});

test('reader deep links retain line, act and source view', () => {
  for (const act of acts) {
    for (const node of act.nodes.filter(n => n.lines)) {
      for (const origin of ['timeline','scroll']) {
        const place = {act:act.id, node:node.id, view:'read', origin, line:node.id + '_Ema003'};
        assert.deepEqual(parse(link(place)), place);
      }
    }
  }
});

test('trial covers, visible dialogue and alternative response ranges match every script', () => {
  let count = 0, trials = 0, choices = 0;
  for (const act of acts) for (const c of act.chapters) {
    const key = 'story/'+act.id+'/'+c;
    const chapter = read(key);
    const media = read(key+'.media').scripts;
    for (const node of chapter.nodes.filter(n=>n.dialogue)) {
      const graph = debate(node, media[node.id]);
      count += new Set(node.dialogue.map(l=>l.label)).size;
      assert.ok(graph.testimony.length > 0);
      assert.ok(media[node.id].voices && media[node.id].events);
      if (!node.id.startsWith('Common') && node.parentId !== 'A1C1' && !node.id.startsWith('0101Bad')) {
        assert.ok(heading(node.id),node.id);
      }
      if (node.type === 'tr' || node.type === 'ti') {
        trials++;
        assert.ok(heading(node.id), node.id);
        assert.equal(firstSpeaker(node.id),node.dialogue[0].speaker);
        for (const item of node.trialChoices ?? []) {
          if (item.id === 'Common_Return') continue;
          choices++;
          const result = Object.keys(media[node.id].routes).map(state=>debate(node,media[node.id],+state).replies.get(item.id)).find(Boolean);
          assert.ok(result && result.start >= 0, item.id);
        }
      }
      for (const edge of act.edges.filter(e=>e.from===node.id && e.kind==='choice')) {
        assert.ok(edge.cursor>0 && edge.cursor<node.dialogue.length);
        assert.ok(node.choices[edge.option]);
      }
      if (node.id === '0101Adv01') {
        assert.equal(stillAt(media[node.id],22),'Still_140_001');
        assert.equal(stillAt(media[node.id],23),'Still_140_002');
      }
    }
  }
  assert.equal(count,33706);
  assert.equal(choices,877);
  assert.equal(trials,166);
});

test('rapid steps preserve ordering and avoid entering endings or locked chapters', () => {
  let p = parse('#story/act01/0101Adv05/scroll');
  for (let i=0;i<16;i++) p = advance(books,p,1,1);
  assert.equal(p.node,'0101Adv22');
  assert.equal(advance(books,parse('#story/act01/0101Adv36'),1,1).node,'0101Adv36');
  assert.equal(advance(books,parse('#story/act02/0206Trial10'),1,12).node,'0205Adv06');
  assert.equal(volumeAt(books,parse('#story/act02/A2C6')).list[0].id,'0206Trial00');
});
