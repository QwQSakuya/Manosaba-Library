import { scriptBreaks } from './typography';

type Quote = { name:string; color:string; body:string; from:string };
let quote:Quote|undefined;

export function sendQuote(speaker:string, color:string, line:string) {
  quote={name:speaker,color,from:location.hash,
    body:scriptBreaks(line).replace(/<\/?(?:ruby|b|size|color)(?:=[^>]*)?>/gi,'')};
  location.hash='dialogue';
}

export function receiveQuote() {
  const initial=quote;
  quote=undefined;
  return initial;
}
