import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {debate,trialTurn,accessiblePhase} from '../src/features/story/trial.ts';
const read=k=>JSON.parse(readFileSync(new URL('../dist/story/'+k+'.json',import.meta.url)));
const trials=new Map();
for(const act of read('index').acts)for(const ch of act.chapters){
  const key=act.id+'/'+ch;
  const chapter=read(key),media=read(key+'.media').scripts,ja=read(key+'.ja').scripts;
  for(const node of chapter.nodes)if(node.trialChoices?.length)
    trials.set(node.id,{node,media:media[node.id],ja:ja[node.id]});
}

test('every scene has a reachable exit, every prompt links to its actual responses in both languages',()=>{
  let choices=0,layouts=0,claims=0;
  const orphan=[];
  for(const [id,{node,media,ja}] of trials){
    const states=new Set([0]),seen=new Set(),spoken=new Set(),links=new Set();
    let success=false;
    layouts+=Object.keys(media.debate.layout).length;
    for(const state of states){
      const g=debate(node,media,state);
      const main=trialTurn(g,0).order;
      for(const i of main)spoken.add(i);
      function visit(r,depth=0){
        assert.ok(r.rows.length,r.id);
        assert.ok(main.includes(r.prompt),r.id);
        assert.ok(node.dialogue[r.prompt].objectionLinks.some(l=>l.id===r.link),r.id);
        links.add(r.link);
        seen.add(r.id);
        for(const i of r.rows){
          assert.ok(!main.includes(i),r.id);
          assert.ok(node.dialogue[i],r.id);
          spoken.add(i);
          assert.equal(trialTurn(g,i,r).order,r.rows);
        }
        if(!r.children.length){
          if(r.retry==null)success=true;
          else {
            assert.ok(r.retry<=depth,r.id);
            states.add(r.state);
          }
        }
        for(const c of r.children)visit(c,depth+1);
      }
      for(const r of g.roots)visit(r);
    }
    for(const [i,line] of node.dialogue.entries()){
      if(!spoken.has(i)&&!line.label.startsWith('Toast'))orphan.push(line.label);
      if(!line.objectionLinks?.length)continue;
      claims++;
      assert.equal(media.debate.layout[line.label]?.length,3,line.label);
      for(const link of line.objectionLinks){
        assert.ok(line.text.includes(link.text),line.label);
        assert.ok(ja[line.label].includes('<link="'+link.id+'">'),line.label);
        assert.ok(links.has(link.id),line.label);
      }
    }
    for(const c of node.trialChoices){
      if(c.id==='Common_Return')continue;
      choices++;
      assert.ok(seen.has(c.id),c.id);
      const phase=accessiblePhase(media,0,undefined,c.id);
      assert.ok(debate(node,media,phase).replies.has(c.id),c.id);
    }
    assert.ok(success,id);
  }
  // Both original jumps at this exhibit bypass Hiro050. Keep it searchable.
  assert.deepEqual(orphan,['0203Trial06_Hiro050']);
  assert.deepEqual([trials.size,choices,layouts,claims],[145,877,1999,467]);
});

test('alternate testimony replaces the old line, and three flags really are required',()=>{
  function graph(id,s=0){const {node,media}=trials.get(id);return debate(node,media,s)}
  const id='0202Trial03';
  const before=graph(id);
  assert.ok(before.testimony.includes(8)&&!before.testimony.includes(9));
  const after=graph(id,before.replies.get(id+'_Choice001').state);
  assert.ok(!after.testimony.includes(8)&&after.testimony.includes(9));
  assert.equal(after.roots.filter(r=>r.prompt===9).length,2);
  for(const [scene,targets,final] of [['0205Trial22',[1,2,3],4],['0201Trial12',[2,5,7],10]]){
    let g=graph(scene);
    const choice=i=>scene+'_Choice'+String(i).padStart(3,'0');
    for(const i of targets){
      assert.ok(!g.replies.has(choice(final)));
      g=graph(scene,g.replies.get(choice(i)).state);
    }
    assert.ok(g.replies.has(choice(final)));
  }
});

test('swapped replies, confluent replies, and a specific wrong exhibit follow the script',()=>{
  const g=id=>debate(trials.get(id).node,trials.get(id).media);
  assert.equal(g('0102Trial05').replies.get('0102Trial05_Choice001').start,37);
  assert.equal(g('0102Trial05').replies.get('0102Trial05_Choice002').start,24);
  assert.deepEqual(g('0101Trial07').replies.get('0101Trial07_Choice002__evidence_1-5').rows,[68,69,70]);
  const r=g('0205Trial07').replies;
  assert.deepEqual(r.get('0205Trial07_Choice004').rows.slice(0,4),[43,44,45,52]);
  assert.deepEqual(r.get('0205Trial07_Choice005').rows.slice(0,4),[46,47,48,52]);
});
