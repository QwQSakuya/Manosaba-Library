import {flushSync} from 'react-dom';

const print = '.time-event[aria-current=true] img, .leaves button[aria-current=true] img:first-child';
const ease='cubic-bezier(.19,.84,.22,1)';

// The image travels independently of the live controls. A second turn takes over immediately.
export function turnEdition(change:()=>void) {
  const art=document.querySelector<HTMLImageElement>(print);
  const from=art?.getBoundingClientRect();
  const running: Animation[]=[];
  let sheet:HTMLImageElement|undefined;
  function run(el:Element, frames:Keyframe[], duration:number,delay=0) {
    const animation=el.animate(frames,{duration,delay,easing:ease,fill:'backwards'});
    running.push(animation);
    return animation;
  }
  flushSync(change);
  const dest=document.querySelector<HTMLImageElement>(print);
  const to=dest?.getBoundingClientRect();
  const timeline=!!document.querySelector('.cartography');
  if(art&&from&&dest&&to&&from.width&&to.width&&from.bottom>0&&from.top<innerHeight) {
    const flying=sheet=art.cloneNode(false) as HTMLImageElement;
    flying.removeAttribute('loading');
    flying.className='travelling-print';
    flying.alt='';
    Object.assign(flying.style,{position:'fixed',inset:'0 auto auto 0',objectFit:'cover',
      pointerEvents:'none',zIndex:'20',width:to.width+'px',height:to.height+'px',transformOrigin:'0 0'});
    document.body.append(flying);
    const travel=run(flying,[
      {transform:'translate('+from.x+'px,'+from.y+'px) scale('+from.width/to.width+','+from.height/to.height+')',opacity:1},
      {opacity:.97,offset:.58},
      {transform:'translate('+to.x+'px,'+to.y+'px)',opacity:0}
    ],640);
    travel.onfinish=()=>flying.remove();
  }
  const surface=document.querySelector(timeline?'.cartography':'.sheets');
  if(surface) {
    run(surface,[{opacity:.18,clipPath:'inset(0 0 0 0)'},{opacity:1}],420);
    const pieces=surface.querySelectorAll(timeline?'.act-track,.scene-roll,.axis-nav':'.mast,.legend,.leaves button');
    pieces.forEach((item,i)=>{
      const d=Number((item as HTMLElement).style.getPropertyValue('--d'));
      const x=timeline?0:Math.sign(d)*-Math.min(160,Math.abs(d)*36);
      run(item,[{translate:x+'px '+(timeline?24:12)+'px',opacity:0},{translate:'0px 0px',opacity:1}],
        500,timeline?i*42:Math.abs(d)*36);
    });
  }
  return ()=>{running.forEach(a=>a.cancel());sheet?.remove();};
}
