import {test} from 'node:test';
import assert from 'node:assert/strict';
import { bindCues, cueSheets } from '../scripts/trial-cues.mjs';
import { loadSources,compileStory } from '../scripts/story.mjs';
import { withCues, soundAt,visualAt } from '../src/features/story/transcript.ts';

test('Tagger v2 attaches by label, honors spoiler progress and resolves catalog media',()=>{
  const sources=loadSources();
  const node=sources.acts[0].story.nodes.find(n=>n.id==='0101Trial01');
  const label=node.dialogue[3].label;
  const row={label,blockIndex:7,background:'Background_009_001',still:'Still_330_001',
    voice:'0101Adv02_Ema001',music:'Bgm_008_001_Loop',sound:'Sfx_Common_1',
    spoiler:'2 / 3',trigger:'After testimony',preview:'Look at the door'};
  sources.cues={schemaVersion:2,work:'manosaba',files:{Act01_Chapter01_Trial01:[row]}};
  const media=compileStory(sources).get('act01/01.media').scripts[node.id];
  const hidden=withCues(media,7);
  assert.equal(hidden.cues.length,0);
  assert.deepEqual(hidden.voices,media.voices);
  const enabled=withCues(media,8);
  assert.equal(enabled.cues[0].cursor,3);
  assert.equal(enabled.cues[0].values.preview,row.preview);
  assert.equal(enabled.cues[0].values.trigger,row.trigger);
  assert.match(enabled.voices[label].path,/Ema001\.ogg$/);
  assert.equal(visualAt(enabled,3).still,row.still);
  assert.equal(visualAt(enabled,3).background,row.background);
  assert.match(soundAt(enabled,3).music[0],/Bgm_008_001_Loop/);
  assert.equal(soundAt(enabled,3).effects.length,1);
  assert.throws(()=>bindCues([{...row,still:'Profile_Noah'}],node,sources.assets),/Unknown image/);
  assert.equal(bindCues([{...row,spoiler:'1 / 6'}],node,sources.assets)[0].progress,12);
  assert.throws(()=>bindCues([row,row],node,sources.assets),/duplicate/);
  assert.throws(()=>bindCues([{...row,voice:'bad'}],node,sources.assets),/Unknown voice/);
  assert.throws(()=>bindCues([{...row,label:'bad'}],node,sources.assets),/Missing/);
  assert.throws(()=>cueSheets(sources.cues,'different'),/work ID/);
});
