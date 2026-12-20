import raw from '../../../data/evidence.json';

export type Evidence = {
  id: string;
  name: string;
  nameZh: string;
  sprite: string;
  category: string;
  act: number;
  chapter: number;
  scene: number;
  w: number;
  h: number;
  relatedNodes: string[];
  description: string;
};

export const evidenceRecords = raw.evidence as Evidence[];
export const evidenceById = new Map(evidenceRecords.map(entry => [entry.id, entry]));
export const evidenceBySprite = new Map(evidenceRecords.map(entry => [entry.sprite, entry]));

// Same progress scale the story atlas uses: act 1 = chapters 1–5,
// act 2 = chapters 1–4 and 6, then common route at 12.
export function evidenceUnlock(entry: Evidence) {
  if (entry.act === 0) return 0;
  return entry.chapter + (entry.act === 2 ? 5 : 0);
}

export function evidenceCode(entry: Evidence) {
  if (entry.act === 0) return '序 · ' + String(entry.scene).padStart(2, '0');
  const act = entry.act === 1 ? 'Ⅰ' : 'Ⅱ';
  return act + ' · ' + entry.chapter + ' · ' + entry.scene;
}

export function evidenceActLabel(entry: Evidence) {
  return entry.act === 0 ? 'prologue' : entry.act === 1 ? 'act1' : 'act2';
}
