import { dismiss } from '../../components/dismiss';
import { useState } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people,type Person } from './people';
import { dossiers, type DossierFact } from './dossiers';
import './dossier.css';

const factLabels = [
  ['height','factHeight'], ['weight','factWeight'], ['blood','factBlood'],
  ['constellation','factConstellation'], ['hand','factHand'], ['grade','factGrade'],
  ['first','factFirst'], ['second','factSecond'], ['hobby','factHobby'],
  ['talent','factTalent'], ['likes','factLikes'], ['dislikes','factDislikes'],
  ['family','factFamily'], ['nickname','factNickname'], ['dream','factDream'],
] as const;
const wide = new Set<DossierFact>(['hobby','talent','likes','dislikes','family','nickname','dream']);

export default function Dossier({ person, locale, t, onPick }: {
  person: Person; locale: Locale; t: Translate; onPick: (id: string) => void;
}) {
  const [tab,select]=useState(0);
  const [revealed, setRevealed] = useState(false);
  const d = dossiers[person.id];
  if (!d) return null;
  const [month, day] = person.birthday.split('/').map(Number);
  const birthday = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' })
    .format(new Date(2000, month - 1, day));
  const pages = [d.pages.intro, d.pages.profile, d.pages.wound, d.pages.witch].sort((a,b)=>a-b).join('、');
  const wiki = 'https://wiki.biligame.com/manosaba/' + encodeURIComponent(person.name['zh-Hans']);
  return <div className="dossier dossier-rich" data-dossier={person.id}>
    <div className="cast-register" aria-label={t('cast')}>
      {people.map(p=><button key={p.id} title={p.name[locale]} aria-pressed={p.id===person.id}
        onClick={()=>onPick(p.id)}>
        <img alt={p.name[locale]} src={p.image} />
      </button>)}
    </div>
    <div className="dossier-head">
      <p className="dossier-file"><span>{t('prisoner')}</span><b>{person.no}</b></p>
      <h3>{person.name[locale]}</h3>
      <p className="dossier-roman">{locale === 'ja' ? person.name.en : person.name.ja}</p>
      <p className="dossier-meta"><span>{t('age')} <b>{person.age}</b></span><span>{t('birthday')} <b>{birthday}</b></span></p>
    </div>
    <div className="dossier-tabs">
      {(['dossierBio','dossierFacts','dossierRelations','spoilerTab'] as const).map((label,i)=>
        <button key={label} onClick={()=>select(i)} aria-pressed={tab===i}><i>0{i+1}</i>{t(label)}</button>)}
    </div>
    <div className="dossier-page" key={tab}>
      {tab===0 && d.quote && <blockquote className="dossier-quote" data-source={d.pages.intro}><p>「{d.quote}」</p><cite>{t('bookSource')} p.{d.pages.intro}</cite></blockquote>}
    <div hidden={tab!==0} className="dossier-block" aria-labelledby={'bio-'+person.id}>
      <div className="dossier-label"><span>01</span><h4 id={'bio-'+person.id}>{t('dossierBio')}</h4><small>{t('bookSource')} p.{d.pages.intro}</small></div>
      <p className="dossier-bio">{d.bio}</p>
    </div>

    <div hidden={tab!==1} className="dossier-block" aria-labelledby={'facts-'+person.id}>
      <div className="dossier-label"><span>02</span><h4 id={'facts-'+person.id}>{t('dossierFacts')}</h4><small>{t('bookSource')} p.{d.pages.profile}</small></div>
      <dl className="dossier-factgrid">
        {factLabels.map(([key,label]) => <div className="dossier-fact" data-fact={key} data-wide={wide.has(key) ? 'true' : undefined} key={key}>
          <dt>{t(label)}</dt><dd>{d.facts[key]}</dd>
        </div>)}
      </dl>
    </div>

    <div hidden={tab!==2} className="dossier-block" aria-labelledby={'relations-'+person.id}>
      <div className="dossier-label"><span>03</span><h4 id={'relations-'+person.id}>{t('dossierRelations')}</h4></div>
      <ol className="dossier-relations">
        {d.relations.map((relation, i) => <li key={i}>
          <div className="dossier-relation-head">
            {relation.to ? <button type="button" onClick={() => onPick(relation.to!)}>{relation.name} <span aria-hidden="true">↗</span></button> : <strong>{relation.name}</strong>}
            <small>{relation.source}</small>
          </div>
          <p>{relation.text}</p>
        </li>)}
      </ol>
    </div>

    <div hidden={tab!==3} className="dossier-block" aria-labelledby={'spoilers-'+person.id}>
      <div className="dossier-label"><span>04</span><h4 id={'spoilers-'+person.id}>{t('dossierSpoilers')}</h4></div>
      {!revealed ? <button type="button" className="dossier-gate" aria-expanded="false" onClick={() => setRevealed(true)}>
        <span className="dossier-gate-mark" aria-hidden="true">◇</span>
        <span className="dossier-gate-copy"><b>{t('dossierReveal')}</b><small>{t('dossierSpoilers')}</small></span>
        <span className="dossier-gate-arrow" aria-hidden="true">↘</span>
      </button> : <div className="dossier-reveal">
        <p className="dossier-reveal-note">{t('dossierSpoilers')}</p>
        <div className="dossier-reveal-grid">
          <div className="dossier-wound">
            <h5>{t('dossierWound')} <small>{t('bookSource')} p.{d.pages.wound}</small></h5>
            <p className="dossier-wound-title">{d.wound}</p>
            <h5 className="dossier-complex-label">{t('dossierComplex')}</h5>
            <p>{d.complex}</p>
          </div>
          <div className="dossier-witch">
            <h5>{t('dossierWitch')} <small>{t('bookSource')} p.{d.pages.witch}</small></h5>
            <dl >
              <div><dt>{t('dossierSin')}</dt><dd>{d.witch.sin}</dd></div>
              <div><dt>{t('dossierMagic')}</dt><dd>{d.witch.magic}</dd></div>
            </dl>
            <h6>{t('dossierEffect')}</h6>
            <p className="dossier-effect">{d.witch.effect}</p>
          </div>
        </div>
        {d.flags && <ul className="dossier-flags"><li><b>{t('dossierFlags')}</b>{d.flags.map(flag => <span key={flag}>{flag}</span>)}</li></ul>}
        <button type="button" className="dossier-seal" onClick={e=>dismiss(e.currentTarget.closest('.dossier-reveal'),()=>setRevealed(false))}>{t('dossierHide')} ↺</button>
      </div>}
    </div>

    </div>
    <details className="sources" key={person.id}>
      <summary>{t('sources')}</summary>
      <p>{t('bookSource')} · p.{pages}（本地扫描；每节旁标出页码）</p>
      {person.id === 'Meruru' && <p>{t('meruruAge')}</p>}
      <p>{t('sourceWarning')}</p>
      <p>{t('dossierChecked')}</p>
      <p>{t('dossierSourceKinds')}</p>
      <a href={wiki} target="_blank" rel="noreferrer">BWIKI · {person.name['zh-Hans']} ↗</a>
      <a href="https://zh.wikipedia.org/wiki/魔法少女的魔女審判#登場人物" target="_blank" rel="noreferrer">{t('wikipedia')} · 登場人物 ↗</a>
    </details>
  </div>;
}
