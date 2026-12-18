import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { TheatreState } from './useTheatre';
import type { Locale, Translate } from '../../i18n/interface';

const number = (value: number) => String(value).padStart(2, '0');

interface Props {
  state: TheatreState;
  open: () => void;
  locale: Locale;
  t: Translate;
}

export default function Theatre({ state, open, locale, t }: Props) {
  const { list: scenes, index, move, temporary } = state;
  const [failed, setFailed] = useState('');
  const touchStart = useRef<number | null>(null);
  const lastWheel = useRef(-Infinity);
  const count = scenes.length;
  const current = temporary ?? scenes[index];
  const moveByKey = useEffectEvent(move);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
      if (event.key === 'ArrowLeft') moveByKey(-1);
      if (event.key === 'ArrowRight') moveByKey(1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section className="theatre" aria-label={t('home')} data-category={current.category}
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
      <img className="underlay" src={current.thumb} alt="" />
      <img className="scene" key={current.id} src={failed === current.id ? current.thumb : current.image}
        onError={() => setFailed(current.id)} alt="" fetchPriority="high" />
      <div className="shade" />
      <div className="pager">
        <button aria-label={t('prev')} disabled={!temporary && count === 1} onClick={() => move(-1)}>⟵</button>
        <span className="counter">
          {temporary ? '◇' : <>{number(index + 1)} <span>/ {count}</span></>}
        </span>
        <button aria-label={t('next')} disabled={!temporary && count === 1} onClick={() => move(1)}>⟶</button>
      </div>
      <div className="caption" aria-live="polite" aria-atomic="true">
        <h1 key={current.id} lang="en">{current.title}</h1>
        {(locale !== 'en' || !current.featured) && <h2>{current.names[locale]}</h2>}
        {temporary && <button className="resume" onClick={() => move(0)}>↶　{t('resume')}</button>}
        {failed === current.id ? <button onClick={() => setFailed('')}>{t('retry')}</button> :
          <a href={current.image} target="_blank" rel="noreferrer">{t('view')}　↗</a>}
      </div>
      <nav aria-label={t('upcoming')}>
        <div className="strip-heading">
        <small>{t(temporary ? 'once' : state.group)}</small>
          <button className="choose-scene" onClick={open}>
            <i aria-hidden="true" />{t('collection')}
          </button>
        </div>
        <div className="strip">
          {(temporary || count === 1 ? [0] : [1, 2, 3].slice(0, count - 1)).map(offset => {
            const next = (index + offset) % count;
            const scene = scenes[next];
            return (
              <button key={scene.id} onClick={() => count === 1 && !temporary ? open() : move(offset)}
                aria-label={temporary ? t('resume') : scene.names[locale]}>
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
