import { Converter } from 'opencc-js';
import { compileStory } from '../../scripts/story.mjs';
import { volumes, illustrate, type Atlas } from '../features/story/atlas';
import { heading } from '../features/story/captions';
import type { Chapter } from '../features/story/transcript';
import people from '../features/cast/portraits.json';
import { evidenceRecords, evidenceUnlock } from '../features/evidence/evidence-data';
import { loreRecords, ruleRecords } from '../features/records/records-data';

const clean=(s:string='')=>s.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();

export function GET() {
  const files=compileStory();
  const books=volumes((files.get('index') as Atlas).acts);
  const sections=books.map(book=>{
    const prefix=book.act.id+'/'+book.section.chapter;
    const zh=files.get(prefix) as Chapter;
    const ja=files.get(prefix+'.ja').scripts;
    return { act:book.act.id, progress:book.progress, chapter:book.section.chapter,
      scenes:illustrate(book,[],[]).map(scene=>{
        const script=zh.nodes.find(n=>n.id===scene.id)!;
        const choices=book.act.edges.filter(edge=>edge.kind==='choice'&&edge.from===scene.id&&edge.choiceId)
          .map(edge=>({id:edge.choiceId!,text:script.choices[edge.option!].text}));
        const options=[...choices,...(script.trialChoices??[])].map(c=>[c.id,clean(c.text),clean(ja[scene.id]?.[c.id])]);
        return {id:scene.id,title:heading(scene.id)??scene.title,options,lines:script.dialogue.map(l=>
          [l.label,l.speaker,clean(l.text),clean(ja[scene.id]?.[l.label])])};
      })};
  });
  const refs=[
    ...evidenceRecords.map(e=>({section:'evidence',id:e.id,name:e.nameZh||e.name,
      text:[e.name,e.sprite,e.description].join(' '),progress:evidenceUnlock(e)})),
    ...loreRecords.map(e=>({section:'records',id:e.id,name:e.title,
      text:[...(e.aliases??[]),...e.paragraphs].join(' '),progress:12})),
    ...ruleRecords.map(e=>({section:'records',id:e.id,name:e.title,
      text:e.sections.flatMap(s=>[s.title,...s.items]).join(' '),progress:12})),
  ];
  // Ship only character pairs used in this corpus. Keep the full OpenCC tables on the build host.
  const trad=Converter({from:'cn',to:'tw'}), simple=Converter({from:'tw',to:'cn'});
  const pairs:Record<string,string>={};
  for(const ch of new Set(JSON.stringify([sections,refs,people]))) {
    if(!/[\u3400-\u9fff]/.test(ch)) continue;
    const a=simple(ch), b=trad(ch);
    if(a!==ch) pairs[ch]=a;
    if(b!==ch) pairs[b]=a;
  }
  return Response.json({sections,refs,pairs});
}
