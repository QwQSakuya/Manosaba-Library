import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright-core';

const dist = resolve('dist');
const html = readFileSync(resolve(dist,'index.html'),'utf8');
const base = process.env.SITE_BASE || html.match(/(?:href|src)="(\/[^"]*?)_astro\//)?.[1] || '/';
const types = {'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html; charset=utf-8',
  '.woff2':'font/woff2','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server = createServer((req,res) => {
  // Serve the build as actual files. No SPA fallback to mask missing legacy pages.
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (path.startsWith(base)) {
      const file = resolve(dist,path.slice(base.length)||'index.html');
      if (file.startsWith(dist+sep) && statSync(file).isFile()) {
        res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
        createReadStream(file).pipe(res);
        return;
      }
    }
  } catch { /* invalid or missing */ }
  res.writeHead(404).end();
});
let browser, site;
before(async () => {
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  site = 'http://127.0.0.1:'+server.address().port+base;
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
after(async () => { await browser?.close(); server.close(); });

async function setup(t, protect=false,locale="zh-Hans") {
  const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1200,height:800}});
  ctx.setDefaultTimeout(20000);
  const errors=[];
  ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
  t.after(async()=>{await ctx.close();assert.deepEqual(errors,[]);});
  await ctx.route('**/*',route=>route.request().url().startsWith(site)?route.continue():route.abort());
  await ctx.addInitScript(({protect,locale})=>{
    if(location.protocol!=='http:') return;
    localStorage.setItem('manosaba.ui.v2',JSON.stringify({locale,protect,progress:protect?0:12,motion:true}));
  },{protect,locale});
  return ctx;
}

test('simultaneous inserts sync in both tabs and survive a reload', async t=>{
  const ctx=await setup(t);
  const pages=await Promise.all([ctx.newPage(),ctx.newPage()]);
  await Promise.all(pages.map(async (p,i)=>{
    await p.goto(site+'#library/notes');
    await p.locator('.personal-empty button').click();
    await p.locator('#personal-note-form input').fill('entry '+i);
  }));
  await Promise.all(pages.map(p=>p.locator('#personal-note-form [type=submit]').click()));
  async function check(p){
    await p.waitForFunction(()=>document.querySelectorAll('.personal-note h3').length===2);
    assert.deepEqual((await p.locator('.personal-note h3').allTextContents()).sort(),['entry 0','entry 1']);
  }
  await Promise.all(pages.map(check));
  await Promise.all(pages.map(async p=>{await p.reload(); await check(p);}));
  const [a,b]=pages;
  await b.locator('.personal-note').filter({hasText:'entry 0'}).locator('button').first().click();
  await b.locator('#personal-note-form input').fill('edited elsewhere');
  await b.locator('#personal-note-form [type=submit]').click();
  await a.locator('.personal-note h3').filter({hasText:'edited elsewhere'}).waitFor();
  a.once('dialog',d=>d.accept());
  await a.locator('.personal-note').filter({hasText:'entry 1'}).locator('button').nth(1).click();
  await b.waitForFunction(()=>document.querySelectorAll('.personal-note').length===1);
});

test('a quota failure in the import form leaves both active and recovery data untouched',async t=>{
  const ctx=await setup(t);
  const p=await ctx.newPage();
  const backup=title=>({app:'manosaba-library',version:1,exportedAt:'2026-01-01',preferences:{progress:4},
    theatre:{saved:[title]},audio:null,notes:{version:1,notes:[{id:'x',title,body:title,createdAt:1,updatedAt:2}]}});
  await p.addInitScript(previous=>{
    if(location.protocol!=='http:') return;
    localStorage.setItem('manosaba.library.recovery.v1',JSON.stringify(previous));
    localStorage.setItem('manosaba.library.v1',JSON.stringify([{id:'old',title:'current',body:'current'}]));
  },backup('older'));
  await p.goto(site+'#library/backup');
  await p.locator('.personal-recovery').waitFor();
  const snapshot=()=>p.evaluate(async()=>{
    const db=await new Promise((ok,fail)=>{
      const req=indexedDB.open('manosaba.library.v2');
      req.onsuccess=()=>ok(req.result);
      req.onerror=()=>fail(req.error);
    });
    const names=Array.from(db.objectStoreNames);
    const tx=db.transaction(names);
    const results=await Promise.all(names.map(name=>new Promise(ok=>{
      const req=tx.objectStore(name).getAll();
      req.onsuccess=()=>ok(req.result);
    })));
    db.close();
    return results;
  });
  const before=await snapshot();
  await p.evaluate(()=>{
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==='notes'){window.failed=true;throw new DOMException('full','QuotaExceededError');}
      return add.apply(this,args);
    };
  });
  await p.locator('.personal-upload input').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup('replacement')))});
  await p.locator('.personal-preview .personal-primary').click();
  await p.locator('.personal-error').waitFor();
  assert.equal(await p.evaluate(()=>window.failed),true);
  assert.deepEqual(await snapshot(),before);
  await p.reload();
  await p.locator('.personal-recovery button').click();
  await p.locator('.personal-flash').waitFor();
  await p.locator('#personal-tab-notes').click();
  await p.locator('.personal-note h3').filter({hasText:'older'}).waitFor();
});

