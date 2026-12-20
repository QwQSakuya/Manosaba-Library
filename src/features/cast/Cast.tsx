import { NoahTide } from '../secrets/NoahTide';
import { memo, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react';
import type { Locale, Translate } from '../../i18n/interface';
import { people } from './people';
import { mountFan } from './fan';

const roman = 'I II III IV V VI VII VIII IX X XI XII XIII'.split(' ');
const rays = Array.from({ length: 36 }, (_, i) =>
  <path key={i} transform={'rotate(' + i * 10 + ' 144 162)'} d="M144 16L142 32 144 48 146 32Z" />);

export const Portrait = memo(function Portrait({ index }: { index: number }) {
  const person = people[index];
  return (
    <span className="print" data-portrait={person.id} style={{ '--color': person.color } as CSSProperties}>
      <svg className="halo" viewBox="0 0 288 420" aria-hidden="true">
        <circle cx="144" cy="162" r="119" />
        <circle cx="144" cy="162" r="125" />
        {rays}
      </svg>
      <img draggable="false" alt="" src={person.image} />
      <svg className="foil" viewBox="0 0 288 420" aria-hidden="true">
        <rect x="9" y="9" width="270" height="402" rx="5" />
        <rect x="14" y="14" width="260" height="392" rx="3" />
        <use href="#corners" />
        <use href="#corners" transform="translate(0 420) scale(1 -1)" />
        <path fill="#251c20" d="M109 10Q123 17 144 44Q165 17 179 10Z" />
        <text x="145" y="28" textAnchor="middle" className="roman">{roman[index]}</text>
        <use href="#gem" transform="translate(144 319) scale(.7)" />
        <path d="M38 338Q68 323 131 319M157 319Q220 323 250 338 M69 386H119M169 386H219" />
        <text x="144" y="363" textAnchor="middle">{person.id}</text>
        <use href="#gem" transform="translate(144 386) scale(.58)" />
      </svg>
      <span className="gloss" />
    </span>
  );
});

export type FanHandle = Pick<ReturnType<typeof mountFan>, 'choose'>;

interface Props {
  ref: Ref<FanHandle>;
  index: number;
  select: (i: number) => void;
  t: Translate;
  locale: Locale;
  allowRed: boolean;
  allowWings: boolean;
  animate: boolean;
  open: () => void;
}

export default function Cast({ ref, index, select, t, locale, allowRed, allowWings, animate, open }: Props) {
  const rack = useRef<HTMLDivElement>(null);
  const fan = useRef<ReturnType<typeof mountFan> | null>(null);
  const [roll] = useState(Math.random);
  const hall = roll < .08 && allowRed ? 'red' :
    roll >= .08 && roll < .10 && allowWings ? 'wings' : 'default';
  useEffect(() => {
    const controller = mountFan(rack.current!, index, select, animate);
    fan.current = controller;
    return () => controller.dispose();
  }, [animate, select]);

  // Only a new request may change the target. Passing a card during a spin
  // updates the caption, but must not send that card back as a new target.
  useImperativeHandle(ref, () => ({ choose: i => fan.current?.choose(i) }), []);

  return (
    <section className="cast" data-hall={hall} aria-label={t('book')}>
      <div className="rack" ref={rack}>
        {people.map((actor, i) => (
          <button key={actor.id} aria-label={actor.name[locale]} tabIndex={i === index ? 0 : -1}
            className={i === index ? 'card selected' : 'card'}
            onClick={() => {
              if (i === index) open();
              else fan.current?.choose(i);
            }}>
            <Portrait index={i} />
          </button>
        ))}
      </div>
      {people[index].id==='Noah' && <NoahTide fan/>}
      <div className="signature">
        <button aria-label={t('prev')} onClick={() => fan.current?.step(-1)}>⟵</button>
        <button className="open" onClick={open}>
          <strong key={index} aria-live="polite">{people[index].name[locale]}</strong>
          <small><i aria-hidden="true"/>{t('open')}<i aria-hidden="true"/></small>
        </button>
        <button aria-label={t('next')} onClick={() => fan.current?.step(1)}>⟶</button>
      </div>
    </section>
  );
}
