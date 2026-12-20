import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('credits colophon keeps original attributions, accomplices, references and licence text', () => {
  const source = readFileSync(new URL('../src/features/credits/Credits.tsx', import.meta.url), 'utf8');
  for (const text of ['Re,AER LLC / Acacia', 'CIRCLE LINE GAMES', '喜多南、泷口流', '梅まろ', '近藤佑辅', 'SLAVE.V-V-R', '影月', 'Cli-CuvrP', '樱雨艾玛', '寄居蟹', 'Milchu', '23099077', '142562975', 'CC BY-NC-SA 4.0']) {
    assert.ok(source.includes(text), text);
  }
  for (const url of ['https://manosaba.com/', 'https://store.steampowered.com/app/3101040/', 'https://space.bilibili.com/1909440963', 'https://space.bilibili.com/497811794', 'https://space.bilibili.com/688718224', 'https://www.pixiv.net/users/23099077', 'https://github.com/QwQSakuya/Manosaba-trial-tagger', 'https://github.com/QwQSakuya/Manosaba-Library', 'https://creativecommons.org/licenses/by-nc-sa/4.0/']) {
    assert.ok(source.includes(url), url);
  }
  assert.match(source, /本站为非官方、非营利性质的粉丝资料站/);
  assert.match(source, /感谢游玩这款游戏的/);
});

test('Library replaces the credits.html exit with #credits after all legacy exits were retired', () => {
  const source = readFileSync(new URL('../src/components/Library.tsx', import.meta.url), 'utf8');
  assert.match(source, /href="#credits"/);
  assert.doesNotMatch(source, /credits: 'credits.html'/);
  assert.match(source, /const colophon = \/\^#credits/);
  assert.match(source, /credits \? 'creditsTitle'/);
  assert.match(source, /href="#workshop"/);
  assert.doesNotMatch(source, /workshop: 'gallery\.html#workshop'/);
});
