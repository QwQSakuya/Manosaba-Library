import { useEffect, useRef, useState } from 'react';
import type { Scene } from './scenes';
import type { Locale, Translate } from '../../i18n/interface';

const number = (value: number) => String(value).padStart(2, '0');

interface Props {
  scenes: Scene[];
  index: number;
  setIndex: React.Dispatch<React.SetStateAction<number>>;
  locale: Locale;
  t: Translate;
}

export default function Theatre({ scenes, index, setIndex, locale, t }: Props) {
  const [failed, setFailed] = useState('');
  const touchStart = useRef<number | null>(null);
  const lastWheel = useRef(-Infinity);
  const count = scenes.length;
  const current = scenes[index];

  function move(delta: number) {
    setIndex(previous => (previous + delta + count) % count);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  return (
    <section className="theatre" aria-label={t('home')}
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
      <img className="scene" key={current.id} src={failed === current.id ? current.thumb : current.image}
        onError={() => setFailed(current.id)} alt="" fetchPriority="high" />
      <div className="shade" />
      <div className="pager">
        <button aria-label={t('prev')} onClick={() => move(-1)}>⟵</button>
        <span className="counter">
          {number(index + 1)} <span>/ {count}</span>
        </span>
        <button aria-label={t('next')} onClick={() => move(1)}>⟶</button>
      </div>
      <div className="caption" aria-live="polite" aria-atomic="true">
        <h1 key={current.id} lang="en">{current.title}</h1>
        {locale !== 'en' && <h2>{current.names[locale]}</h2>}
        {failed === current.id ? <button onClick={() => setFailed('')}>{t('retry')}</button> :
          <a href={current.image} target="_blank" rel="noreferrer">{t('view')}　↗</a>}
      </div>
      <nav aria-label={t('upcoming')}>
        <small>{t('upcoming')}</small>
        <div className="strip">
          {[1, 2, 3].map(offset => {
            const next = (index + offset) % count;
            const scene = scenes[next];
            return (
              <button key={scene.id} onClick={() => setIndex(next)} aria-label={scene.names[locale]}>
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
