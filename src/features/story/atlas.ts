import type { Scene } from '../theatre/scenes';

export interface Entry {
  id: string;
  parentId: string | null;
  chapter: string;
  title: string;
  type: 'chapter'|'adv'|'tr'|'ti'|'bd';
  lines: number;
  choices: number;
  trialChoices: number;
}
export type Act = { id: string; nodes: Entry[]; edges: {
  from: string; to: string; kind: string; cursor?: number; option?: number; choiceId?: string;
}[] };
export type Atlas = { acts: Act[] };
export type View = 'timeline'|'scroll'|'read';
export type Place = { act: string; node: string; view: View; line: string; origin: 'timeline'|'scroll' };
export const pad = (n: number) => String(n).padStart(2,'0');
export function parse(hash: string): Place {
  const [,act,node,view,line,origin] = hash.split('/');
  return { act: act === 'act02' ? act : 'act01', node: node || '',
    view: view === 'read' || view === 'scroll' ? view : 'timeline',
    line: line || '', origin: view === 'scroll' || (view === 'read' && origin === 'scroll') ? 'scroll' : 'timeline' };
}
export function link(p: Place) {
  return ['#story', p.act, p.node, p.view, p.line, p.view === 'read' ? p.origin : ''].join('/').replace(/\/+$/, '');
}

export function volumes(acts: Act[]) {
  return acts.flatMap(act => act.nodes.filter(n => n.type === 'chapter').flatMap(section => {
    const list = act.nodes.filter(n => n.parentId === section.id && (n.type !== 'bd' || section.chapter === 'common'));
    if (!list.length) return [];
    const common = section.chapter === 'common';
    const phase = common ? 'bad' : section.id.endsWith('After') ? 'after' :
      section.id.endsWith('Trial') ? 'trial' : 'daily';
    const progress = common ? 12 : Number(section.chapter) + (act.id === 'act02' ? 5 : 0);
    const branches = act.nodes.filter(n => n.type === 'bd' && list.some(p => p.id === n.parentId));
    const group = { act, section, list, phase, progress, branches } as const;
    // Two common endings attach directly to the last trial without a known choice.
    const extras = act.nodes.filter(n => n.parentId === section.id && n.type === 'bd' && !common);
    if (!extras.length) return [group];
    return [group, { act, section: { ...section, id:section.id+'Extra' }, list:extras, phase:'bad', progress, branches:[] } as const];
  }));
}
export type Volume = ReturnType<typeof volumes>[number];

// Timeline order places attached outcomes immediately after their source.
export function chronology(books:Volume[], limit:number) {
  return books.flatMap(v=>{
    if(v.progress>limit) return [];
    return v.list.flatMap((node,i)=>{
      const events = [{v,node,index:i,lead:i===0,fork:0}];
      v.branches.forEach((branch,j)=>{
        if(branch.parentId===node.id)
          events.push({v,node:branch,index:v.list.length+j,lead:false,fork:events.length});
      });
      return events;
    });
  });
}

export function volumeAt(books:Volume[], place:Place) {
  return books.find(v => v.act.id === place.act && (v.section.id === place.node ||
    v.list.some(n => n.id === place.node) || v.branches.some(n => n.id === place.node)))
    ?? books.find(v => v.act.id === place.act && v.section.id === place.node+'Trial')
    ?? books.find(v => v.act.id === place.act)!;
}

export function adjacent(books:Volume[], book:Volume, delta:number, chapters:number) {
  let i = books.indexOf(book) + delta;
  while (books[i]?.phase === 'bad' && book.phase !== 'bad') i += delta;
  const to = books[i];
  return to?.act === book.act && to.progress <= chapters ? to : undefined;
}

// Reading can pass from Act I to Act II. The illustrated scroll stays inside its act.
export function nextReadingVolume(books:Volume[], book:Volume, limit:number) {
  if (book.phase==='bad') return;
  const next=books.slice(books.indexOf(book)+1).find(v=>v.phase!=='bad');
  return next && next.progress<=limit ? next : undefined;
}

export function advance(books:Volume[], place:Place, delta:number, chapters:number):Place {
  const v = volumeAt(books,place);
  const parent = v.branches.find(n=>n.id===place.node)?.parentId;
  const index = Math.max(0,v.list.findIndex(n=>n.id===place.node));
  const next = parent || v.list[index+delta]?.id || adjacent(books,v,delta,chapters)?.list.at(delta<0 ? -1 : 0)?.id;
  return next ? { ...place, node:next, line:'' } : place;
}

// Chapter one uses the captions and editorial cover selections from the approved scroll.
const captions = '这里是囚牢|噩梦初醒|敞开的门|玄关大厅|血染会客厅|囚犯编号|晚餐通知|食堂初聚|放风时间|清晨来客|娱乐室|图书室|医务室|地下深处|又过一日|淋浴房|第四日|躲藏之后|晚餐之后|争执平息|深夜问诊|次日清晨|十一人|目击现场|湖边调查|消失的弩枪|大厅巡逻|医务室再访|食堂调查|娱乐室再访|淋浴房调查|钟声响起|保护蕾雅|跟随看守|表示同意|逃往招待所|先跑起来|摇了摇头|玩笑成真|若有所思'.split('|');
const english = 'Captivity|Awakening|The Open Door|Arrival|The Massacre|Prisoners|A Message|The Gathering|Recess|Daybreak|Recreation|The Library|Infirmary|The Depths|Another Day|The Showers|The Fourth Day|Hide and Seek|After Dinner|The Quarrel|Night Visit|Morning|Eleven|The Scene|By the Lake|The Crossbow|Patrol|A Second Visit|The Dining Hall|The Lounge|The Search|The Bell|Protection|In Pursuit|Consent|Retreat|Escape|Silence|A Cruel Joke|Hesitation'.split('|');
const covers = 'S140_001 S490_001 003_001 010_001 S010_002 021_001 009_002 006_001 009_001 007_002 005_001 012_001 029_001 026_001 019_001 030_001 017_001 022_001 009_002 011_001 029_002 009_001 011_001 028_002 028_001 011_001 010_001 029_001 006_001 005_002 030_002 013_001'.split(' ');
export function illustrate(v: Volume, images: Scene[], featured: Scene[]) {
  const byId = new Map(images.map(s => [s.id, s]));
  const entries = [...v.list, ...v.branches];
  return entries.map((n, i) => {
    const compiled = v.section.id === 'A1C1';
    const cover = compiled ? covers[i] : '';
    const still = images.find(s => s.category === 'stills' && s.nodes.includes(n.id));
    const bg = images.find(s => s.category === 'background' && s.nodes.includes(n.id));
    const image = (cover && byId.get(cover.startsWith('S') ? cover.replace('S','Still_') : 'Background_' + cover))
      || still || bg || featured[v.phase === 'trial' ? 2 : i % featured.length];
    const title = compiled ? captions[i] : n.title.replace(/^(?:Adv|Trial|Bad)\d+\s*/, '').replace(/[，。]$/, '') || n.id;
    const name = compiled ? english[i] : n.type === 'bd' ? 'Bad End' : v.phase === 'trial' ? 'The Trial' :
      v.phase === 'after' ? 'Aftermath' : 'Chapter ' + v.section.chapter;
    return { ...n, title, name, image, number: n.id.slice(-2),
      code: (n.type === 'bd' ? 'BAD' : n.type === 'adv' ? 'ADV' : 'TRIAL') + ' ' + n.id.slice(-2) };
  });
}
export type Frame = ReturnType<typeof illustrate>[number];
