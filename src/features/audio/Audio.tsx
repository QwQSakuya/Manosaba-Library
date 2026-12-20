import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Translate } from '../../i18n/interface';
import { people } from '../cast/people';
import {
  sfxItems, bgmItems, voiceItems, sfxCategories, bgmCategories,
  voiceScenes, voiceCharacters, sceneName,
} from './audio-data';
import './audio.css';

type Kind = 'sfx' | 'bgm' | 'voice';
type Current = { kind: Kind; id: string; label: string; meta: string };
type TrackArg = { id: string; file: string; label: string; meta: string; hint?: number };

const audioFiles = import.meta.glob<string>('../../../assets/audio/**/*.ogg', {
  eager: true, query: '?url&no-inline', import: 'default',
});
function audioUrl(file: string) {
  return audioFiles['../../../assets/audio/' + file] ?? '';
}
function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}
function size(bytes: number) {
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
  return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}
function characterTint(id: string) {
  return people.find(person => person.id === id)?.color ?? '#a78b66';
}

export default function Audio({ t }: { t: Translate }) {
  const [kind, setKind] = useState<Kind>('sfx');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [charFilter, setCharFilter] = useState('all');
  const [current, setCurrent] = useState<Current | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const element = audio.current!;
    function bookmark() {
      const match = /^#audio\/(bgm|voice|sfx)(?:\/(.*))?$/.exec(location.hash);
      if (!match) return;
      const tab = match[1] as Kind;
      switchKind(tab);
      if (tab !== 'bgm' || !match[2]) return;
      let id: string;
      try { id = decodeURIComponent(match[2]); } catch { return; }
      const item = bgmItems.find(track => track.id === id);
      if (!item) return;
      element.pause();
      element.src = audioUrl(item.file);
      setCurrent({kind:'bgm',id,label:item.label,meta:item.category + ' · ' + t('audioBgm')});
      setTime(0);
      setDuration(0);
      setError(false);
    }
    bookmark();
    window.addEventListener('hashchange',bookmark);
    return () => { window.removeEventListener('hashchange',bookmark); element.pause(); };
  }, []);

  const tokens = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const includes = (hay: string) => tokens.every(token => hay.includes(token));
  const sfxFiltered = useMemo(() => sfxItems.filter(item =>
    (filter === 'all' || item.category === filter) &&
    includes((item.label + ' ' + item.id + ' ' + item.category).toLowerCase())), [filter, tokens]);
  const bgmFiltered = useMemo(() => bgmItems.filter(item =>
    (filter === 'all' || item.category === filter) &&
    includes((item.label + ' ' + item.id + ' ' + item.category).toLowerCase())), [filter, tokens]);
  const voiceFiltered = useMemo(() => voiceItems.filter(item =>
    (filter === 'all' || item.scene === filter) &&
    (charFilter === 'all' || item.character === charFilter) &&
    includes((item.characterName + ' ' + item.scene + ' ' + sceneName(item.scene) + ' ' + item.id).toLowerCase())), [filter, charFilter, tokens]);

  const shownCount = kind === 'sfx' ? sfxFiltered.length : kind === 'bgm' ? bgmFiltered.length : voiceFiltered.length;
  const totalCount = kind === 'sfx' ? sfxItems.length : kind === 'bgm' ? bgmItems.length : voiceItems.length;
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  function switchKind(next: Kind) {
    setKind(next);
    setQuery('');
    setFilter('all');
    setCharFilter('all');
  }
  function clearFilters() {
    setQuery('');
    setFilter('all');
    setCharFilter('all');
  }
  function startTrack(nextKind: Kind, item: TrackArg) {
    const element = audio.current;
    if (!element) return;
    const url = audioUrl(item.file);
    if (!url) { setError(true); return; }
    if (current?.kind === nextKind && current.id === item.id) {
      if (element.paused) element.play().catch(e => { if (e.name !== 'AbortError') setError(true); });
      else element.pause();
      return;
    }
    setError(false);
    setCurrent({ kind: nextKind, id: item.id, label: item.label, meta: item.meta });
    setTime(0);
    setDuration(item.hint ?? 0);
    element.src = url;
    element.currentTime = 0;
    element.play().catch(e => { if (e.name !== 'AbortError') setError(true); });
  }
  function toggleCurrent() {
    const element = audio.current;
    if (!element) return;
    if (element.paused) element.play().catch(e => { if (e.name !== 'AbortError') setError(true); });
    else element.pause();
  }
  function isCurrent(nextKind: Kind, id: string) {
    return current?.kind === nextKind && current.id === id;
  }
  function activePlaying(nextKind: Kind, id: string) {
    return isCurrent(nextKind, id) && playing;
  }
  function playSfx(item: typeof sfxItems[number]) {
    startTrack('sfx', { id: item.id, file: item.file, label: item.label, meta: item.category + ' · ' + t('audioSfx') });
  }
  function playBgm(item: typeof bgmItems[number]) {
    startTrack('bgm', { id: item.id, file: item.file, label: item.label, meta: item.category + ' · ' + t('audioBgm') });
  }
  function playVoice(item: typeof voiceItems[number]) {
    startTrack('voice', { id: item.id, file: item.file, label: item.characterName, meta: sceneName(item.scene) + ' · ' + item.file.split('/').pop(), hint: item.seconds });
  }

  return (
    <div className="audio-page">
      <div className="listening-room" data-playing={playing}>
        <div>
          <em>{current ? t('audioNow') : 'Phonothèque'}</em>
          <h1 key={current?.id}>{current?.label ?? t('audio')}</h1>
          <p>{current?.meta ?? t('audioIntro')}</p>
        </div>
        <button className="phonograph" aria-label={playing?t('pausePlay'):t('play')+' · '+(current?.label ?? bgmItems[0].label)}
          onClick={()=>current ? toggleCurrent() : playBgm(bgmItems[0])}>
          <i/><span/><svg viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d={playing?'M13 10h4v20h-4z M23 10h4v20h-4z':'M14 9 30 20 14 31Z'}/></svg>
        </button>
      </div>

      <div className="audio-tabs" role="group" aria-label={t('audio')}>
        <button type="button" aria-pressed={kind === 'sfx'} onClick={() => switchKind('sfx')}>{t('audioSfx')}<sup>{sfxItems.length}</sup></button>
        <button type="button" aria-pressed={kind === 'bgm'} onClick={() => switchKind('bgm')}>{t('audioBgm')}<sup>{bgmItems.length}</sup></button>
        <button type="button" aria-pressed={kind === 'voice'} onClick={() => switchKind('voice')}>{t('audioVoice')}<sup>{voiceItems.length}</sup></button>
      </div>

      <div className="audio-toolbar">
        <div className="audio-search">
          <i aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={t('audioSearch')}
            placeholder={t('audioSearch')} autoComplete="off" spellCheck={false} />
          {query && <button type="button" aria-label={t('clear')} onClick={() => setQuery('')}>×</button>}
        </div>
        <p className="audio-count" aria-live="polite"><b>{shownCount}</b> / {totalCount}</p>
      </div>

      {kind === 'sfx' && <div className="audio-filterbar" role="group" aria-label={t('audioCategory')}>
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('any')}<sup>{sfxItems.length}</sup></button>
        {sfxCategories.map(category => <button type="button" key={category} aria-pressed={filter === category} onClick={() => setFilter(category)}>
          {category}<sup>{sfxItems.filter(item => item.category === category).length}</sup>
        </button>)}
      </div>}

      {kind === 'bgm' && <div className="audio-filterbar" role="group" aria-label={t('audioCategory')}>
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('any')}<sup>{bgmItems.length}</sup></button>
        {bgmCategories.map(category => <button type="button" key={category} aria-pressed={filter === category} onClick={() => setFilter(category)}>
          {category}<sup>{bgmItems.filter(item => item.category === category).length}</sup>
        </button>)}
      </div>}

      {kind === 'voice' && <>
        <p className="audio-note">{t('audioVoiceNote')}</p>
        <div className="audio-filterbar" role="group" aria-label={t('audioScene')}>
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('any')}<sup>{voiceItems.length}</sup></button>
          {voiceScenes.map(scene => <button type="button" key={scene} aria-pressed={filter === scene} onClick={() => setFilter(scene)}>
            {sceneName(scene)}<sup>{voiceItems.filter(item => item.scene === scene).length}</sup>
          </button>)}
        </div>
        <div className="audio-filterbar audio-chars" role="group" aria-label={t('audioCharacter')}>
          <button type="button" aria-pressed={charFilter === 'all'} onClick={() => setCharFilter('all')}>{t('any')}</button>
          {voiceCharacters.map(character => {
            const name = voiceItems.find(item => item.character === character)?.characterName ?? character;
            return <button type="button" key={character} aria-pressed={charFilter === character} onClick={() => setCharFilter(character)}
              style={{ '--tint': characterTint(character) } as CSSProperties}><i aria-hidden="true" />{name}</button>;
          })}
        </div>
      </>}

      {shownCount === 0 ? <div className="audio-empty">
        <span aria-hidden="true">◇</span>
        <p>{t('audioEmpty')}</p>
        <button type="button" onClick={clearFilters}>{t('clear')}</button>
      </div> : kind === 'sfx' ? (
        <div className="audio-sfx-grid">
          {sfxFiltered.map(item => <button type="button" key={item.id} className="audio-sfx" data-playing={activePlaying('sfx', item.id) || undefined}
            aria-label={(activePlaying('sfx', item.id) ? t('pausePlay') : t('play')) + ' · ' + item.label} onClick={() => playSfx(item)}>
            <span className="audio-play-mark" aria-hidden="true">{activePlaying('sfx', item.id) ? 'Ⅱ' : '▶'}</span>
            <span className="audio-sfx-copy"><strong>{item.label}</strong><small>{item.category} · {size(item.size)}</small></span>
          </button>)}
        </div>
      ) : kind === 'bgm' ? (
        <ol className="audio-tracks">
          {bgmFiltered.map((item, i) => <li key={item.id}>
            <button type="button" className="audio-track" data-playing={activePlaying('bgm', item.id) || undefined}
              aria-label={(activePlaying('bgm', item.id) ? t('pausePlay') : t('play')) + ' · ' + item.label} onClick={() => playBgm(item)}>
              <span className="audio-track-index">{String(i + 1).padStart(2, '0')}</span>
              <span className="audio-track-copy"><strong>{item.label}</strong><small>{item.category}</small></span>
              <span className="audio-track-size">{size(item.size)}</span>
              <span className="audio-state" aria-hidden="true">{activePlaying('bgm', item.id) ? 'Ⅱ' : '▶'}</span>
            </button>
          </li>)}
        </ol>
      ) : (
        <ol className="audio-voices">
          {voiceFiltered.map(item => <li key={item.id}>
            <button type="button" className="audio-voice" data-playing={activePlaying('voice', item.id) || undefined}
              style={{ '--tint': characterTint(item.character) } as CSSProperties}
              aria-label={(activePlaying('voice', item.id) ? t('pausePlay') : t('play')) + ' · ' + item.characterName + ' · ' + sceneName(item.scene)} onClick={() => playVoice(item)}>
              <span className="audio-voice-char">{item.characterName}</span>
              <span className="audio-voice-scene">{sceneName(item.scene)}<small>{item.file.split('/').pop()}</small></span>
              <span className="audio-voice-time">{clock(item.seconds)}</span>
              <span className="audio-state" aria-hidden="true">{activePlaying('voice', item.id) ? 'Ⅱ' : '▶'}</span>
            </button>
          </li>)}
        </ol>
      )}

      {current && <div className={'audio-mini' + (playing ? ' is-playing' : '')} role="region" aria-label={t('audioNow')}>
        <span className="audio-disc" aria-hidden="true"><i /></span>
        <span className="audio-mini-copy"><small>{t('audioNow')}</small><strong>{current.label}</strong><span>{current.meta}</span></span>
        <span className="audio-mini-progress"><input type="range" min={0} max={duration} disabled={!duration} step="any" value={Math.min(time,duration)}
          aria-label={t('audioSeek')} aria-valuetext={clock(time)} style={{'--pct':pct+'%'} as CSSProperties}
          onChange={e=>{ if(audio.current && duration){audio.current.currentTime=e.currentTarget.valueAsNumber; setTime(e.currentTarget.valueAsNumber);} }}/><small>{clock(time)} / {clock(duration)}</small></span>
        <button type="button" className="audio-mini-toggle" onClick={toggleCurrent} aria-label={playing ? t('pausePlay') : t('play')}>{playing ? 'Ⅱ' : '▶'}</button>
      </div>}
      {error && <p className="audio-error" role="status">{t('audioError')}</p>}
      <audio ref={audio} preload="metadata"
        onPlay={() => {setPlaying(true);setError(false);}} onPause={() => setPlaying(false)}
        onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
        onDurationChange={event => { const value = event.currentTarget.duration; if (Number.isFinite(value)) setDuration(value); }}
        onLoadedMetadata={event => { const value = event.currentTarget.duration; if (Number.isFinite(value)) setDuration(value); }}
        onEnded={event => { setPlaying(false); setTime(0); event.currentTarget.currentTime = 0; }}
        onError={() => { setPlaying(false); setError(true); }} />
    </div>
  );
}
