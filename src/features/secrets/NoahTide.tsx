import { useEffect, useRef } from 'react';
import { flood } from './tide';
import './tide.css';

// The same print appears on the spread, in the fan, and in the original gallery.
export function NoahTide({fan=false}:{fan?:boolean}) {
  const surface=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const layer=surface.current!;
    const host=layer.parentElement!;
    const photo=host.querySelector<HTMLImageElement>(fan?'.selected .print img':'.print img,.gallery-viewer-stage > img');
    if (!photo) return;
    const plate=photo.closest<HTMLElement>('.plate-card,.card')??photo;
    const controller=new AbortController();
    const {signal}=controller;
    const dialog=host.closest('dialog');
    let water:ReturnType<typeof flood>|undefined;
    let press=0;
    let holding=false;
    let finger:number|undefined;
    let tap:HTMLButtonElement|null=null;
    let pressedAt=0;
    const start=()=>{
      if (document.documentElement.hasAttribute("data-noah-gone") || holding || !photo.naturalWidth || !host.clientHeight || dialog!==document.querySelector('dialog[open]')) return;
      holding=true;
      water??=flood(layer,photo);
      water.hold();
    };
    const release=()=>{
      window.clearTimeout(press);
      holding=false;
      finger=undefined;
      tap=null;
      water?.release();
    };
    window.addEventListener('keydown',event=>{
      if ((!holding && document.documentElement.hasAttribute('data-noah-gone')) || event.code!=='Space' || event.ctrlKey || event.metaKey || event.altKey ||
          dialog!==document.querySelector('dialog[open]') || host.closest('[data-leaving]')) return;
      const target=event.target;
      if (target instanceof Element && target.closest('input,textarea,select,[contenteditable],a,summary')) return;
      event.preventDefault();
      if (event.repeat) return;
      pressedAt=performance.now();
      tap=target instanceof HTMLButtonElement && !target.matches('.plate-close,.gallery-close')?target:null;
      start();
    },{signal});
    window.addEventListener('keyup',event=>{
      if(event.code!=='Space')return;
      const activate=performance.now()-pressedAt<190 && tap===document.activeElement?tap:null;
      release();
      activate?.click();
    },{signal});
    window.addEventListener('blur',release,{signal});
    document.addEventListener('visibilitychange',release,{signal});
    // Keep ordinary taps and horizontal drags on the fan unchanged.
    if (!fan) {
      plate.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
      plate.addEventListener('pointerdown',e=>{
        if (!e.isPrimary || e.button!==0) return;
        finger=e.pointerId;
        press=window.setTimeout(start,210);
      },{signal});
      const end=(e:PointerEvent)=>{if(e.pointerId===finger) release();};
      window.addEventListener('pointerup',end,{signal});
      window.addEventListener('pointercancel',end,{signal});
    }
    const onModalChange=new MutationObserver(()=>{if(dialog!==document.querySelector('dialog[open]'))release();});
    onModalChange.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
    return ()=>{
      controller.abort(); onModalChange.disconnect();
      window.clearTimeout(press); water?.dispose();
    };
  },[fan]);
  return <div className="tide" ref={surface} aria-hidden="true">
    <canvas/>
  </div>;
}
