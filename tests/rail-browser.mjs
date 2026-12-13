import {chromium} from 'playwright';
import {blockProduction,openTab} from './navigation.mjs';
import {fixture} from './inventory-fixture.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const dir='.local/rail';await mkdir(dir,{recursive:true});
try{
 const c=await browser.newContext({viewport:{width:360,height:800},hasTouch:true,isMobile:true});await blockProduction(c);
 await c.addInitScript(s=>{if(!localStorage.getItem('endless-abyss-v1'))localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()}));},fixture);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
 const click=sel=>p.locator(sel).click();
 const capture=async name=>{
  assert.ok(await p.locator('#rail').evaluate(d=>d.scrollWidth<=d.clientWidth));
  await p.screenshot({path:dir+'/'+name+'.png'});
 };
 await p.goto('http://127.0.0.1:4173/endless-abyss/');
 await p.locator('#stage[data-ready=true]').waitFor();await click('#pause');
 await p.screenshot({path:dir+'/home.png'});
 await click('#rail-launch');await capture('opening');
 await click('#rail-sound');await click('#rail-sound');
 let count=0;
 for(const move of 'pp0ssgbnp0sgbsgbnn0sgbsgbss2'){
  await p.waitForTimeout(310);await click('[data-move="'+move+'"]');
  assert.equal((await saved()).rail?.serial,++count,'saved '+count+' '+await p.locator('#rail-error').textContent());
  if(count===4){
   await capture('combat');
   const before=await saved();await p.reload();await p.locator('#stage[data-ready=true]').waitFor();
   await click('#rail-launch');assert.deepEqual((await saved()).rail,before.rail);
  }
  if(count===10){await p.setViewportSize({width:820,height:900});await capture('wide');}
  if(count===17)await p.setViewportSize({width:320,height:690});
 }
 await capture('ending');assert.equal((await saved()).rail.endings,4);assert.equal((await saved()).rail.paid,3);
 await click('#rail-close');
 await click('#reward-all');assert.ok((await saved()).rpg.nonce>0);
 await openTab(p,'character');await click('#growth-menu summary');await click('[data-plan="2"]');
 assert.equal(await p.locator('#loadout-2').inputValue(),'renew');
 await click('#save-loadout');assert.equal((await saved()).rpg.strategy,'survival');
 await openTab(p,'forge');await click('#craft-menu summary');
 await p.locator('#recipe-filter').selectOption('set');
 assert.ok(await p.locator('[data-recipe]').count()>0);
 await click('[data-steps="3"]');
 const before=await saved();await p.locator('#forge-upgrade').dblclick();const after=await saved();
 assert.equal(after.forge.武器,3);assert.equal(before.gold-after.gold,1170);
 await openTab(p,'inventory');await click('#idle-rules');assert.ok(await p.locator('#auto-dismantle').isVisible());
 assert.deepEqual(errors,[]);console.log('PASS campaign, resume, resizing, ending, triple forge and inventory controls');
}finally{await browser.close();}