test('the built compatibility pages resolve on the configured base, including old player tracks',async t=>{
  const ctx=await setup(t);
  const p=await ctx.newPage();
  assert.equal(/name="robots" content="noindex"/.test(html),process.env.PUBLIC_PREVIEW==='true');
  const cases=[
    ['act01.html#node-0101Adv04','#story/act01/0101Adv04/read'],
    ['act02.html#node-0201Adv01','#story/act02/0201Adv01/read'],
    ['gallery.html#workshop','#workshop'],['workshop.html#alisa','#workshop/alisa'],
    ['gallery.html?open=Still_330_001&wakeup=1','?open=Still_330_001&wakeup=1#gallery/stills/Still_330_001'],
    ['records.html','#records'],['evidence.html','#evidence'],['audio.html','#audio'],
    ['archive.html#voice','#archive/voice'],['credits.html','#credits'],
    ['player.html?id=Bgm_012_001_Intro','?id=Bgm_012_001_Intro#audio/bgm/Bgm_012_001_Intro']
  ];
  for(const [from,to] of cases) {
    await p.goto(site+from,{waitUntil:'commit'});
    await p.waitForURL(site+to,{waitUntil:'commit'});
  }
  await p.locator('.audio-mini strong').filter({hasText:'Bgm 012 001 Intro'}).waitFor();
  assert.equal(await p.locator('.audio-tabs button').nth(1).getAttribute('aria-pressed'),'true');
});

test('malformed Gallery links fall back to the landing view',async t=>{
  const p=await (await setup(t)).newPage();
  await p.goto(site+'#gallery/stills/%E0%A4%A');
  await p.locator('.gallery-card').first().waitFor();
  assert.equal(await p.locator('.gallery-dialog[open]').count(),0);
  await p.goto(site+'#gallery/%EF%/Still_330_001');
  await p.waitForFunction(()=>document.querySelector('.gallery-cats button[aria-pressed=true]'));
  assert.equal(await p.locator('.gallery-dialog[open]').count(),0);
});

const scene = '#story/act01/0101Adv04/read/';
test('direct story entry queues the latest still while the catalogue is delayed',async t=>{
  const p=await (await setup(t)).newPage();
  let release;
  const delay=new Promise(ok=>{release=ok;});
  await p.route('**/theatre.json',async r=>{await delay;await r.continue();});
  await p.goto(site+scene+'0101Adv04_Ema012/timeline',{waitUntil:'domcontentloaded'});
  await p.locator('.play-entry').first().waitFor();
  await p.goto(site+scene+'0101Adv04_Narrative078/timeline',{waitUntil:'commit'});
  await p.locator('[data-row="184"]').waitFor({state:'attached'});
  await p.waitForFunction(()=>document.querySelector('[data-row="184"]')?.matches('.active,[aria-current=true]'));
  release();
  await p.goto(site+'#theatre');
  await p.locator('.theatre .resume').waitFor();
  await p.locator('.projection .current img.scene[src*="Still_010_001"]').waitFor();
  assert.equal(await p.locator('.theatre').getAttribute('data-category'),'stills');
  await p.locator('.theatre .resume').click();
  await p.locator('.theatre .resume').waitFor({state:'hidden'});
});

