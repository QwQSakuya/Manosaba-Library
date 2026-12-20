export type ArchiveFile = { path: string; bytes: number; type: string };

export const archiveTypes = ['图片', '语音', 'BGM', '音效', '音频', '视频', '模型', '字体', '数据/脚本'];

export function classify(path: string) {
  const p = path.toLowerCase();
  if (p.includes('/audio/voice/')) return '语音';
  if (p.includes('/audio/bgm/')) return 'BGM';
  if (p.includes('/audio/sfx/')) return '音效';
  if (/\.(tga|png|webp)$/.test(p)) return '图片';
  if (/\.(m4v|mp4)$/.test(p)) return '视频';
  if (/\.(glb|fbx)$/.test(p)) return '模型';
  if (/\.(otf|ttf)$/.test(p)) return '字体';
  if (/\.(ogg|wav|mp3)$/.test(p)) return '音频';
  return '数据/脚本';
}

export type Catalogue = {
  directories: string[];
  rows: [folder:number, name:string, bytes:number, category:number][];
};

export function unpack({directories,rows}:Catalogue) {
  const counts:Record<string,number>={};
  let total=0;
  const files=rows.map(([folder,name,bytes,category])=>{
    const type=archiveTypes[category];
    const path=directories[folder]+name;
    counts[type]=(counts[type]??0)+1;
    total+=bytes;
    return {type,path,bytes,search:path.toLowerCase()};
  });
  return {files,counts,total};
}

export const archiveBase = 'https://r2.manosaba-library.com';

export function archiveUrl(path: string) {
  return archiveBase + '/' + path.split('/').map(encodeURIComponent).join('/');
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
}
