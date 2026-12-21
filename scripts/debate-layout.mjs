// Optional regeneration from the owner's localized Naninovel scripts.
// Pass the root of the Act*_Chapter* folders. Only stage directions are saved.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.argv[2];
if(!root)throw Error('Expected localization directory');
const records={};
for(const rel of readdirSync(root,{recursive:true}).filter(x=>/Trial.*\.bytes$/.test(x))){
  const script=readFileSync(join(root,rel),'utf8');
  const text=Object.fromEntries(script.replaceAll('\r','').split(/^# /gm).slice(1).map(block=>{
    const [label,...lines]=block.split('\n');
    return [label,lines.filter(l=>!l.startsWith(';')).join('\n').trim()];
  }));
  for(const [,label,command,args] of script.matchAll(/^# (\w+_\w+)\r?\n(?:; > (?!@).*\r?\n)*; > @(printDebate|choice) (.*)$/gm)){
    const [scene]=label.split('_');
    if(!/^\d{4}Trial\d+$/.test(scene))continue;
    const kind=args.match(/button:ChoiceButtons\/Trial\/(\w+)/)?.[1];
    if(command==='choice'&&(!kind||kind==='Cancel'))continue;
    const entry=records[scene]??={layout:{},buttons:{},offsets:{}};
    if(command==='choice')entry.buttons[label]=kind;
    else {
      const [,x=50,y=50]=args.match(/pos:([\d.]+),([\d.]+)/)??[];
      entry.layout[label]=[Number(x),Number(y),Number(args.match(/roll:([-\d.]+)/)?.[1]??0)];
      // Some lines repeat a phrase before the actual clickable occurrence.
      const raw=text[label];
      let tags=0;
      for(const match of raw.matchAll(/<link="([^"]+)">([\s\S]*?)<\/link>/g)){
        entry.offsets[match[1]]=match.index-tags;
        tags+=match[0].length-match[2].length;
      }
    }
  }
}
if(Object.keys(records).length<145)throw Error('Incomplete trial scripts');
writeFileSync('data/debate-layout.json','{\n'+Object.keys(records).sort().map(key=>JSON.stringify(key)+':'+JSON.stringify(records[key])).join(',\n')+'\n}\n');