test('actual audio element plays one intro, advances to the loop, and stays there across lines', async t=>{
  const p=await (await setup(t)).newPage();
  // Serve the checked-in intro and a short local Ogg in place of the remote loop.
  // Chromium decodes and plays both, including a native ended event and loop wrap.
  const intro=readFileSync('assets/audio/bgm/Common/Bgm_012_001_Intro.ogg');
  const loop=readFileSync('assets/audio/sfx/Common/Sfx_Common_004 Hit.ogg');
  await p.route(/Bgm_012_001_(Intro|Loop)\.ogg/,r=>r.fulfill({contentType:'audio/ogg',body:r.request().url().includes('Intro')?intro:loop}));
  await p.addInitScript(()=>{
    window.music=[];
    for(const event of ['playing','ended','seeked']) document.addEventListener(event,e=>{
      const audio=e.target;
      if(!audio.matches?.('.replay-music'))return;
      window.music.push([event,audio.src.split('/').pop(),audio.loop]);
    },true);
  });
  await p.goto(site+scene+'0101Adv04_Narrative078/timeline');
  await p.locator('.play-entry').first().click();
  await p.waitForFunction(()=>window.music.length>0);
  assert.deepEqual(await p.evaluate(()=>window.music[0]),['playing','Bgm_012_001_Intro.ogg',false]);
  await p.locator('.replay-auto').evaluate(b=>b.click());
  await p.locator('.replay-music').evaluate(a=>{a.playbackRate=4;});
  await p.waitForFunction(()=>window.music.some(([name,src,loop])=>name==='playing'&&src.includes('Loop')&&loop));
  await p.locator('.stage-step').evaluate(b=>b.click());
  await p.waitForFunction(()=>location.hash.includes('Ema020')&&window.music.some(([name,src])=>name==='seeked'&&src.includes('Loop')));
  const events=await p.evaluate(()=>window.music);
  const transition=events.findIndex(([name,src])=>name==='playing'&&src.includes('Loop'));
  assert.ok(transition>0);
  assert.deepEqual(events.slice(0,transition).filter(([name])=>name==='ended'),
    [['ended','Bgm_012_001_Intro.ogg',false]]);
  assert.ok(events.slice(transition).every(([,src])=>src.includes('Loop')));
  assert.equal(await p.locator('.replay-music').evaluate(a=>a.loop&&!a.paused),true);
});

test('four emblem clicks wake inside the current gallery without lifting the spoiler gate',async t=>{
  const p=await (await setup(t,true)).newPage();
  await p.goto(site);
  await p.locator('.moth.first').waitFor();
  await p.locator('.brand-icon').click({clickCount:4});
  await p.waitForURL(site+'#gallery/stills/Still_330_001');
  const viewer = p.locator('dialog.gallery-dialog[open][data-wake=opening]');
  await viewer.waitFor();
  assert.equal(await viewer.evaluate(node=>getComputedStyle(node,'::before').animationName),'open-eyes');
  await p.locator('dialog.gallery-dialog[data-wake]').waitFor({state:'detached'});
  assert.equal(await p.locator('.gallery-viewer-stage img').getAttribute('alt'),'Still_330_001');
  assert.equal(await p.locator('main[inert],.blackout,.gallery-viewer-nav,.raw-original').count(),0);
  await p.locator('.gallery-close').click();
  await p.locator('.gallery-shield').waitFor();
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.goto(site+'#theatre');
  await p.locator('main[data-motion=off] .theatre').waitFor();
  await p.locator('.brand-icon').click({clickCount:4});
  await p.locator('.gallery-dialog[open]').waitFor();
  assert.equal(await p.locator('.gallery-dialog[data-wake],main[inert]').count(),0);
});

