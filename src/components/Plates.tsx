import { useLayoutEffect, useRef, type RefObject } from 'react';
import { gsap } from 'gsap';
import type { Translate } from '../i18n/interface';
import { languages, type Locale } from '../i18n/interface';
import type { Preferences } from './preferences';
import { Progress } from '../features/theatre/Collection';
import { people } from '../features/cast/people';
import { Portrait } from '../features/cast/Cast';

export type Panel = 'menu' | 'settings' | 'search' | 'profile';

export function useReveal(ref:RefObject<HTMLDialogElement|null>, panel:Panel|null, animate:boolean) {
  const enabled = useRef(animate);
  useLayoutEffect(() => { enabled.current=animate; },[animate]);
  useLayoutEffect(() => {
    if (!panel || !enabled.current || panel === 'profile') return;
    const ctx = gsap.context(() => {
      gsap.timeline({defaults:{ease:'power3.out'}})
        .from('.plate', {clipPath:'inset(0 0 100% 0)',duration:.68})
        .from('.plate-image', {scale:1.09,yPercent:5,duration:1.05,clearProps:'transform'},0)
        .from('.plate-title', {yPercent:26,opacity:0,duration:.62},.12)
        .from('.entries > *, .preferences > *, .lookup > *', {
          y:18,opacity:0,stagger:.045,duration:.5,clearProps:'opacity,transform'
        },.12);
    },ref);
    return () => ctx.revert();
  },[panel,ref]);
}

const leaves=Array.from({length:24},(_,i)=>
  <g key={i} transform={'rotate('+i*15+' 300 300)'}>
    <path d="M300 13v11m0 8-4 8 4 9 4-9zM300 60q-35 25 0 85 35-60 0-85Z" />
    <path d="M300 54c-31 49-60 37-60 83m60-83c31 49 60 37 60 83" opacity=".55" />
  </g>);

export function RoseWindow() {
  return <svg viewBox="0 0 600 600" className="rose" fill="none" stroke="currentColor" aria-hidden="true">
    <circle cx="300" cy="300" r="288" strokeDasharray="1 6.54" strokeWidth="5"/>
    <circle cx="300" cy="300" r="278" />
    <circle cx="300" cy="300" r="246" />
    <circle cx="300" cy="300" r="196" />
    {leaves}
  </svg>;
}

export function Plate({panel,index,preview}:{panel:Panel;index:number;preview?:string}) {
  const name={menu:'Index',settings:'Settings',search:'Search',profile:people[index].id}[panel];
  const portrait=preview ?? people[panel==='settings'?1:0].image;
  return <div className="plate" aria-hidden="true">
    <RoseWindow/>
    {panel==='profile' ? <div className="plate-card"><Portrait index={index}/></div> :
      <img key={portrait} src={portrait} alt="" className="plate-image" data-landscape={!portrait.includes('Profile_')}/>}
    <div className="plate-title" lang="en">{name}</div>
  </div>;
}

type SettingsProps = {
  prefs:Preferences;
  update:(p:Partial<Preferences>)=>void;
  t:Translate;
  reduced:boolean;
};
export function Settings({t,prefs,update,reduced}:SettingsProps) {
  function choose(id:'theme'|'mode',values:readonly ('dark'|'light'|'full'|'fast')[]) {
    return <div className="choice" role="group" aria-label={t(id)}>
      <span>{t(id)}</span>
      {values.map(v=><button key={v} aria-pressed={prefs[id]===v}
        onClick={()=>update(v==='dark'||v==='light'?{theme:v}:{mode:v,motion:v==='full'})}>
        {id==='theme' && <i className={v} aria-hidden="true"/>}{t(v)}
      </button>)}
    </div>;
  }
  function toggle(id:'protect'|'motion') {
    const disabled=id==='motion' && reduced;
    return <button className="switch" role="switch" aria-checked={!disabled && prefs[id]}
      disabled={disabled} onClick={()=>update({[id]:!prefs[id]})}>
      <span>{t(id)}</span><i aria-hidden="true"/>
    </button>;
  }
  return <div className="preferences">
    <div className="choice language" role="group" aria-label={t('language')}>
      <span>{t('language')}</span>
      {Object.entries(languages).map(([id,label])=>
        <button key={id} lang={id} aria-pressed={prefs.locale===id} onClick={()=>update({locale:id as Locale})}>{label}</button>)}
    </div>
    {choose('theme',['dark','light'])}
    {choose('mode',['full','fast'])}
    {toggle('motion')}
    {reduced && <p>{t('systemMotion')}</p>}
    {toggle('protect')}
    {prefs.protect && <><Progress t={t} prefs={prefs} update={update}/><p>{t('protectHint')}</p></>}
  </div>;
}
