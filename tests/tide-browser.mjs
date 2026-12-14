import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {staticPwaServer} from './pwa-server.mjs';
import {fixture} from './inventory-fixture.mjs';
import {openTab} from './navigation.mjs';

const dir=process.env.CI?'.local/rail':'.local/tide',key='abyss-tide-1',classic='endless-abyss-v1';
const server=await staticPwaServer('dist',4232),base='http://127.0.0.1:4232/endless-abyss/';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 await mkdir(dir,{recursive:true});
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await c.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await c.addInitScript(({classic,fixture})=>{
  if(!localStorage.getItem(classic))localStorage.setItem(classic,JSON.stringify({...fixture,savedAt:Date.now()}));
  // Same map as the manual mobile run. Leave unrelated entropy alone.
  const next=crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=1790993683;return a;}return next(a);};
 },{classic,fixture});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12500);
 const raw=k=>p.evaluate(k=>localStorage.getItem(k),k),book=async()=>JSON.parse(await raw(key));
 const action=id=>p.locator('[data-do="'+id+'"]:visible').first();
 const tap=async id=>{await action(id).tap();};
 const shot=async name=>{await p.waitForTimeout(420);await p.screenshot({path:dir+'/tide-'+name+'.png'});};
 async function route(ms){
  for(const m of ms){
   if(m<60){
    if(m>=30)await tap('jump');
    const dest=p.locator('[data-cell="'+(m%30)+'"].go');
    await dest.tap();
   }else await tap(m===60?'recall':m===61?'dock':m===62?'wait':'fit'+(m-70));
   await p.waitForTimeout(m===61?255:174);
   assert.equal((await book()).run.moves.at(-1),m);
  }
 }
 await p.goto(base);await action('start').waitFor();const before=await raw(classic);
 await shot('cover');await tap('sound');await tap('start');await tap('jet');
 await p.locator('.here').waitFor();await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
 for(const [width,height] of [[320,568],[360,740],[768,840],[844,390],[1280,720],[390,844]]){
  await p.setViewportSize({width,height});await shot('sea-'+width);
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('.cell').getBoundingClientRect().width]);
  console.log(width,height,size);assert.ok(size[0]<=width&&size[1]<=height+1&&size[2]>=43);
 }
 const second=await c.newPage();await second.goto(base);await second.locator('[role=alert]').waitFor();
 assert.ok(await second.locator('.go').first().isDisabled());await second.close();
 const first=[3,8,9,14,19,24,29,28,56,46,15,10,5,0,1,2,61],last=[72,3,8,13,18,58,27,55,60,2,61];
 await route(first.slice(0,8));const saved=await raw(key);await shot('whalesong');
 server.setOffline(true);await c.setOffline(true);await p.reload();await p.locator('[data-cell="28"].here').waitFor();assert.equal(await raw(key),saved);
 await route(first.slice(8));await p.reload();await action('fit1').waitFor();
 await route([71,1,6,5,10,15,60,33,4,44,54,19,14,9,4,3,2,61,...last]);
 assert.equal(await p.locator('h2').innerText(),'同一張回程票');await shot('ticket');assert.equal((await book()).best,2675);
 await tap('retry');await p.locator('.past').first().waitFor();await shot('trace');await tap('ghost');assert.equal(await p.locator('.past').count(),0);
 await route([...first,70,1,6,5,10,15,60,33,4,44,19,24,23,28,23,18,13,12,7,2]);
 assert.equal(await p.locator('.meters b').first().textContent(),'0');await shot('zero');
 await route([61,...last]);await shot('final');await p.reload();await action('retry').waitFor();
 assert.equal(await p.locator('h2').innerText(),'零點十四分');
 assert.equal((await book()).wins,2);assert.equal((await book()).found,63);
 assert.equal(await raw(classic),before);console.log('PASS offline 39 + 42 steps, trace, two endings, untouched RPG');
 await tap('title');await tap('menu');const tide=await raw(key);
 await tap('classic');await p.locator('#stage[data-ready=true]').waitFor();await openTab(p,'settings');
 await p.getByText('返回鯨落救援',{exact:true}).click();await action('retry').waitFor();
 assert.equal(await raw(key),tide);assert.deepEqual(errors,[]);
 await tap('start');await tap('pilot');await route(Array(14).fill(62));await action('retry').waitFor();
 assert.equal(await p.locator('h2').innerText(),'最後一口氣');
 await tap('retry');await p.keyboard.press('ArrowRight');assert.deepEqual((await book()).run.moves,[3]);
 await p.evaluate(k=>localStorage.setItem(k,'damaged'),key);await p.reload();await p.locator('[role=alert]').waitFor();
 assert.equal(await raw(key),'damaged');assert.ok(await action('start').isDisabled());assert.deepEqual(errors,[]);
 console.log('PASS offline classic return, loss, keyboard, read-only, corruption');
}finally{await b.close();await server.close();}
