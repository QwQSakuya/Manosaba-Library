import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speakerColor, nameMetrics, scriptBreaks, supportingName, supportingColor } from '../src/features/dialogue/typography.ts';

const cast=JSON.parse(readFileSync(new URL('../src/features/cast/portraits.json',import.meta.url)));

test('all portrait speakers have distinct dialogue inks and complete name runs',()=>{
  assert.equal(speakerColor('Hiro'),'#f25054');
  assert.equal(speakerColor('Ema'),'#ff92b4');
  assert.equal(speakerColor('Hanna'),'#aaca1f');
  assert.equal(new Set(cast.map(p=>speakerColor(p.id))).size,13);
  for (const {id,name} of cast) {
    assert.notEqual(speakerColor(id),'#ffffff');
    for (const lang of ['zh-Hans','zh-Hant','ja']) {
      assert.equal(nameMetrics(name[lang])?.length,Array.from(name[lang]).length,id+' '+lang);
    }
  }
});

test('nameplate spacing follows script language and keeps unknown speakers neutral',()=>{
  assert.deepEqual(nameMetrics('二阶堂希罗'),[[0,0,136],[140,2,73],[213,2,73],[290,0,118],[412,2,75]]);
  assert.deepEqual(nameMetrics('二階堂希羅'),nameMetrics('二阶堂希罗'));
  assert.equal(nameMetrics('二階堂ヒロ')[3][2],108);
  assert.equal(nameMetrics('custom'),undefined);
  assert.equal(speakerColor('EmaFake'),'#ffffff');
  assert.equal(supportingColor('月代雪'),'#c5d4eb');
  assert.equal(supportingName('WitchCandidate3','zh-Hans'),'预备魔女3');
  assert.equal(supportingName('Warden','ja'),'ゴクチョー');
});

test('one script break produces one line break in both printers',()=>{
  assert.equal(scriptBreaks('A<br>\nB<br />\r\nC<BR>D'),'A\nB\nC\nD');
  assert.equal(scriptBreaks('A<br><br>　B'),'A\n\n　B');
});
