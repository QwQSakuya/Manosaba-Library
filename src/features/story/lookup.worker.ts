import people from '../cast/portraits.json';
export type Hit = { section:'story'|'records'|'evidence'; name:string; href:string; caption:string; snippet:string; jp?:boolean };
type Section={act:string;chapter:string;progress:number;scenes:{id:string;title:string;options:[string,string,string][];lines:[string,string,string,string][]}[]};
type Reference={section:'records'|'evidence';id:string;name:string;text:string;progress:number};
type Request={id:number;url:string;query:string;limit:number;scope:'story'|'refs'|'all';offset:number};
const index:{scope:number;key:string;hit:Hit;alt?:string;altKey?:string}[]=[];
let pairs:Record<string,string>={};
function fold(s:string) {
  return s.normalize('NFKC').toLowerCase().replace(/[\u3400-\u9fff]/g,c=>pairs[c]||c).replace(/[\s\p{P}]/gu,'');
}
async function init(url:string) {
  const r=await fetch(url);
  if(!r.ok)throw new Error('lookup');
  const data:{sections:Section[];refs:Reference[];pairs:Record<string,string>}=await r.json();
  pairs=data.pairs;
  const actors=new Map(people.map(p=>[p.id,fold([p.no,p.id,...Object.values(p.name)].join(' '))]));
  actors.set('Warden',fold('Warden 典狱长 典獄長'));
  actors.set('Jailer',fold('Jailer 看守'));
  actors.set('Narrative',fold('Narrative Narrator 旁白 地の文'));
  actors.set('Yuki',fold('Yuki 雪 ユキ'));
  for(const part of data.sections) for(const scene of part.scenes) {
    const prefix=(part.act==='act01'?'Ⅰ':'Ⅱ')+' · '+(part.chapter==='common'?'EX':part.chapter)+'   '+scene.id;
    const href='#story/'+part.act+'/'+scene.id+'/read/';
    const scope=part.progress;
    index.push({scope,key:fold(scene.id+scene.title),hit:{section:'story',name:scene.title,caption:prefix,href:href+'/timeline',snippet:''}});
    for(const [id,zh,ja] of scene.options) {
      if(id==='Common_Return')continue; // Game navigation, not an answer.
      index.push({scope,key:fold(id+zh),alt:ja,altKey:fold(ja),hit:{section:'story',name:'Choice',caption:prefix,
        href:href+id+'/timeline',snippet:zh}});
    }
    scene.lines.forEach(([id,actor,zh,ja],i)=>{
      const key=fold(id)+(actors.get(actor)??fold(actor))+fold(zh);
      index.push({scope,key,alt:ja,altKey:fold(ja),hit:{section:'story',name:actor,caption:prefix+'   ·   '+(i+1),
        href:href+id+'/timeline',snippet:zh}});
    });
  }
  for(const ref of data.refs) index.push({scope:ref.progress,key:fold(ref.name+ref.text+ref.id),
    hit:{section:ref.section,name:ref.name,caption:ref.id,href:'#'+ref.section+'/'+encodeURIComponent(ref.id),snippet:ref.text}});
}
let ready:Promise<void>|undefined;
self.onmessage=async({data}:MessageEvent<Request>)=>{
  const {id,url,query,limit,offset,scope}=data;
  try {
    await (ready??=init(url));
    const words=query.trim().split(/\s+/).map(fold).filter(Boolean);
    const hits:Hit[]=[];
    let total=0, restricted=false;
    if(words.length) for(const item of index) {
      if((scope==='story' && item.hit.section!=='story') || (scope==='refs' && item.hit.section==='story')) continue;
      if(!words.every(q=>item.key.includes(q)||item.altKey?.includes(q))) continue;
      if(item.scope>limit){restricted=true;continue;}
      if(total++<offset || hits.length>=45) continue;
      const jp=words.some(q=>!item.key.includes(q));
      hits.push({...item.hit,jp,snippet:jp?item.alt!:item.hit.snippet});
    }
    self.postMessage({id,hits,total,restricted});
  }catch{ready=undefined; index.length=0; self.postMessage({id,error:true});}
};
