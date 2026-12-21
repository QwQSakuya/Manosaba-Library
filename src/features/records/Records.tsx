import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people } from '../cast/people';
import {
  loreRecords, ruleRecords, loreById, ruleById, recordCategories,
  type LoreRecord, type RuleRecord,
} from './records-data';
import './records.css';

const extraCharacterNames: Record<string, string> = {
  Yuki: '月代雪', Warden: '典狱长', Jailer: '看守',
};
const firstLore = loreRecords[0].id;
const firstRule = ruleRecords[0].id;

function tokenize(value: string) {
  return value.trim().toLowerCase().split(/\s+/).filter(Boolean);
}
function loreMatches(entry: LoreRecord, tokens: string[]) {
  const hay = [entry.title, entry.category, ...(entry.aliases ?? []), ...entry.paragraphs].join('\n').toLowerCase();
  return tokens.every(token => hay.includes(token));
}
function ruleMatches(entry: RuleRecord, tokens: string[]) {
  const hay = [entry.title, entry.num, ...entry.sections.flatMap(section => [section.title, ...section.items]), ...entry.source].join('\n').toLowerCase();
  return tokens.every(token => hay.includes(token));
}
function readHashSelection(): string | null {
  if (typeof window === 'undefined') return null;
  const match = /^#records\/(.+)$/.exec(window.location.hash);
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]);
    return loreById.has(id) || ruleById.has(id) ? id : null;
  } catch {
    return null;
  }
}
function writeHash(id: string) {
  if (typeof window === 'undefined' || !window.location.hash.startsWith('#records')) return;
  window.history.replaceState(null, '', '#records/' + encodeURIComponent(id));
}

