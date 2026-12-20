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

async function setup(t, protect=false) {
  const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1200,height:800}});
  ctx.setDefaultTimeout(20000);
  const errors=[];
  ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
  t.after(async()=>{await ctx.close();assert.deepEqual(errors,[]);});
  await ctx.route('**/*',route=>route.request().url().startsWith(site)?route.continue():route.abort());
  await ctx.addInitScript(protect=>{
    if(location.protocol!=='http:') return;
    localStorage.setItem('manosaba.ui.v2',JSON.stringify({protect,progress:protect?0:12,motion:true}));
  },protect);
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
  assert.equal(await p.locator('main[inert],.blackout,.gallery-viewer-nav').count(),0);
  await p.locator('.gallery-close').click();
  await p.locator('.gallery-shield').waitFor();
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.goto(site+'#theatre');
  await p.locator('main[data-motion=off] .theatre').waitFor();
  await p.locator('.brand-icon').click({clickCount:4});
  await p.locator('.gallery-dialog[open]').waitFor();
  assert.equal(await p.locator('.gallery-dialog[data-wake],main[inert]').count(),0);
});
