import { flushSync } from 'react-dom';

// Keep the real surface (and the native dialog focus trap) until its last frame.
// Never clone the DOM, media players or the contents of an unlocked viewer.
const leaving = new WeakMap<HTMLElement,Animation>();

export function cancelDismiss(node:HTMLElement|null) {
  if (!node) return;
  leaving.get(node)?.cancel();
  leaving.delete(node);
  delete node.dataset.leaving;
}

export function dismiss(node:HTMLElement|null, done:()=>void, travel='0 12px') {
  if (!node || !node.isConnected || !node.animate || document.hidden ||
      !node.closest('main[data-motion=on][data-mode=full]')) {
    done();
    return;
  }
  if (leaving.has(node)) return;
  node.dataset.leaving='true';
  const anim=node.animate([
    { opacity:getComputedStyle(node).opacity, translate:'0 0' },
    { opacity:0, translate:travel }
  ],{duration:225,easing:'cubic-bezier(.4,0,.28,1)',fill:'forwards'});
  leaving.set(node,anim);
  anim.finished.then(()=>{
    if (leaving.get(node)!==anim) return;
    if (node.isConnected) flushSync(done);
    cancelDismiss(node);
  },()=>{ if(leaving.get(node)===anim) cancelDismiss(node); });
}
