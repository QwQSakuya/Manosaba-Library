import { nameMetrics, nameOrigin, lineHeight } from './typography';
import { sheets, corner, panelLayers, diamond, cue } from './frame';

const [first,second]=sheets;

export interface Artwork {
  name:string; color:string; body:string; size:number; span:number;
  panel:boolean; width:number; mark:boolean; background:string;
}

// Keep the two UI atlases and only the last scene decoded while editing.
export function images() {
  let previous = '';
  const cache = new Map<string,Promise<HTMLImageElement>>();
  function load(src:string) {
    if (src !== first && src !== second && src !== previous) {
      cache.delete(previous);
      previous = src;
    }
    if (!cache.has(src)) {
      const picture = new Image();
      picture.src = src;
      cache.set(src,picture.decode().then(()=>picture).catch(e=>{cache.delete(src); throw e;}));
    }
    return cache.get(src)!;
  }
  return load;
}

const font = (size:number)=> '600 '+size+'px "Noto Serif SC Variable","Yu Mincho",serif';

export function wrap(body:string, limit:number, measure:(text:string)=>number) {
  const lines:string[]=[];
  for (const paragraph of body.replace(/\r/g,'').split('\n')) {
    let row='';
    for (const word of paragraph.match(/[a-zA-Z0-9'’~-]+|./gu) ?? []) {
      if (row && measure(row+word)>limit && !/^[。！？，、；：…,.!?」』）]$/u.test(word)) {
        lines.push(row.trimEnd());
        row='';
        if (word===' ') continue;
      }
      if (word.length>1 && measure(word)>limit) {
        for (const ch of word) {
          if (row && measure(row+ch)>limit) { lines.push(row); row=''; }
          row+=ch;
        }
      } else row+=word;
    }
    lines.push(row.trimEnd());
  }
  return lines;
}

export async function render(canvas:HTMLCanvasElement, art:Artwork, page:number,
  load:ReturnType<typeof images>, cancelled:()=>boolean) {
  const {width,body,size,color,span,background,panel,mark}=art;
  const name=art.name.trim();
  const [a,b,photo] = await Promise.all([
    load(first),load(second),background ? load(background) : null,
    document.fonts.load(font(size), name+body || 'A'),
  ]);
  if (cancelled()) return;
  const c=canvas.getContext('2d')!;
  const height=panel?852:1440;
  canvas.width=width;
  canvas.height=Math.round(height*width/2560);
  c.scale(width/2560,width/2560);
  c.translate(0,height-1440);
  if (photo) {
    const ratio=Math.max(2560/photo.width,1440/photo.height);
    const w=photo.width*ratio,h=photo.height*ratio;
    c.drawImage(photo,(2560-w)/2,(1440-h)/2,w,h);
  }
  function stamp(part:typeof diamond) {
    const {sheet,x,y,w,h,left,top}=part;
    const image=sheet===0?a:b;
    const scale=image.width/4096;
    c.drawImage(image,x*scale,y*scale,w*scale,h*scale,left,top,w,h);
  }
  corner.forEach(stamp);
  panelLayers.forEach(stamp);
  c.fontKerning='none';
  if (name) {
    stamp(diamond);
    const chars=Array.from(name);
    const metrics=nameMetrics(name);
    c.save();
    c.translate(nameOrigin.x,nameOrigin.y);
    let advance=0;
    const runs=chars.map((ch,i)=>{
      const [x,y,size]=metrics?.[i] ?? [advance,0,!i?136:/\s/.test(chars[i-1])?118:73];
      c.font=font(size);
      advance=x+c.measureText(ch).width;
      return {ch,x,y,size};
    });
    c.scale(Math.min(1,1000/advance),1);
    runs.forEach(({ch,x,y,size},i)=>{
      c.font=font(size);
      c.fillStyle=i?'#fff':color;
      c.fillText(ch,x,y);
    });
    c.restore();
  }
  c.font=font(size);
  c.fillStyle='#fff';
  const lines=wrap(body,span,s=>c.measureText(s).width);
  const step=size*lineHeight;
  const count=Math.max(1,1+Math.floor((200-size)/step));
  const total=Math.ceil(lines.length/count);
  const index=Math.min(total-1,Math.max(0,page));
  lines.slice(index*count,(index+1)*count).forEach((line,i)=>
    c.fillText(line,1280-span/2,1163+size*1.151+i*step));
  if (mark) stamp(cue);
  return {index,total};
}
