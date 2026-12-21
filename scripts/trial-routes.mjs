// Offline audit and regeneration, using exported Naninovel MonoBehaviour JSON
// and TextAsset .bytes from the owner's copy. Run after building the story packs.
// Only row numbers, choice IDs, exhibit IDs and state transitions are published.
import fs from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2];
if(!dir)throw Error('Pass a directory containing ActXX_ChapterYY_TrialZZ.json and .bytes');
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const routes={};
let sentences=0,options=0,scenes=0;
function compile(n,japanese){
  const id=n.id;
  const file=join(dir,id.replace(/^(\d\d)(\d\d)/,'Act$1_Chapter$2_'));
  const source=read(file+'.json');
  const zh=Object.fromEntries(fs.readFileSync(file+'.bytes','utf8').replaceAll('\r','').split(/^# /gm).slice(1)
    .map(v=>[v.split('\n')[0],v.split('\n').slice(1).filter(x=>!x.startsWith(';')).join('\n').trim()]));
  const dict=source.textMap.idToText;
  const clean=s=>s?.replace(/<\/?link(?:="[^"]*")?>/gi,'').replaceAll('\r','').trim();
  for(const l of [...n.dialogue,...n.trialChoices??[]]){
    const key=l.label??l.id;
    if(key==='Common_Return'||key.startsWith('Toast'))continue;
    assert.equal(clean(l.text),clean(zh[key]),id+' '+key+' zh');
    assert.equal(clean(japanese[key]),clean(dict.values[dict.keys.indexOf(key)]),id+' '+key+' ja');
    if(l.label)sentences++;else options++;
  }
  scenes++;
  if(!n.trialChoices?.length)return;
  const refs=new Map(source.references.RefIds.map(r=>[r.rid,r]));
  const labels=new Map();
  const lines=source.playlist.commands.map(({rid})=>{
    const {type:{class:op},data:a}=refs.get(rid);
    const arg=a.Text?.value?.parts?.[0]?.id||a.ChoiceSummary?.value?.parts?.[0]?.id||
      a.Expression?.value||a.Path?.value?.value?.value||a.Path?.value?.name?.value||'';
    return {at:a.playbackSpot.lineIndex,indent:a.indent,op,arg,profile:a.CategoryNames?.value?.[0]?.value==='Profile'};
  });
  for(const {type,data} of refs.values())if(type.class==='LabelScriptLine'&&!labels.has(data.labelText)){
    labels.set(data.labelText,lines.findIndex(l=>l.at>data.lineIndex));
  }
  const first=lines.findIndex(l=>l.op==='PrintDebateText');
  const flags=[...new Set(lines.filter(l=>l.op==='SetCustomVariable'&&/flag|falg|isPlayed/i.test(l.arg)).map(l=>l.arg.split('=')[0].trim()))];
  const bit=name=>{
    const i=flags.indexOf(name);
    assert.ok(i!==-1,id+' unknown flag '+name);
    return 1<<i;
  };
  const test=(s,state)=>s.split('||').some(group=>group.split('&&').every(term=>{
    const [,neg,key,value]=term.trim().match(/^(!?)(\w+)(?:=(true|false))?$/i);
    return Boolean(state&bit(key))===(!neg&&value?.toLowerCase()!=='false');
  }));
  const rootChoices=[];
  for(const [key,pc] of labels)if(key.startsWith('Objection_')){
    const prompt=n.dialogue.findIndex(l=>l.objectionLinks?.some(o=>o.id===key));
    if(prompt===-1){assert.equal(key,'Objection_01_02_14_07');continue;}
    for(const opt of menu(pc))rootChoices.push({...opt,prompt,link:key});
  }
  function menu(pc){
    const out=[];
    for(let i=pc;i<lines.length;i++){
      const {op,arg}=lines[i];
      if(op==='StopForChoice')return out;
      if(op==='AddChoice'&&arg!=='Common_Return'){
        const go=lines.slice(i+1).find(l=>l.op==='GotoModified');
        assert.ok(labels.has(go.arg),arg);
        out.push({key:arg,pc:labels.get(go.arg)});
      }
    }
    throw Error(id+' missing StopForChoice');
  }
  function evidence(pc){
    const out=[];
    for(let i=pc+1;i<lines.length;i++){
      const {op,arg}=lines[i];
      if(op==='BeginIf'&&arg.includes('chosenEvidenceId')){
        const go=lines.slice(i+1).find(l=>l.op==='GotoModified');
        for(const [,key] of arg.matchAll(/"([^"]+)"/g))out.push({key,pc:labels.get(go.arg)});
      }else if(op==='GotoModified'&&!lines[i].indent||op.startsWith('Print')){
        // Generic rejection. Some hearings deliberately accept no exhibits.
        out.push({key:'*',pc:i});
        break;
      }
    }
    return out;
  }
  const states={};
  const pending=new Set([0]);
  const rows=new Map(n.dialogue.map((l,i)=>[l.label,i]));

  function walk(pc,state,stack=[],main=false){
    let output=[],retry=null,children=[],kind='',toasts=[],visits=0;
    while(pc<lines.length){
      if(++visits>lines.length)throw Error('loop '+id);
      const {op,arg,indent,at,profile}=lines[pc];
      if(op==='BeginIf'&&arg!=='isDebugDirectJump'){
        if(!test(arg,state))while(lines[pc+1]?.indent>indent)pc++;
      }else if(op==='SetCustomVariable'&&/flag|falg|isPlayed/i.test(arg)){
        const [name,value]=arg.split('=').map(s=>s.trim());
        state=value.toLowerCase()==='true'?state|bit(name):state&~bit(name);
      }else if(op==='PrintTextModified'||op==='PrintDebateText'){
        assert.ok(rows.has(arg),arg);
        output.push(rows.get(arg));
      }else if(op==='ShowToastUI'){
        toasts.push([output.length,arg]);
      }else if(op==='GotoModified'){
        if(!labels.has(arg)){assert.ok(arg.startsWith('Act'),id+' '+arg);break;}
        const dest=labels.get(arg);
        if(dest<=pc&&!(indent&&arg==='Judge10-20-4')){
          retry=0;
          // Resume the precise enclosing question, including nested evidence.
          const again=lines.findIndex((l,i)=>i>=dest&&['AddChoice','ChoiceEvidence','PrintDebateText'].includes(l.op));
          const back=stack.indexOf(again);
          if(back>=0)retry=stack.length-back;
          break;
        }
        pc=dest;
        continue;
      }else if(op==='ChoiceEvidence'||op==='AddChoice'){
        assert.ok(stack.length<9,id+' nested loop '+at);
        kind=op==='AddChoice'?'argument':profile?'witness':'evidence';
        const answers=kind==='argument'?menu(pc):evidence(pc);
        children=answers.map(({key,pc:dest})=>({key,...walk(dest,state,[...stack,pc])})).filter(c=>c.rows.length||c.key!=='*');
        break;
      }
      pc++;
    }
    if(!main)pending.add(state);
    return {rows:output,...(children.length?{kind,children}:{}),...(retry==null?{}:{retry}),state,...(toasts.length?{toasts}:{})};
  }
  for(const state of pending){
    const main=walk(first,state,[],true);
    const answers=rootChoices.filter(c=>main.rows.includes(c.prompt)).map(({key,pc,prompt,link})=>({key,prompt,link,...walk(pc,state)}));
    states[state]={rows:main.rows,answers};
  }
  routes[id]=states;
}
for(const act of read('dist/story/index.json').acts)for(const ch of act.chapters){
  const path='dist/story/'+act.id+'/'+ch;
  const ja=read(path+'.ja.json').scripts;
  for(const n of read(path+'.json').nodes)if(/^\d{4}Trial\d+$/.test(n.id))compile(n,ja[n.id]);
}
console.log({scenes,sentences,options,interactive:Object.keys(routes).length});
fs.writeFileSync('data/trial-routes.json','{\n'+Object.keys(routes).sort().map(id=>JSON.stringify(id)+':'+JSON.stringify(routes[id])).join(',\n')+'\n}\n');