export default function Records({
  locale, t, protect, onPerson,
}: {
  locale: Locale; t: Translate; protect: boolean; onPerson: (id: string) => void;
}) {
  const initial = readHashSelection() ?? firstLore;
  const [selectedId, setSelectedId] = useState(initial);
  const [lastLore, setLastLore] = useState(loreById.has(initial) ? initial : firstLore);
  const [lastRule, setLastRule] = useState(ruleById.has(initial) ? initial : firstRule);
  const [query, setQuery] = useState('');
  const [indexOpen,setIndexOpen]=useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    writeHash(selectedId);
    const sync = () => {
      const id = readHashSelection();
      if (!id) return;
      setSelectedId(id);
      if (loreById.has(id)) setLastLore(id); else setLastRule(id);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
    // Only bootstrap the URL once; entry changes already write the hash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kind: 'lore' | 'rules' = ruleById.has(selectedId) ? 'rules' : 'lore';
  const tokens = useMemo(() => tokenize(query), [query]);
  const filteredLore = useMemo(
    () => tokens.length ? loreRecords.filter(entry => loreMatches(entry, tokens)) : loreRecords,
    [tokens],
  );
  const filteredRules = useMemo(
    () => tokens.length ? ruleRecords.filter(entry => ruleMatches(entry, tokens)) : ruleRecords,
    [tokens],
  );
  const activeLore = kind === 'lore'
    ? filteredLore.find(entry => entry.id === selectedId) ?? filteredLore[0] ?? null : null;
  const activeRule = kind === 'rules'
    ? filteredRules.find(entry => entry.id === selectedId) ?? filteredRules[0] ?? null : null;
  const shown = activeLore ?? activeRule;
  const listCount = kind === 'lore' ? loreRecords.length : ruleRecords.length;
  const shownCount = kind === 'lore' ? filteredLore.length : filteredRules.length;

  function choose(id: string, resetQuery = false) {
    if (resetQuery) setQuery('');
    if (loreById.has(id)) setLastLore(id); else setLastRule(id);
    setSelectedId(id);
    writeHash(id);
  }
  function chooseAndReveal(id: string, resetQuery = false) {
    choose(id, resetQuery);
    setIndexOpen(false);
    window.setTimeout(() => {
      document.getElementById('records-panel')?.scrollIntoView({
        block: 'start',
        behavior: document.querySelector('main[data-mode=full][data-motion=on]') ? 'smooth' : 'instant',
      });
    }, 40);
  }
  function onTabKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = kind === 'lore' ? 'rules' : 'lore';
    switchKind(next);
    requestAnimationFrame(() => document.getElementById(next === 'lore' ? 'records-tab-lore' : 'records-tab-rules')?.focus());
  }
  function switchKind(next: 'lore' | 'rules') {
    if (next === kind) return;
    setQuery('');
    chooseAndReveal(next === 'lore' ? lastLore : lastRule);
  }
  function changeQuery(value: string) {
    setQuery(value);
    const nextTokens = tokenize(value);
    if (!nextTokens.length) return;
    const nextLore = loreRecords.filter(entry => loreMatches(entry, nextTokens));
    const nextRules = ruleRecords.filter(entry => ruleMatches(entry, nextTokens));
    const current = kind === 'lore' ? nextLore : nextRules;
    if (current.length && !current.some(entry => entry.id === selectedId)) choose(current[0].id);
  }
  function categoryLabel(category: string) {
    return category === '设定' ? t('recordsCatSettings')
      : category === '艾玛的笔记' ? t('recordsCatNotes')
      : t('recordsCatRelics');
  }
  function characterChips(ids: string[] | undefined) {
    if (!ids?.length) return null;
    return (
      <div className="record-people">
        <span className="record-label">{t('recordsPeople')}</span>
        <ul>
          {ids.map(id => {
            const person = people.find(entry => entry.id === id);
            if (!person) return <li key={id}><span className="record-person is-extra">{extraCharacterNames[id] ?? id}</span></li>;
            return <li key={id}>
              <button type="button" className="record-person" style={{ '--tint': person.color } as CSSProperties}
                onClick={() => onPerson(id)}>{person.name[locale]}<span aria-hidden="true">↗</span></button>
            </li>;
          })}
        </ul>
      </div>
    );
  }
  function relatedTerms(entry: LoreRecord) {
    const related = (entry.relatedTerms ?? []).map(id => loreById.get(id)).filter((ref): ref is LoreRecord => !!ref);
    if (!related.length) return null;
    return (
      <div className="record-related">
        <span className="record-label">{t('recordsRelated')}</span>
        <div className="record-related-list">
          {related.map(ref => <button type="button" key={ref.id} onClick={() => chooseAndReveal(ref.id, true)}>
            {ref.title}<span aria-hidden="true">→</span>
          </button>)}
        </div>
      </div>
    );
  }
  function sources(source: string[]) {
    return <div className="record-source"><span className="record-label">{t('sources')}</span><b>{source.join(' · ')}</b></div>;
  }
  function pager() {
    if (!shown) return null;
    const list = kind === 'lore' ? filteredLore : filteredRules;
    const index = list.findIndex(entry => entry.id === shown.id);
    if (index < 0 || list.length < 2) return null;
    const previous = list[(index - 1 + list.length) % list.length];
    const next = list[(index + 1) % list.length];
    return (
      <div className="record-pager" aria-label={t('recordsTitle')}>
        <button type="button" onClick={() => chooseAndReveal(previous.id)}>
          <small>{t('prev')}</small><span><i aria-hidden="true">←</i> {previous.title}</span>
        </button>
        <p>{String(index + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</p>
        <button type="button" onClick={() => chooseAndReveal(next.id)}>
          <small>{t('next')}</small><span>{next.title} <i aria-hidden="true">→</i></span>
        </button>
      </div>
    );
  }

  const masthead = (
    <div className="world-title">
      <em>Chronicles</em>
      <h1>{t('recordsTitle')}</h1>
    </div>
  );

  if (protect && !revealed) {
    return (
      <div className="records-page records-page--guarded">
        {masthead}
        <div className="records-shield">
          <p className="records-kicker"><span>{t('protect')}</span></p>
          <h2>{t('recordsSpoilerTitle')}</h2>
          <p>{t('recordsSpoilerBody')}</p>
          <button type="button" onClick={() => setRevealed(true)}>{t('recordsSpoilerReveal')} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    );
  }

  return (
    <div className="records-page">
      {masthead}
      <div className="records-bar">
        <div className="records-tabs" role="tablist" aria-label={t('recordsTitle')}>
          <button type="button" role="tab" id="records-tab-lore" aria-controls="records-panel"
            aria-selected={kind === 'lore'} tabIndex={kind === 'lore' ? 0 : -1}
            onClick={() => switchKind('lore')} onKeyDown={onTabKey}>
            {t('recordsLoreTab')}<sup>{loreRecords.length}</sup>
          </button>
          <button type="button" role="tab" id="records-tab-rules" aria-controls="records-panel"
            aria-selected={kind === 'rules'} tabIndex={kind === 'rules' ? 0 : -1}
            onClick={() => switchKind('rules')} onKeyDown={onTabKey}>
            {t('recordsRulesTab')}<sup>{ruleRecords.length}</sup>
          </button>
        </div>
      </div>

      <div className="records-layout">
        <button className="records-jump" aria-expanded={indexOpen} aria-controls="chronicles-list"
          onClick={()=>setIndexOpen(!indexOpen)}>
          <span>{t('recordsIndex')} <small>{shownCount} / {listCount}</small></span>
          <span>{query||shown?.title}</span>
        </button>
        <div className="records-index" id="chronicles-list" aria-label={t('recordsIndex')}>
          <div className="records-index-head">
            <h2>{t('recordsIndex')}</h2>
            <small aria-live="polite">{shownCount} / {listCount}</small>
          </div>
          <div className="records-search">
            <i aria-hidden="true" />
            <input type="search" value={query} onChange={event => changeQuery(event.target.value)}
              placeholder={t('recordsSearch')} aria-label={t('recordsSearch')} autoComplete="off" spellCheck={false} />
            {query && <button type="button" aria-label={t('clear')} onClick={() => changeQuery('')}>×</button>}
          </div>

          {kind === 'lore' ? recordCategories.map(category => {
            const entries = filteredLore.filter(entry => entry.category === category);
            if (!entries.length) return null;
            return (
              <div className="records-group" key={category}>
                <h3>{categoryLabel(category)}</h3>
                <ul>
                  {entries.map(entry => <li key={entry.id}>
                    <button type="button" className={entry.id === activeLore?.id ? 'is-active' : undefined}
                      aria-current={entry.id === activeLore?.id ? 'page' : undefined}
                      onClick={() => chooseAndReveal(entry.id)}>{entry.title}</button>
                  </li>)}
                </ul>
              </div>
            );
          }) : (
            <div className="records-group">
              <h3>{t('recordsRulesTab')}</h3>
              <ul>
                {filteredRules.map(entry => <li key={entry.id}>
                  <button type="button" className={entry.id === activeRule?.id ? 'is-active' : undefined}
                    aria-current={entry.id === activeRule?.id ? 'page' : undefined}
                    onClick={() => chooseAndReveal(entry.id)}><span className="records-rule-num">{entry.num}</span>{entry.title}</button>
                </li>)}
              </ul>
            </div>
          )}
        </div>

        <div className="records-entry-slot" id="records-panel" role="tabpanel"
          aria-labelledby={kind === 'lore' ? 'records-tab-lore' : 'records-tab-rules'}>
          {!shown && (
            <div className="records-empty">
              <span aria-hidden="true">◇</span>
              <p>{t('recordsEmpty')}</p>
              <button type="button" onClick={() => changeQuery('')}>{t('clear')}</button>
            </div>
          )}
          {activeLore && (
            <article key={activeLore.id} className="record-entry" lang="zh-Hans" aria-labelledby="record-title" data-record-id={activeLore.id}>
              <div className="record-head">
                <p className="record-meta"><span>{categoryLabel(activeLore.category)}</span><span>No. {String(loreRecords.findIndex(entry => entry.id === activeLore.id) + 1).padStart(2, '0')}</span></p>
                <h2 id="record-title">{activeLore.title}</h2>
                {(() => {
                  const aliases = (activeLore.aliases ?? []).filter(alias => alias !== activeLore.title);
                  return aliases.length ? <div className="record-aliases">
                    <span className="record-label">{t('recordsAliases')}</span>
                    {aliases.map(alias => <span key={alias}>{alias}</span>)}
                  </div> : null;
                })()}
                {characterChips(activeLore.characters)}
              </div>
              <ol className="record-paras">
                {activeLore.paragraphs.map((paragraph, i) => <li key={i}>{paragraph}</li>)}
              </ol>
              {relatedTerms(activeLore)}
              {sources(activeLore.source)}
              {pager()}
            </article>
          )}
          {activeRule && (
            <article key={activeRule.id} className="record-entry record-entry--rule" lang="zh-Hans" aria-labelledby="record-title" data-record-id={activeRule.id}>
              <div className="record-head">
                <p className="record-meta"><span>{t('recordsRulesTab')}</span><span>No. {String(ruleRecords.findIndex(entry => entry.id === activeRule.id) + 1).padStart(2, '0')}</span></p>
                <p className="record-rule-roman" aria-hidden="true">{activeRule.num}</p>
                <h2 id="record-title">{activeRule.title}</h2>
              </div>
              <div className="record-sections">
                {activeRule.sections.map((section, i) => <div className="record-section" key={i}>
                  <h3><span>{String(i + 1).padStart(2, '0')}</span>{section.title}</h3>
                  <ol>
                    {section.items.map((item, j) => <li key={j}>{item}</li>)}
                  </ol>
                </div>)}
              </div>
              {sources(activeRule.source)}
              {pager()}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
