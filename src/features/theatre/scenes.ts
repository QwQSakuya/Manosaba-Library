// Curated starting set from the approved theatre prototype.
const locations = [
  ['009_001', 'Corridor', '红毯长廊'],
  ['012_001', 'Library', '图书室'],
  ['013_001', 'Tribunal', '审判庭'],
  ['001_001', 'Prison', '地下牢房'],
  ['010_001', 'Grand Hall', '玄关大厅'],
  ['011_001', 'Parlor', '会客厅'],
  ['006_001', 'Dining Hall', '食堂'],
  ['017_002', 'Moonlight', '月夜森林'],
  ['019_001', 'Gateway', '石砌门廊'],
  ['007_002', 'Daylight', '窗前日光'],
  ['003_001', 'Passage', '地下走廊'],
  ['016_001', 'Meadow', '花原'],
  ['023_001', 'Shelter', '木屋'],
] as const;

import manifest from '../../../data/gallery-manifest.json';
import references from './references.json';
import { theatreChapters } from '../../../scripts/story.mjs';
import type { Locale } from '../../i18n/interface';

const files = import.meta.glob<string>(
  '../../../assets/cg/{background,stills,kari}/**/*.webp',
  { eager: true, query: '?url&no-inline', import: 'default' },
);

function asset(name: string) {
  const url = files['../../../assets/cg/' + name];
  if (!url) throw new Error('Missing theatre image: ' + name);
  return url;
}

const traditional = ['紅毯長廊','圖書室','審判庭','地下牢房','玄關大廳','會客廳','食堂','月夜森林','石砌門廊','窗前日光','地下走廊','花原','木屋'];
const japanese = ['赤絨毯の廊下','図書室','裁判所','地下牢','玄関ホール','応接室','食堂','月夜の森','石造りの門','窓辺の光','地下通路','花畑','山小屋'];

export type Category = 'background' | 'stills' | 'kari' | 'ending';
export interface Scene {
  id: string;
  category: Category;
  title: string;
  names: Record<Locale, string>;
  image: string;
  thumb: string;
  chapter: number;
  nodes: string[];
  featured: boolean;
}

// Chapter numbers represent completed chapters. 12 means cleared including extras.
const order = new Map<string, string[]>();
const chapters = theatreChapters();
function sequence(node: string) {
  const section = chapters.get(node);
  return section ? section.progress * 3 + section.stage : Infinity;
}
for (const [node, ids] of Object.entries(references).sort(([a], [b]) => sequence(a) - sequence(b))) {
  for (const id of ids) {
    if (!order.has(id)) order.set(id, []);
    order.get(id)!.push(node);
  }
}
const entries = new Map<string, Scene>();
const labels = {
  background: ['场景', '場景', '背景', 'Scene'],
  stills: ['剧情', '劇情', 'スチル', 'Still'],
  kari: ['事件', '事件', 'イベント', 'Event'],
  ending: ['结局', '結局', 'エンディング', 'Ending'],
};
for (const item of manifest.items) {
  if (!Object.hasOwn(labels, item.category) || item.id.startsWith('sactx-')) continue;
  const category = item.category as Category;
  const id = item.id;
  const nodes = order.get(id) ?? [];
  // Finishing a chapter does not imply the reader visited its bad endings.
  const chapter = chapters.get(nodes[0])?.progress ?? 12;
  const index = locations.findIndex(row => 'Background_' + row[0] === id);
  const tag = id.slice(id.indexOf('_') + 1).replaceAll('_', '·');
  const [cn, tw, jp, en] = labels[category].map(label => label + ' ' + tag);
  const featured = index >= 0;
  const names = featured
    ? { 'zh-Hans': locations[index][2], 'zh-Hant': traditional[index], ja: japanese[index], en: locations[index][1] }
    : { 'zh-Hans': cn, 'zh-Hant': tw, ja: jp, en };
  if (entries.has(id)) throw new Error('Duplicate scene: ' + id);
  entries.set(id, { id, category, featured, title: featured ? names.en : labels[category][3],
    names, image: asset(item.file), thumb: asset(item.thumb), chapter, nodes });
}
export const scenes = locations.map(([key]) => {
  const scene = entries.get('Background_' + key);
  if (!scene) throw new Error('Missing featured scene ' + key);
  return scene;
});
const chronology = new Map([...order.keys()].map((id, i) => [id, i]));
export const catalog = [...entries.values()].sort((a, b) =>
  a.chapter - b.chapter || (chronology.get(a.id) ?? Infinity) - (chronology.get(b.id) ?? Infinity));
