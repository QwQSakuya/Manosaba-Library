import raw from '../../data/raw-index.json';
import { classify, archiveTypes, type Catalogue } from '../features/archive/archive-data';

// Most voice clips share long directory prefixes. Store each directory only once.
export function GET() {
  const folders=new Map<string,number>();
  const rows:Catalogue['rows']=raw.files.map(({path,bytes})=>{
    const cut=path.lastIndexOf('/')+1;
    const prefix=path.slice(0,cut);
    if(!folders.has(prefix)) folders.set(prefix,folders.size);
    return [folders.get(prefix)!,path.slice(cut),bytes,archiveTypes.indexOf(classify(path))];
  });
  return Response.json({directories:Array.from(folders.keys()),rows});
}
