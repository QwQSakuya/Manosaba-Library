import type {Media,Script} from './transcript';

type Kind='argument'|'witness'|'evidence';
type Path={
  key:string; rows:number[]; state:number; kind?:Kind; children?:Path[];
  // Zero goes back to testimony. A positive value counts enclosing questions.
  retry?:number; prompt?:number; link?:string; toasts?:[number,string][];
};
export type Routes=Record<number,{rows:number[];answers:Path[]}>;
export type Reply={
  id:string; name:string; kind:Kind; start:number; end:number; rows:number[];
  parent?:Reply; children:Reply[]; prompt:number; link:string; alternate:boolean;
  retry?:number; state:number; notices:Map<number,string>;
};
export type Debate=ReturnType<typeof debate>;

// Row lists follow the game jumps. Several responses converge on a common
// ending after skipping siblings, so an inclusive range cannot describe them.
export function debate(node:Script,media:Media,state=0){
  const routes=media.routes;
  const phase=routes?.[state]??routes?.[0];
  const testimony=phase?.rows??node.dialogue.map((_,i)=>i);
  const replies=new Map<string,Reply>();
  const owner=new Map<number,Reply>();
  const choices=new Map(node.trialChoices?.map(c=>[c.id,c.text]));
  function add(path:Path,kind:Kind,parent?:Reply):Reply{
    const {rows,key}=path;
    const id=kind==='argument'?key:parent!.id+'__'+kind+'_'+key;
    const notices=new Map<number,string>();
    for(const [offset,label] of path.toasts??[]){
      const text=node.dialogue.find(l=>l.label===label)?.text;
      if(text)notices.set(rows[Math.max(0,offset-1)],text);
    }
    const reply:Reply={
      id,name:choices.get(key)??key,kind,rows,start:rows[0],end:rows[rows.length-1],
      prompt:path.prompt??parent!.prompt,link:path.link??parent!.link,
      alternate:key==='*',retry:path.retry,state:path.state,notices,parent,children:[],
    };
    replies.set(id,reply);
    for(const row of rows)if(!owner.has(row))owner.set(row,reply);
    reply.children=path.children?.map(child=>add(child,path.kind!,reply))??[];
    return reply;
  }
  const roots=phase?.answers.map(a=>add(a,'argument'))??[];
  return {testimony,replies,owner,roots,state};
}

// Direct links and search results can point inside an unlocked version.
// Prefer the current phase, then the first reachable phase containing it.
export function accessiblePhase(media:Media,state:number,line:number|undefined,choice?:string){
  if(!media.routes||(line==null&&!choice))return state;
  function has(path:Path):boolean{
    return (choice?path.key===choice:path.rows.includes(line!))||!!path.children?.some(has);
  }
  const contains=(s:number)=>media.routes![s]?.rows.includes(line!)||media.routes![s]?.answers.some(has);
  return contains(state)?state:Number(Object.keys(media.routes).find(s=>contains(+s))??state);
}

export function trialTurn(graph:Debate,active:number,selected?:Reply){
  const current=selected?.rows.includes(active)?selected:graph.owner.get(active);
  const rows=current?.rows??graph.testimony;
  const finished=active===rows.at(-1);
  return {current,finished,order:rows.includes(active)?rows:[active],
    options:finished?current?.children??[]:[],retry:current?.retry!=null&&finished};
}
