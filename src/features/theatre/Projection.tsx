import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Scene } from './scenes';

type Exposure = {scene:Scene; src:string};
interface Props {
  scene:Scene;
  animate:boolean;
  backwards:boolean;
  attempt:number;
  failed:(id:string)=>void;
  limit:number;
}

export function Projection({scene, animate, backwards, attempt, failed, limit}:Props) {
  const [film,setFilm] = useState<{top:Exposure; base?:Exposure; fast:boolean; reverse:boolean}>(
    () => ({top:{scene,src:scene.image}, fast:false, reverse:false}));
  const clock = useRef(-Infinity);

  // The filmstrip already holds the thumbnail. Start the cut with that frame,
  // then replace its pixels in place without restarting the transition.
  useLayoutEffect(() => {
    if (film.top.scene.id === scene.id) return;
    const now = performance.now();
    const fast = now - clock.current < 460;
    clock.current = now;
    setFilm({top:{scene,src:scene.thumb},base:animate ? film.top : undefined, fast,reverse:backwards});
  }, [scene, film.top, animate, backwards]);

  useEffect(() => {
    let stale = false;
    // Avoid decoding every intermediate 4K frame during a wheel burst.
    const image = new Image();
    const timer = setTimeout(() => {
      image.src = scene.image;
      image.decode().then(() => scene.image, () => scene.thumb).then(src => {
        if (stale) return;
        failed(src === scene.image ? '' : scene.id);
        setFilm(old => old.top.scene.id !== scene.id || old.top.src === src
          ? old : {...old,top:{scene,src}});
      });
    }, film.fast ? 100 : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
      image.removeAttribute('src');
    };
  }, [scene, attempt, failed, film.fast]);

  useEffect(() => {
    if (!film.base) return;
    const id = setTimeout(() => setFilm(old => old.base === film.base ? {...old,base:undefined} : old),
      !animate ? 0 : film.fast ? 200 : 850);
    return () => clearTimeout(id);
  }, [film.base,film.fast,animate]);

  function allowed(frame:Exposure) {
    return frame.scene.featured || frame.scene.chapter <= limit;
  }
  const front = allowed(film.top) ? film.top : {scene,src:scene.thumb};
  const back = film.base && allowed(film.base) && allowed(film.top) && animate ? film.base : undefined;
  return <div className="projection" aria-hidden="true" data-reverse={film.reverse}
    data-cut={back ? film.fast ? 'quick' : 'glass' : 'idle'} >
    {[back,front].map(frame => frame &&
      <div key={frame.scene.id} className={frame === back ? 'exposure previous' : 'exposure current'}
        data-category={frame.scene.category}>
        {frame.scene.category === 'ending' && <img className="underlay" alt="" src={frame.scene.thumb}/>}
        <img className={frame === back ? 'old-scene' : 'scene'} alt="" src={frame.src}
          fetchPriority="high" draggable={false}/>
      </div>)}
    {back && !film.fast && <i className="refraction" key={front.scene.id}/>}
    <div className="shade" />
    {front.scene.id === 'Background_009_001' && <div className="sunbeam" />}
    {animate && <div className="motes">
      {Array.from({length:38},(_,i) => <i key={i} style={{
        left:(7+i*37%86)+'%', top:(15+i*59%62)+'%', width:(1+i%3)+'px',
        animationDuration:(8+i%11)+'s',animationDelay:(-i*2.37)+'s',
        '--sway':(i%2 ? 30 : -65)+'px',
      } as CSSProperties}/>)}
    </div>}
  </div>;
}
