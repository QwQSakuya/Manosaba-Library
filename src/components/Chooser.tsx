import { dismiss } from './dismiss';
import { useId, useRef, useState, type ReactNode } from 'react';
import type { Translate } from '../i18n/interface';
import type { Preferences } from './preferences';

export function Cross() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M4 4l16 16M4 20 20 4"/>
  </svg>;
}

export function Star() {
  return <svg aria-hidden="true" width="18" height="22" viewBox="0 0 18 22" fill="currentColor">
    <path d="M9 0C8 9 8 10 0 11c8 1 8 2 9 11 1-9 1-10 9-11C10 10 10 9 9 0Z"/>
  </svg>;
}

type Props = {
  t: Translate;
  title: string;
  label: string;
  kind: 'chapters' | 'line' | 'progress' | 'gallery';
  trigger: ReactNode;
  className: string;
  children: (close: () => void) => ReactNode;
};

export function Chooser({t, title, label, trigger, kind, className, children}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  function close() {
    dismiss(ref.current,()=>{
      ref.current?.close();
      setOpen(false);
    },'0 -10px');
  }
  return <>
    <button className={className} aria-haspopup="dialog" aria-expanded={open} aria-label={label}
      onClick={() => setOpen(true)}>
      {trigger}
      <svg className="angle" aria-hidden="true" width="13" height="8" viewBox="0 0 13 8" fill="none" stroke="currentColor"><path d="M1 1l5.5 5L12 1"/></svg>
    </button>
    {open && <dialog className="chooser" data-kind={kind} aria-labelledby={id}
      ref={el => {
        ref.current = el;
        if (!el || el.open) return;
        el.showModal();
        const selected = el.querySelector<HTMLElement>('[aria-pressed=true]');
        selected?.focus({preventScroll:true});
        selected?.scrollIntoView({block:'nearest'});
      }}
      onKeyDown={e => e.stopPropagation()}
      onCancel={e => {e.preventDefault(); e.stopPropagation(); close();}}
      onClick={e => {if (e.target === e.currentTarget) close();}}>
      <div className="chooser-inner">
        <button className="plate-close" aria-label={t('close')} onClick={close}><Cross/></button>
        <div className="compass" aria-hidden="true"><Star/></div>
        <h2 id={id}>{title}</h2>
        {children(close)}
      </div>
    </dialog>}
  </>;
}

type ProgressProps = {
  t: Translate;
  prefs: Preferences;
  update: (change: Partial<Preferences>) => void;
};

export function Progress({ t, prefs, update }: ProgressProps) {
  const value = prefs.protect ? prefs.progress : -1;
  function act(n:number) {
    return prefs.locale === 'en' ? 'Act ' + n : n + t('run');
  }
  function name(n:number) {
    if (n === -1) return t('unrestricted');
    if (n === 0) return t('fresh');
    if (n === 12) return t('cleared');
    const ch = n > 5 ? n - 5 : n;
    return act(n > 5 ? 2 : 1) + ' · ' + (prefs.locale === 'en' ? 'Ch. ' + ch : ch + t('chapter'));
  }
  return <Chooser t={t} kind="progress" title={t('progressTitle')} label={t('progressTitle') + ' · ' + name(value)}
    className="progress-select" trigger={<>
      <svg className="silk" viewBox="0 0 18 24" width="16" height="22" aria-hidden="true">
        <path d="M2 1h14v21l-7-5-7 5Z" fill="currentColor" fillOpacity=".18" stroke="currentColor"/>
      </svg>
      <span>{name(value)}</span>
    </>}>
    {close => {
      function pick(n:number) {
        close();
        update({protect:true, progress:n});
      }
      const end = (n:number) => <button aria-pressed={value===n} onClick={()=>pick(n)}><Star/>{name(n)}</button>;
      return <>
        <p>{t('protectHint')}</p>
        <div className="constellation">
          {[1,2].map(a => <div key={a} role="group" aria-label={act(a)}>
            <h3>{act(a)}</h3>
            <div className="stations">
              {Array.from({length:a===1?5:6},(_,i) => {
                const n = (a-1)*5+i+1;
                return <button key={n} onClick={()=>pick(n)} data-past={value>=n}
                  aria-pressed={value===n} aria-label={name(n)}>
                  <span>{String(i+1).padStart(2,'0')}</span><i/>
                </button>;
              })}
            </div>
          </div>)}
        </div>
        <div className="limits">{end(0)}{end(12)}</div>
      </>;
    }}
  </Chooser>;
}
