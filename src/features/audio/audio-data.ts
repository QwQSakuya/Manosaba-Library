import raw from '../../../data/audio-manifest.json';
import voiceDurations from './voice-durations.json';

export type SfxItem = { id: string; file: string; label: string; category: string; size: number };
export type BgmItem = { id: string; file: string; label: string; category: string; size: number };
export type VoiceItem = {
  id: string; scene: string; character: string; characterName: string;
  file: string; externalUrl: string; text: string; duration: number;
  seconds: number; // measured with ffprobe; manifest duration is not reliable
};

export const sfxItems = raw.sfx as SfxItem[];
export const bgmItems = raw.bgm as BgmItem[];
const measured = voiceDurations as Record<string, number>;
export const voiceItems: VoiceItem[] = (raw.voice as Omit<VoiceItem, 'seconds'>[])
  .map(item => ({ ...item, seconds: measured[item.id] ?? 0 }));
export const sfxCategories = [...new Set(sfxItems.map(item => item.category))];
export const bgmCategories = [...new Set(bgmItems.map(item => item.category))];
export const voiceScenes = [...new Set(voiceItems.map(item => item.scene))];
export const voiceCharacters = [...new Set(voiceItems.map(item => item.character))];

export function sceneName(scene: string) {
  if (scene === 'Common') return '共通';
  const match = /^Act0(\d)_Chapter0(\d)$/.exec(scene);
  return match ? '第' + match[1] + '幕 · 第' + Number(match[2]) + '章' : scene;
}

export function voiceLabel(id: string) {
  return voiceItems.find(item => item.id === id)?.characterName ?? id;
}
