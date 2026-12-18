import { useEffect, useRef, useState } from 'react';
import type { Scene } from './scenes';

const number = (value: number) => String(value).padStart(2, '0');

export default function Theatre({ scenes }: { scenes: Scene[] }) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const lastWheel = useRef(-Infinity);
  const count = scenes.length;
  const current = scenes[index];

  function move(delta: number) {
    setIndex(previous => (previous + delta + count) % count);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  return (
    <section aria-label="记忆剧场"
      onWheel={event => {
        if (event.ctrlKey || event.timeStamp - lastWheel.current < 340) return;
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (Math.abs(delta) < 3 && event.deltaMode === 0) return;
        lastWheel.current = event.timeStamp;
        move(Math.sign(delta));
      }}
      onTouchStart={event => {
        touchStart.current = event.touches.length === 1 ? event.touches[0].clientX : null;
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        if (touchStart.current === null) return;
        const delta = touchStart.current - event.changedTouches[0].clientX;
        touchStart.current = null;
        if (Math.abs(delta) > 42) move(Math.sign(delta));
      }}>
      <img className="scene" key={current.id} src={current.image} alt="" fetchPriority="high" />
      <div className="shade" />
      <div className="pager">
        <button aria-label="上一幕" onClick={() => move(-1)}>⟵</button>
        <i>{number(index + 1)} / {count}</i>
        <button aria-label="下一幕" onClick={() => move(1)}>⟶</button>
      </div>
      <div className="caption" aria-live="polite" aria-atomic="true">
        <h1 key={current.id} lang="en">{current.title}</h1>
        <h2>{current.name}</h2>
        <a href={current.image} target="_blank" rel="noreferrer">查看场景原图　↗</a>
      </div>
      <nav aria-label="接下来的场景">
        <small>接下来　/　UP NEXT</small>
        <div className="strip">
          {[1, 2, 3].map(offset => {
            const next = (index + offset) % count;
            const scene = scenes[next];
            return (
              <button key={scene.id} onClick={() => setIndex(next)} aria-label={scene.name}>
                <img src={scene.thumb} alt="" />
                <span>{number(next + 1)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </section>
  );
}