test('archive cover, previews, search links and legacy English categories work on narrow screens', async t=>{
  const p=await (await setup(t,true)).newPage();
  await p.setViewportSize({width:390,height:844});
  await p.goto(site+'#archive');
  const cover=p.locator('.vault-volumes');
  await cover.waitFor();
  assert.ok((await cover.boundingBox()).y>(await p.locator('.vault-title').boundingBox()).y);
  await cover.locator('a').first().click();
  await p.locator('.sample').first().click();
  await p.locator('.archive-sample img').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.archive-sample').waitFor({state:'detached'});
  await p.locator('.archive-search input').fill('Still_330_001');
  await p.reload();
  await p.locator('.archive-row strong').filter({hasText:'Still_330_001.tga'}).first().waitFor();
  assert.equal(await p.locator('.sample img').count(),0);
  await p.goto(site+'#archive/voice');
  await p.waitForFunction(()=>document.querySelector('.archive-row strong')?.textContent.endsWith('.ogg'));
  await p.route(/\.ogg$/,r=>r.fulfill({contentType:'audio/ogg',body:readFileSync('assets/audio/bgm/Common/Bgm_012_001_Intro.ogg')}));
  await p.locator('.sample').first().click();
  await p.waitForFunction(()=>document.querySelector('.audition audio')?.currentTime>0);
  await p.locator('.audition button').click();
  assert.equal(await p.locator('.audition audio').evaluate(el=>el.paused),true);
  await p.locator('.archive-search input').fill('no-such-file-in-this-category');
  await p.locator('.archive-empty button').click();
  assert.equal(new URL(p.url()).hash,'#archive/all');
  assert.equal(await p.locator('.archive-search input').inputValue(),'');
  await p.locator('.archive-imprint a').click();
  await cover.waitFor();
});

test('search distinguishes protected dialogue from no match without showing the line',async t=>{
  const p=await (await setup(t,true)).newPage();
  await p.goto(site);
  await p.locator('.tools button').first().click();
  await p.locator('.query input').fill('这是哪里');
  await p.locator('.hit-status').filter({hasText:'隐藏'}).waitFor();
  assert.equal(await p.locator('.text-hits a').count(),0);
  await p.locator('.search-limit button').first().click();
  await p.locator('.chooser .limits button').last().click();
  await p.locator('.text-hits a').first().click();
  await p.locator('.utterance[aria-current=true]').filter({hasText:'这是哪里'}).waitFor();
});

test('annotating a line links back to its exact location, with an enlarged dialogue proof',async t=>{
  const p=await (await setup(t)).newPage();
  const route=scene+'0101Adv04_Ema012/timeline';
  await p.goto(site+route);
  await p.locator('.utterance[aria-current=true] .source-toggle').nth(1).click();
  await p.locator('.margin-note textarea').fill('Reading test');
  await p.locator('.margin-note [type=submit]').click();
  await p.locator('.note-saved').click();
  await p.locator('.personal-note-target a').first().click();
  await p.locator('.compose-line').waitFor();
  assert.equal(new URL(p.url()).hash,route);
  await p.locator('.compose-line').click();
  await p.locator('.proof-open').click();
  await p.locator('.proof-view[open]').waitFor();
  assert.equal(await p.locator('.proof-view canvas').evaluate(el=>el.width),2560);
  await p.keyboard.press('Escape');
  await p.locator('.proof-view[open]').waitFor({state:'detached'});
});

