import { useEffect, type RefObject } from 'react';

// Smooth desktop notches only. Touchpads, pinch zoom, keyboard scrolling
// and touch scrolling keep the browser's own momentum.
export function usePageWheel(ref:RefObject<HTMLDialogElement|null>,enabled:boolean,actor:number) {
  useEffect(()=>{
    const box=ref.current;
    if (!enabled || !box) return;
    let frame=0, goal=0, last=0;
    const stop=()=>{cancelAnimationFrame(frame);frame=0;};
    function move(now:number) {
      if (!box || !box.open) return;
      const step=1-Math.exp(-Math.min(52,now-last)/64);
      last=now;
      goal=Math.min(goal,box.scrollHeight-box.clientHeight);
      const delta=goal-box.scrollTop;
      if(Math.abs(delta)<3 || (step>0 && Math.abs(step*delta)<.5)) {
        box.scrollTop=goal;frame=0;return;
      }
      box.scrollTop+=delta*step;
      frame=requestAnimationFrame(move);
    }
    function wheel(e:WheelEvent) {
      if(!box || !e.cancelable || e.metaKey || e.ctrlKey || e.shiftKey || e.deltaX ||
         (!e.deltaMode&&Math.abs(e.deltaY)<60) || box.querySelector('dialog[open]')) {
        stop();return;
      }
      const max=box.scrollHeight-box.clientHeight;
      if(max<=0) return;
      e.preventDefault();
      if(!frame || (goal-box.scrollTop)*e.deltaY<0)goal=box.scrollTop;
      goal=Math.round(Math.max(0,Math.min(max,goal+e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?box.clientHeight:1))));
      if(!frame) {last=performance.now(); frame=requestAnimationFrame(move);}
    }
    box.addEventListener('wheel',wheel,{passive:false});
    box.addEventListener('pointerdown',stop);
    box.addEventListener('keydown',stop);
    return ()=>{
      stop();
      box.removeEventListener('wheel',wheel);
      box.removeEventListener('pointerdown',stop);
      box.removeEventListener('keydown',stop);
    };
  },[actor,enabled,ref]);
}
