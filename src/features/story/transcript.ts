export type Answer = {
  isCorrect: boolean | 'neutral' | null;
  resultRange?: string[] | null;
  evidence?: string;
  witness?: string;
  evidenceBranches?: Answer[];
  witnessBranches?: Answer[];
  childBranches?: Answer[];
  badEndId?: string;
};
export type Line = {label: string; text: string; speaker: string};
export type Script = {id:string; dialogue:Line[]; choices:{text:string;isBadEnd:boolean}[];
  trialChoices?: {id:string;text:string}[]};
export type Chapter = {
  nodes: Script[];
  annotations: Record<string,Answer>;
  objections: Record<string,{label:string;targets:string[]}[]>;
};
export type Media = {
  voices: Record<string, {path:string}>;
  events: {channel?:string; ref:unknown; cursor:number; op?:string; files?:unknown}[];
};
export function responses(node: Script, chapter: Chapter) {
  const positions = new Map(node.dialogue.map((l,i) => [l.label,i]));
  const hide = new Set<number>();
  const answers: {id:string; name:string; answer: Answer; start:number}[] = [];
  function visit(id:string, name:string, answer: Answer, wrong:boolean) {
    if (!answer) return;
    const [from,to] = answer.resultRange ?? [];
    const start = positions.get(from);
    const end = positions.get(to);
    const omit = wrong || answer.isCorrect === false;
    if (omit && start != null && end != null) {
      for (let i=start; i<=end; i++) hide.add(i);
    }
    answers.push({ id, name, answer, start:start ?? -1 });
    for (const part of [...answer.witnessBranches ?? [], ...answer.evidenceBranches ?? [], ...answer.childBranches ?? []]) {
      visit(id, part.witness || part.evidence || name, part, omit);
    }
  }
  for (const item of node.trialChoices ?? []) {
    visit(item.id, item.text, chapter.annotations[item.id], false);
  }
  // A wrong reply's range can overlap a correct evidence/witness range
  // (0101Trial07 and two 0102 trials). Explicit correct ranges stay readable
  // so main-path reading never loses its own answer.
  for (const { answer } of answers) {
    if (answer.isCorrect !== true) continue;
    const [from,to] = answer.resultRange ?? [];
    const start = positions.get(from), end = positions.get(to);
    if (start == null || end == null) continue;
    for (let i=start; i<=end; i++) hide.delete(i);
  }
  return { hide, answers, positions };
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
