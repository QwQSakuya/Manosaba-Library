import raw from '../../../data/records.json';

export type LoreRecord = {
  id: string;
  title: string;
  category: string;
  paragraphs: string[];
  source: string[];
  aliases?: string[];
  characters?: string[];
  relatedTerms?: string[];
};

export type RuleRecord = {
  id: string;
  num: string;
  title: string;
  sections: { title: string; items: string[] }[];
  source: string[];
};

export const loreRecords = raw.lore as LoreRecord[];
export const ruleRecords = raw.rules as RuleRecord[];
export const loreById = new Map(loreRecords.map(entry => [entry.id, entry]));
export const ruleById = new Map(ruleRecords.map(entry => [entry.id, entry]));
export const recordCategories = ['设定', '艾玛的笔记', '遗留物与文献'];
