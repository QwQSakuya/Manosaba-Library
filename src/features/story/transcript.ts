export type Answer = {
  parentChoice?:string|null;
  requiresChoice?:string|null;
  isSpecial?:boolean;
  kind?:string;
  isCorrect: boolean | 'neutral' | null;
  resultRange?: string[] | null;
  evidence?: string;
  witness?: string;
  evidenceBranches?: Answer[];
  witnessBranches?: Answer[];
  childBranches?: Answer[];
  badEndId?: string;
};
export type Line = {label: string; text: string; speaker: string; objectionLinks?:{id:string;text:string}[]};
export type Script = {id:string; dialogue:Line[]; choices:{text:string;isBadEnd:boolean}[];
  trialChoices?: {id:string;text:string}[]};
export type Chapter = {
  nodes: Script[];
  annotations: Record<string,Answer>;
  objections: Record<string,{label:string;optionId?:string;targets:string[]}[]>;
};
export type Cue = {label:string;cursor:number;progress:number;voice?:string;
  events:Media['events'];values:{preview?:string;trigger?:string}};
export type Media = {
  routes?:import('./trial').Routes;
  debate?:{layout:Record<string,[number,number,number]>;buttons:Record<string,string>;offsets:Record<string,number>};
  cues?:Cue[];
  voices: Record<string, {path:string}>;
  events: {channel?:string; ref:unknown; cursor:number; op?:string; files?:unknown}[];
};
export function linkedText(line:Line,media:Media){
  let raw=line.text;
  for(const link of [...line.objectionLinks??[]].reverse()){
    const start=media.debate?.offsets[link.id];
    if(start==null||!raw.startsWith(link.text,start))continue;
    raw=raw.slice(0,start)+'<link="'+link.id+'">'+link.text+'</link>'+raw.slice(start+link.text.length);
  }
  return raw;
}
export function stillAt(media: Media, index: number) {
  return visualAt(media, index).still;
}

export function visualAt(media: Media, index: number) {
  let still: string | undefined;
  let background: string | undefined;
  for (const event of media.events) {
    if (event.cursor > index) continue;
    if (event.channel === 'still' && typeof event.ref === 'string') still = event.ref;
    else if (event.channel === 'background' && typeof event.ref === 'string') background = event.ref;
    else if (event.op === 'HideActors' && event.ref === 'Stills') still = undefined;
  }
  return { still, background };
}

export function nextVisibleIndex(visible: number[], active: number) {
  return visible.find(index => index > active) ?? null;
}
export function previousVisibleIndex(visible: number[], active: number) {
  for (let i = visible.length - 1; i >= 0; i--) if (visible[i] < active) return visible[i];
  return null;
}
export function crossesChoice(cursor: number | undefined, active: number, next: number | null) {
  return cursor != null && active < cursor && next != null && next >= cursor;
}
/** An unvoiced line gets a quiet reading-length fallback timer. */
export function autoDelay(text: string) {
  const length = Array.from(text.replace(/<[^>]*>/g, '')).filter(char => !/\s/.test(char)).length;
  return Math.min(12000, Math.max(2400, 1200 + length * 140));
}

export type SoundAt = { music?: string[]; musicCue?: Media['events'][number]; ambient?: string[]; effects: string[] };
function soundFiles(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item) : [];
}
/** Sound layers are the latest play/stop state at a line, plus one-shot SFX for that line. */
export function soundAt(media: Media, index: number): SoundAt {
  let music: string[] | undefined;
  let musicCue: SoundAt['musicCue'];
  let ambient: string[] | undefined;
  for (const event of media.events) {
    if (event.cursor > index) continue;
    if (event.channel === 'music' || event.channel === 'ambient') {
      const files = soundFiles(event.files);
      if (event.op === 'PlayBgm' && files.length) {
        if (event.channel === 'music') { music = files; musicCue = event; } else ambient = files;
      } else if (event.op === 'StopBgm') {
        if (event.channel === 'music') { music = undefined; musicCue = undefined; } else ambient = undefined;
      }
    }
  }
  const effects = media.events
    .filter(event => event.cursor === index && (event.channel === 'sfx' || event.op === 'PlaySfxModified'))
    .flatMap(event => soundFiles(event.files));
  return { music, musicCue, ambient, effects };
}

export function withCues(source:Media,progress:number):Media {
  if(!source.cues)return source;
  const cues=source.cues.filter(c=>c.progress<=progress);
  const voices={...source.voices};
  const effects=new Set<number>();
  for(const cue of cues){
    if(cue.voice)voices[cue.label]={path:cue.voice};
    if(cue.events.some(e=>e.channel==='sfx'))effects.add(cue.cursor);
  }
  const events=source.events.filter(e=>!effects.has(e.cursor)||e.channel!=='sfx')
    .concat(cues.flatMap(c=>c.events)).sort((a,b)=>a.cursor-b.cursor);
  return {...source,events,voices,cues};
}