test('workshop undo and redo restore the selected head group',async t=>{
  const ctx=await setup(t);
  await ctx.route('**/web/chara/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice('/web/chara/'.length);
    if(['index.json','ema/manifest.json'].includes(name))
      return route.fulfill({path:resolve('tests/fixtures/chara',name),contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}});
    return route.fulfill({body:'<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>',contentType:'image/svg+xml',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const p=await ctx.newPage();
  await p.goto(site+'#workshop/ema');
  const selected=()=>p.locator('.head-family [aria-pressed=true]').innerText();
  await p.locator('.head-family button').last().click();
  assert.equal(await selected(),'02');
  await p.locator('.studio-history button').first().click();
  assert.equal(await selected(),'01');
  await p.keyboard.press('Control+Shift+z');
  assert.equal(await selected(),'02');
});

test('gallery collections retain text filters and link both ways to the original image',async t=>{
  const p=await (await setup(t)).newPage();
  await p.setViewportSize({width:320,height:700});
  await p.goto(site+'#gallery');
  await p.locator('.gallery-search input').fill('Background_009_001');
  await p.locator('.gallery-browse').click();
  const collections=p.locator('.gallery-shelves button');
  await collections.first().waitFor();
  assert.equal(await collections.count(),16);
  await collections.filter({hasText:/场景背景|場景背景|Backgrounds/}).first().click();
  await p.locator('.gallery-card').first().click();
  await p.locator('a.raw-original').click();
  await p.locator('.archive-row .sample').first().click();
  await p.locator('.archive-sample a').click();
  await p.locator('.gallery-dialog[open]').waitFor();
  assert.equal(await p.locator('.gallery-viewer-stage img').getAttribute('alt'),'Background_009_001');
  await p.keyboard.press('Escape');
  await p.locator('.gallery-dialog[open]').waitFor({state:'detached'});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});

test('switching between timeline and long scroll preserves the active scene',async t=>{
  const p=await (await setup(t)).newPage();
  await p.goto(site+'#story/act01/0101Adv04/timeline');
  const selected=p.locator('[data-scene="act01-0101Adv04"][aria-current=true]');
  await selected.waitFor();
  await p.locator('.editions button').last().click();
  await p.locator('.leaves button[aria-current=true]').waitFor();
  assert.match(p.url(),/0101Adv04\/scroll/);
  await p.locator('.editions button').first().click();
  await selected.waitFor();
  await p.locator('.travelling-print').waitFor({state:'detached'});
  assert.match(p.url(),/0101Adv04\/timeline/);
});

test('small-screen reading, world index and about sections stay accessible',async t=>{
  const p=await (await setup(t,false,'en')).newPage();
  await p.setViewportSize({width:320,height:700});
  await p.goto(site+'#credits');
  await p.locator('.credits-front button').first().click();
  await p.locator('.credits-paper').waitFor();
  assert.equal(new URL(p.url()).hash,'#credits/rights');
  await p.goBack();
  await p.locator('.rose-window').waitFor();
  await p.goto(site+'#records');
  const jump=p.locator('.records-jump');
  await jump.click();
  await p.locator('.records-group button').nth(1).click();
  assert.equal(await jump.getAttribute('aria-expanded'),'false');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(site+'#evidence');
  await p.locator('.evidence-act-tabs button').last().click();
  await p.locator('.evidence-chapter-tabs button').first().waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(site+'#story/act01/0101Trial01/read');
  await p.locator('main:lang(en) .book-tools .line-count').waitFor();
  for(const selector of ['.line-count','.play-entry','.script-switch','details summary']) {
    const box=await p.locator('.book-tools '+selector).first().boundingBox();
    assert.ok(box && box.x>=0 && box.x+box.width<=320,selector);
  }
});

async function atTrial(t,id,label){
  const page=await (await setup(t)).newPage();
  await page.goto(site+'#story/act01/'+id+'/read/'+id+'_'+label+'/scroll');
  await page.locator('.play-entry').waitFor();
  return page;
}

test('Coco: the highlighted words target different replies, Auto waits, and a rejection returns to the statement',async t=>{
  const p=await atTrial(t,'0102Trial03','Coco002');
  assert.equal(await p.locator('.transcript .utterance').count(),17);
  await p.locator('.play-entry').click();
  const words=p.locator('.debate-line [data-objection]');
  await words.first().waitFor();
  assert.deepEqual(await words.allTextContents(),['自杀','事故','病死']);
  await p.locator('.replay-stage audio').first().evaluate(a=>a.dispatchEvent(new Event('ended')));
  assert.match(p.url(),/Coco002/);
  await words.first().click();
  const replies=p.locator('.court-options [data-reply]');
  assert.deepEqual(await replies.allTextContents(),['是自杀']);
  await p.keyboard.press('Escape');
  await p.locator('.court-options').waitFor({state:'detached'});
  await words.nth(1).click();
  assert.deepEqual(await replies.allTextContents(),['是事故']);
  await p.locator('.verdict-back').click();
  await words.first().click();
  await replies.first().click();
  await p.waitForURL(/Ema003/);
  await p.locator('.replay-auto').evaluate(b=>{if(b.getAttribute('aria-pressed')==='true')b.click()});
  assert.equal(await p.locator('.transcript .utterance').count(),9);
  for(let row=18;row<=25;row++){
    await p.keyboard.press('ArrowRight');
    await p.locator('[data-row="'+row+'"][aria-current=true]').waitFor();
  }
  await p.keyboard.press('ArrowRight');
  await p.waitForURL(/Coco002/);
  await words.nth(1).click();
  await replies.first().click();
  await p.waitForURL(/Ema009/);
  assert.equal(await p.locator('.transcript [data-row="25"]').count(),0);
  assert.equal(await p.locator('.transcript [data-row="35"]').count(),0);
});

test('a follow-up stays open until the player picks a response on mobile',async t=>{
  const p=await atTrial(t,'0101Trial01','Ema008');
  await p.setViewportSize({width:390,height:844});
  await p.locator('.play-entry').click();
  await p.keyboard.press('ArrowRight');
  await p.locator('.court-options').waitFor();
  assert.deepEqual(await p.locator('.court-options [data-reply]').allTextContents(),['手指','魔法','吹气']);
  await p.keyboard.press('ArrowRight');
  assert.match(p.url(),/Ema008/);
  await p.locator('.court-options [data-reply$="Choice004"]').click();
  await p.waitForURL(/Ema018/);
});

test('evidence can be inspected and confirmed, wrong exhibits retry the prompt, correct evidence can lead to a witness',async t=>{
  const p=await atTrial(t,'0104Trial06','Ema026');
  await p.locator('.play-entry').click();
  await p.locator('.replay-auto').evaluate(b=>b.click());
  const confirm=p.locator('.trial-exhibit [data-reply]');
  await p.keyboard.press('ArrowRight');
  await p.locator('.trial-book').waitFor();
  assert.equal(await confirm.count(),0);
  await p.locator('[data-item$="__evidence_4-2"]').click();
  assert.match(p.url(),/Ema026/);
  await confirm.click();
  await p.waitForURL(/Ema027/);
  for(let i=55;i<=57;i++){
    await p.keyboard.press('ArrowRight');
    await p.locator('[data-row="'+i+'"][aria-current=true]').waitFor();
  }
  await p.keyboard.press('ArrowRight');
  await p.waitForURL(/Ema026/);
  await p.keyboard.press('ArrowRight');
  await p.locator('[data-item$="__evidence_4-3"]').click();
  assert.equal(await p.locator('.trial-exhibit strong').textContent(),'安眠药');
  await confirm.click();
  await p.waitForURL(/Ema036/);
  for(let i=70;i<=91;i++){
    await p.keyboard.press('ArrowRight');
    await p.locator('[data-row="'+i+'"][aria-current=true]').waitFor();
  }
  await p.keyboard.press('ArrowRight');
  await p.locator('[data-item$="__witness_Alisa"]').click();
  assert.equal(await p.locator('.trial-exhibit strong').textContent(),'紫藤亚里沙');
  await confirm.click();
  await p.waitForURL(/Ema068/);
  // The 38th record is an inventory update, not spoken dialogue.
  assert.equal(await p.locator('.transcript .utterance').count(),37);
  assert.equal(await p.locator('[data-row="156"]').count(),0);
});

test('Act II carries the unlocked argument from reading into Japanese replay',async t=>{
  const p=await (await setup(t)).newPage();
  await p.goto(site+'#story/act02/0201Trial02/read/0201Trial02_Sherry004/scroll');
  await p.locator('.trial-options [data-reply$="Choice002"]').waitFor();
  assert.equal(await p.locator('.trial-options [data-reply$="Choice004"]').count(),0);
  await p.locator('.trial-options [data-reply$="Choice002"]').click();
  await p.locator('.trial-retry').click();
  await p.locator('[data-row="7"] .quotation').click();
  await p.locator('.trial-options [data-reply$="Choice004"]').waitFor();
  await p.locator('.script-switch button').last().click();
  await p.locator('.play-entry').click();
  await p.locator('.debate-line [data-objection]').first().click();
  await p.locator('.court-options [data-reply$="Choice004"]').click();
  await p.locator('[data-row="69"][aria-current=true]').waitFor();
  assert.equal(await p.locator('.transcript .utterance').count(),30);
});
