export type CharaSummary = { name: string; label?: string; labelEn?: string; mode?: string };
export type CharacterPart = {
  name: string; file: string; size: { w: number; h: number }; pivot: number[];
  pos: { x: number; y: number }; order: number; color: number[]; category?: string;
};
export type CharacterFrame = { name: string; file: string; w: number; h: number };
export type CharacterManifest = {
  character: string; mode?: 'frames' | string; parts?: CharacterPart[]; frames?: CharacterFrame[];
};
export type Picks = { eyes: string | null; mouth: string | null; cheeks: string | null; slots: Record<string, string | null> };

export const SLOT_LABELS: [string, string][] = [
  ['HeadBase', '头部基底'], ['FacialLineDrawing', '头发线稿'], ['HairB', '头发B'],
  ['OptionB_Head', '头部配饰'], ['Blending', '混合层'],
];
export const FACE_CATEGORIES: ['eyes' | 'mouth' | 'cheeks', string][] = [
  ['eyes', '眼睛'], ['mouth', '嘴巴'], ['cheeks', '脸颊'],
];
export const PART_GROUPS: [string, string][] = [
  ['body', '身体'], ['limb', '手 · 脚'], ['effect', '特效'], ['facial', '脸饰'], ['option', '配饰'], ['other', '其他'],
];

export function formatPartName(name: string) {
  return name.replace(/_/g, ' ').replace(/ClippingMask/g, 'Mask').trim();
}
export function slotName(name: string, slot: string) {
  return new RegExp('^' + slot + '(\\d*)$').test(name);
}
// The leading layer family, never the trailing expression/arm number, owns
// compatibility. Eyes01_Tearful_Open02 belongs to head 01.
export function headOf(name:string) {
  return /^(?:HeadBase|Eyes|Mouth|Cheeks|FacialLineDrawing|HairB|Option[BF]_Head|Blending|Sweat|Pale|HairClippingMask|Facial|ClippingMask_(?:Eyes|Facial|Angle))(\d{2})(?:_|$)/.exec(name)?.[1];
}
export function headSets(manifest:CharacterManifest) {
  return (manifest.parts??[]).flatMap(p=>/^HeadBase\d{2}$/.test(p.name)?[p.name.slice(-2)]:[]).sort();
}
export function matchesHead(name:string,head?:string) {
  const family=headOf(name);
  return !head || !family || family===head;
}
export function groupParts(manifest: CharacterManifest,head?:string) {
  const grouped: Record<string, CharacterPart[]> = {};
  for (const part of manifest.parts ?? []) {
    if(matchesHead(part.name,head)) (grouped[part.category ?? 'other'] ??= []).push(part);
  }
  return grouped;
}
function endingNumber(name: string) { const m = name.match(/(\d+)$/); return m ? Number(m[1]) : 0; }
export function pickDefault(list: CharacterPart[]) {
  if (!list.length) return null;
  let best = list[0].name; let bestScore = -1; let bestNumber = 0;
  for (const part of list) {
    const lower = part.name.toLowerCase();
    const m = part.name.match(/^(eyes|mouth|cheeks)(\d+)/i);
    let score = 0;
    if (m && m[2] === '01') score += 100;
    else if (m) score += 40;
    if (lower.includes('normal')) score += 30;
    if (lower.includes('neutral')) score += 25;
    if (lower.includes('open')) score += 10;
    const num = endingNumber(part.name);
    if (score > bestScore || (score === bestScore && num < bestNumber)) {
      bestScore = score; bestNumber = num; best = part.name;
    }
  }
  return best;
}
export function initialPicks(manifest: CharacterManifest, head=headSets(manifest)[0]): Picks {
  const groups = groupParts(manifest,head);
  const picks: Picks = {
    eyes: pickDefault(groups.eyes ?? []), mouth: pickDefault(groups.mouth ?? []),
    cheeks: pickDefault(groups.cheeks ?? []), slots: {},
  };
  for (const [slot] of SLOT_LABELS) {
    const list = (manifest.parts ?? []).filter(part => slotName(part.name, slot));
    if (list.length < 2) continue;
    picks.slots[slot] = list.find(part => matchesHead(part.name,head))?.name ?? null;
  }
  return picks;
}
export function initialVisibility(manifest: CharacterManifest, picks: Picks) {
  const visible: Record<string, boolean> = {};
  for (const part of manifest.parts ?? []) {
    visible[part.file] = !(part.category === 'mask' || part.category === 'facial' || part.category === 'effect');
  }
  for (const part of manifest.parts ?? []) {
    if (part.category === 'limb') visible[part.file] = part.name === 'ArmR01' || part.name === 'ArmL01';
  }
  for (const [slot, pick] of Object.entries(picks.slots)) {
    for (const part of manifest.parts ?? []) {
      if (slotName(part.name, slot)) visible[part.file] = pick === part.name;
    }
  }
  return visible;
}
export function activeParts(manifest: CharacterManifest, picks: Picks, visible: Record<string, boolean>, maskHidden: boolean) {
  const head=headOf(picks.slots.HeadBase??'');
  const out = (manifest.parts ?? []).filter(part => {
    if (!matchesHead(part.name,head)) return false;
    const category = part.category ?? 'other';
    if (category === 'mask' && maskHidden) return false;
    if (category === 'eyes' || category === 'mouth' || category === 'cheeks') {
      return picks[category] === part.name;
    }
    return visible[part.file] !== false;
  });
  return out.sort((a, b) => a.order - b.order);
}
