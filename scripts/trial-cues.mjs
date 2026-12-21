// Trial Tagger counts choice and toast blocks. Only dialogue labels are stable
// between those blocks and the reader's filtered transcript.
export function cueSheets(document,work) {
  const sheets=new Map();
  if(document===undefined)return sheets;
  if(document?.schemaVersion!==2 || document.work!==work || !document.files ||
     typeof document.files!=='object' || Array.isArray(document.files))throw Error('Invalid trial-cues.v2.json or work ID');
  for(const [file,rows] of Object.entries(document.files)){
    const id=file.replace(/\.(bytes|txt)$/i,'').replace(/^Act(\d+)_Chapter(\d+)_/,'$1$2');
    if(!Array.isArray(rows)||sheets.has(id))throw Error('Invalid or duplicate cue sheet '+file);
    if(rows.length)sheets.set(id,rows);
  }
  return sheets;
}

const channels=['background','still','music','sound','voice'];
const fields=new Set([...channels,'preview','trigger','spoiler']);
export function bindCues(rows,node,assets) {
  const labels=new Map(node.dialogue.map((l,i)=>[l.label,i]));
  const seen=new Set();
  return rows.map(row=>{
    const {blockIndex,label,...values}=row;
    const cursor=labels.get(label);
    const fail=reason=>{throw Error('trial-cues.v2.json '+node.id+' / '+label+' · '+reason);};
    if(cursor===undefined || seen.has(label) || !Number.isInteger(blockIndex) || blockIndex<0)fail('Missing or duplicate dialogue label, or invalid block index');
    seen.add(label);
    for(const [k,v] of Object.entries(values))if(!fields.has(k)||typeof v!=='string')fail('Invalid field '+k);
    const events=[];
    let voice;
    for(const key of channels) {
      const raw=values[key]?.trim();
      if(!raw)continue;
      const ref=raw.replaceAll('\\','/').split('/').pop().replace(/\.(ogg|wav|mp3|webp|png|tga)$/i,'');
      if(key==='voice') {
        voice=assets.voices.get(ref)?.path;
        if(!voice)fail('Unknown voice '+raw);
      } else if(key==='still'||key==='background'){
        if(!assets.sceneIds.has(ref))fail('Unknown image '+raw);
        if(key==='background')events.push({cursor,op:'HideActors',ref:'Stills'});
        events.push({cursor,channel:key,ref});
      } else {
        const sound=assets.sounds.get(ref);
        if(!sound)fail('Unknown sound '+raw);
        const tracks=[sound];
        if(key==='music'&&/_Intro$/.test(ref)){
          const loop=assets.sounds.get(ref.replace(/_Intro$/,'_Loop'));
          if(!loop)fail('Missing loop for '+raw);
          tracks.push(loop);
        }
        const files=tracks.map(x=>x.file?'web/assets/audio/'+x.file:x.path);
        events.push({cursor,op:key==='music'?'PlayBgm':'PlaySfxModified',channel:key==='music'?'music':'sfx',ref,files});
      }
    }
    // Free text is never evaluated. Unrecognized spoiler boundaries require full progress.
    const gate=values.spoiler?.trim();
    const pair=gate?.match(/^([12])\s*\/\s*([1-6])$/);
    const progress=!gate?0:pair&&(pair[1]==='2'||pair[2]!=='6')?(Number(pair[1])-1)*5+Number(pair[2]):12;
    return {label,blockIndex,cursor,values,progress,events,voice};
  });
}
