import { useRef, useState } from 'react';
import type { Translate } from '../../i18n/interface';
import { clock } from '../audio/clock';

export function Audition({src,t}:{src:string;t:Translate}) {
  const audio=useRef<HTMLAudioElement>(null);
  const [playing,play]=useState(false);
  const [failed,fail]=useState(false);
  const [time,seek]=useState(0);
  const [duration,setDuration]=useState(0);
  if(failed)return <span role="status">{t('archiveNoAudio')}</span>;
  function toggle(){
    const el=audio.current;
    if(!el)return;
    if(!el.paused)el.pause();
    else el.play().catch(error=>{if(error.name!=='AbortError')fail(true);});
  }
  return <div className="audition">
    <audio ref={audio} autoPlay src={src}
      onDurationChange={e=>{const seconds=e.currentTarget.duration;setDuration(Number.isFinite(seconds)?seconds:0);}}
      onTimeUpdate={e=>seek(e.currentTarget.currentTime)}
      onPlaying={()=>play(true)} onPause={()=>play(false)} onError={()=>fail(true)}/>
    <button onClick={toggle} aria-label={playing?t('pausePlay'):t('play')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing?'M8 5v14M16 5v14':'M6 4l13 8-13 8Z'}/></svg>
    </button>
    <small>{clock(time)}</small>
    <input type="range" min={0} max={duration} disabled={!duration} step="any" value={Math.min(duration,time)}
      aria-label={t('audioSeek')} aria-valuetext={clock(time)}
      onChange={e=>{if(audio.current && duration){audio.current.currentTime=e.currentTarget.valueAsNumber;seek(e.currentTarget.valueAsNumber);}}}/>
    <small>{duration?clock(duration):'–:––'}</small>
  </div>;
}
