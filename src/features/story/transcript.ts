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
  events: {channel?:string; ref:unknown; cursor:number}[];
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
  return { hide, answers, positions };
}
export function stillAt(media: Media, index: number) {
  return media.events.findLast(e => e.channel === 'still' && e.cursor <= index &&
    typeof e.ref === 'string' && e.ref.startsWith('Still_'))?.ref;
}
