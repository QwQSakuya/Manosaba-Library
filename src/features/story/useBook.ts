import { useEffect, useState } from 'react';

// Keep a few recent chapters and share in-flight loads when crossing scene boundaries.
const books=new Map<string,unknown>();
const pending=new Map<string,Promise<unknown>>();
function load(path:string) {
  if(books.has(path))return Promise.resolve(books.get(path));
  const existing=pending.get(path);
  if(existing)return existing;
  const task=fetch(import.meta.env.BASE_URL.replace(/\/?$/, '/')+'story/'+path+'.json')
    .then(r=>{if(!r.ok)throw new Error(path);return r.json();})
    .then(value=>{
      books.set(path,value);
      if(books.size>13)books.delete(books.keys().next().value!);
      return value;
    }).finally(()=>pending.delete(path));
  pending.set(path,task);
  return task;
}
export function prefetchBook(key:string) {
  for(const suffix of ['', '.media','.ja'])void load(key+suffix).catch(()=>{});
}
export function useBook<T>(path:string) {
  const [value,set]=useState<{path:string;data?:T;error?:boolean}>();
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let current=true;
    load(path).then(data=>{if(current)set({path,data:data as T});})
      .catch(()=>{if(current)set({path,error:true});});
    return ()=>{current=false;};
  },[path,attempt]);
  return {data:(books.get(path) as T|undefined)??(value?.path===path?value.data:undefined),
    error:value?.path===path&&value.error,retry:()=>{set(undefined);retry(n=>n+1);}};
}
