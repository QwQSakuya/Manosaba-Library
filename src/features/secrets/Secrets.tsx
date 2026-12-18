import { useEffect, useRef, useState } from 'react';
import type { Translate } from '../../i18n/interface';
import notice from '../../../assets/audio/sfx/Common/Sfx_Common_001 Notice1.ogg?url';
import gun from '../../../assets/audio/sfx/Scenario/Sfx_Scenario_038 Gun fire.ogg?url';

// Keep the original destinations until the new gallery has its own wake-up view.
const wakeUp = 'https://manosaba-library.com/gallery.html?open=Still_330_001&wakeup=1';
const film = 'https://www.bilibili.com/video/BV1rP3164Emu/';
const voice = 'https://r2.manosaba-library.com/Assets/%23WitchTrials/Audio/Voice/Act02_Chapter01/Act02_Chapter01_Trial08/0201Trial08_Ema022.ogg';

function useSound() {
  const sound = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => sound.current?.pause(), []);
  return (url: string) => {
    sound.current?.pause();
    const audio = new Audio(url);
    sound.current = audio;
    void audio.play().catch(() => { /* The visual cue also works offline. */ });
  };
}

export function useSecrets(animate: boolean) {
  const hits = useRef(0);
  const [shot, setShot] = useState(false);
  const play = useSound();
  useEffect(() => {
    let progress = 0;
    let last = 0;
    function key(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.repeat ||
          document.querySelector('dialog[open], main[inert]')) {
        progress = 0;
        return;
      }
      if (event.timeStamp - last > 2000) progress = 0;
      last = event.timeStamp;
      const expected = progress % 2 ? 'ArrowRight' : 'ArrowLeft';
      progress = event.key === expected ? progress + 1 : Number(event.key === 'ArrowLeft');
      if (progress === 6) {
        progress = 0;
        location.assign(film);
      }
    }
    function reset() {
      hits.current = progress = 0;
      setShot(false);
    }
    window.addEventListener('keydown', key);
    window.addEventListener('pageshow', reset);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pageshow', reset);
    };
  }, []);
  useEffect(() => {
    if (!shot) return;
    const timer = window.setTimeout(() => location.assign(wakeUp), animate ? 1400 : 320);
    return () => clearTimeout(timer);
  }, [shot, animate]);

  function knock(button: HTMLButtonElement) {
    if (shot) return;
    const level = ++hits.current;
    play(level === 4 ? gun : notice);
    if (level === 4) {
      setShot(true);
    } else if (animate) {
      const logo = button.querySelector('img')!;
      logo.getAnimations().forEach(a => a.cancel());
      logo.animate([0, -6, 4, -1, 0].map(angle => ({
        transform: 'rotate(' + angle * level + 'deg)',
        filter: angle ? 'drop-shadow(0 0 ' + level * 4 + 'px #f34b32)' : 'none',
      })), { duration: 340, easing: 'ease-out' });
    }
  }
  return { knock, shot };
}

export function Butterflies({ t }: { t: Translate }) {
  const play = useSound();
  return <>
    <button className="moth first" aria-label={t('butterfly')} onClick={()=>play(voice)}>
      <svg viewBox="0 0 120 90" aria-hidden="true"><use href="#butterfly" /></svg>
    </button>
    <svg className="moth second" viewBox="0 0 120 90" aria-hidden="true"><use href="#butterfly" /></svg>
  </>;
}
