import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {openTab,blockProduction} from './navigation.mjs';
import {fixture,item} from './inventory-fixture.mjs';
const output='.local/v06-validation';await fs.mkdir(output,{recursive:true});
const base=process.env.FORGE_TEST_URL||'http://127.0.0.1:4196/endless-abyss/';
const server=process.env.FORGE_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4196','--strictPort'],{stdio:'ignore'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const key='endless-abyss-v1',report={date:new Date().toISOString(),sizes:[],productionWrites:0};
const seed=structuredClone(fixture);seed.bag=[item('upgrade-weapon',2,'武器',{stats:{hp:220,atk:80,def:60,crit:.03,critDmg:.09}}),item('sell-test',0)];seed.floor=2;seed.battle=1;
async function create(viewport,record=false,custom=seed){
 const c=await browser.newContext({viewport,isMobile:viewport.width<760,hasTouch:viewport.width<760,...(record?{recordVideo:{dir:output+'/video',size:viewport}}:{})});await blockProduction(c);
 await c.addInitScript(s=>{if(!sessionStorage.getItem('forge-fixture')){localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()}));localStorage.setItem('endless-abyss-v1-before-cloud','retained-backup');sessionStorage.setItem('forge-fixture','1');}},custom);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('#stage[data-ready=true]').waitFor();await p.locator('#pause').click();return {p,c,errors};
}
const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
try{
 let ready=false;for(let n=0;n<100;n++){try{if((await fetch(base)).ok){ready=true;break;}}catch{}await delay(100)}assert.ok(ready);
 for(const [name,viewport] of [['phone360',{width:360,height:800}],['phone390',{width:390,height:844}],['s25css',{width:412,height:915}],['desktop',{width:1440,height:1000}]]){
  const {p,c,errors}=await create(viewport);await openTab(p,'character');const before=await saved(p);assert.equal(before.forge,undefined);
  const rawGear=JSON.stringify(before.gear);await p.evaluate(()=>{window.__forgeCanvas=document.querySelector('canvas')});
  await openTab(p,'forge');assert.equal(await p.locator('[data-forge-slot]').count(),6);assert.equal(await p.locator('body').getAttribute('data-active-tab'),'forge');
  if(viewport.width<760){assert.equal(await p.locator('#character').isVisible(),false);assert.equal(await p.locator('#inventory').isVisible(),false);const b=await p.locator('#forge-upgrade').boundingBox(),nav=await p.locator('.rpg-nav').boundingBox();assert.ok(b.y+b.height<=nav.y,'preview and upgrade within first screen');}
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const quoteText=await p.locator('#forge-preview').textContent();assert.ok(quoteText.includes('+1.1'));
  const feedback=p.locator('#forge-feedback');
  assert.equal(await feedback.boundingBox(),null,'empty feedback takes no space');
  if(viewport.width<760){
    const button=await p.locator('#forge-upgrade').boundingBox();
    const goal=await p.locator('#forge-goal').boundingBox();
    const gap=goal.y-button.y-button.height;
    assert.ok(gap>=0 && gap<=12,'goal stays close to button');
    await p.screenshot({path:`${output}/${name}-forge-idle.png`});
  }
  const unchanged=await saved(p);assert.equal(unchanged.gold,before.gold);assert.equal(unchanged.forge,undefined);
  const enemyBefore=await p.locator('#enemy-hp').textContent();await p.locator('#forge-upgrade').dblclick();assert.equal(await p.locator('#enemy-hp').textContent(),enemyBefore,'forging never resets enemy HP');const upgraded=await saved(p);assert.equal(await p.evaluate(()=>window.__forgeCanvas===document.querySelector('canvas')),true);assert.equal(upgraded.forge.武器,1);assert.equal(upgraded.gold,before.gold-120);assert.equal(JSON.stringify(upgraded.gear),rawGear);assert.equal(upgraded.kills,before.kills);assert.equal(upgraded.floor,before.floor);assert.deepEqual(upgraded.progress,before.progress);assert.equal(upgraded.savedAt>=before.savedAt,true);assert.ok((await p.locator('#forge-feedback').textContent()).includes('換裝仍保留'));
  assert.ok(await feedback.isVisible());
  await p.screenshot({path:`${output}/${name}-forge.png`});
  await openTab(p,'inventory');await p.locator('[data-item="upgrade-weapon"]').click();assert.ok((await p.locator('#modal-body').textContent()).includes('有效裝備屬性'));assert.equal(await p.locator('.comparison-row').count(),8);await p.locator('#equip').click();assert.equal((await saved(p)).forge.武器,1);assert.equal((await saved(p)).gear.武器.id,'upgrade-weapon');
  await openTab(p,'character');assert.ok((await p.locator('[data-slot="武器"]').textContent()).includes('星紋 +1'));await p.screenshot({path:`${output}/${name}-character.png`});
  await openTab(p,'forge');await p.reload();await p.locator('#stage[data-ready=true]').waitFor({state:'attached'});assert.equal(await p.locator('body').getAttribute('data-active-tab'),'forge');assert.equal((await saved(p)).forge.武器,1);
  // Reload resumes combat. The mounted offscreen canvas and local persistence continue.
  const resumed=await saved(p);await p.waitForFunction(k=>JSON.parse(localStorage.getItem('endless-abyss-v1')).kills>k,resumed.kills,{timeout:15000});assert.equal((await saved(p)).forge.武器,1);
  await openTab(p,'settings');const download=p.waitForEvent('download');await p.locator('#export').click();const file=await download,exported=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.equal(exported.forge.武器,1);assert.equal(exported.gear.武器.id,'upgrade-weapon');p.once('dialog',d=>d.accept());await p.locator('#save-file').setInputFiles({name:'forged-roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...exported,savedAt:Date.now()}))});await p.getByText('匯入成功。',{exact:false}).waitFor();assert.equal((await saved(p)).forge.武器,1);assert.equal(await p.evaluate(()=>localStorage.getItem('endless-abyss-v1-before-cloud')),'retained-backup');
  await openTab(p,'adventure');await p.locator('#pause').click();await openTab(p,'forge');await p.evaluate(()=>{for(const id of ['effects'])localStorage.setItem('endless-abyss-visual-v05',JSON.stringify({effects:false,reducedMotion:true,lowPower:true,sound:false}));});await p.reload();await p.locator('#stage[data-ready=true]').waitFor({state:'attached'});await openTab(p,'adventure');await p.locator('#pause').click();await openTab(p,'forge');await p.locator('[data-forge-slot="頭盔"]').click();await p.locator('#forge-upgrade').click();assert.equal((await saved(p)).forge.頭盔,1);assert.equal(await p.locator('.forge-glow').count(),0);
  assert.deepEqual(errors,[]);report.sizes.push({name,viewport,legacyPreserved:true,doubleClickCharges:1,swapRetains:true,reloadRetains:true,backgroundCombat:true,backup:true,lowPowerNoGlow:true,noOverflow:true});await c.close();
 }
 // Empty/max/insufficient state and storage failures never charge.
 for(const scenario of ['empty','max','poor','quota']){
  const s=structuredClone(seed);s.floor=30;s.battle=5; // Isolate purchase boundaries from a one-hit farming kill racing the pause.
  if(scenario==='empty')delete s.gear.武器;if(scenario==='max')s.forge={武器:10};if(scenario==='poor')s.gold=119;
  const {p,c}=await create({width:390,height:844},false,s);await openTab(p,'forge');
  const before=await saved(p);
  if(scenario==='quota'){
   await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='endless-abyss-v1')throw new DOMException('quota','QuotaExceededError');return original.call(this,k,v);}});
   await p.locator('#forge-upgrade').click();assert.ok((await p.locator('#forge-feedback').textContent()).includes('未扣款'));assert.equal((await saved(p)).gold,before.gold);assert.equal((await saved(p)).forge,undefined);assert.ok((await p.locator('#forge-gold').textContent()).includes(before.gold.toLocaleString()));
  }else assert.equal(await p.locator('#forge-upgrade').isDisabled(),true,scenario+' gold='+before.gold);
  await c.close();
 }
 if(!process.env.SKIP_FORGE_VIDEO){
  // Actual 40s interaction recording. No gameplay transport goes to production.
  const {p,c,errors}=await create({width:390,height:844},true);const video=p.video();
  await openTab(p,'character');await p.waitForTimeout(4000);await openTab(p,'forge');await p.waitForTimeout(5000);await p.locator('#forge-upgrade').click();await p.waitForTimeout(4000);await p.locator('[data-forge-slot="盔甲"]').click();await p.waitForTimeout(2000);await p.locator('#forge-upgrade').click();await p.waitForTimeout(3000);
  await openTab(p,'adventure');await p.locator('#pause').click();await p.waitForTimeout(8000);await openTab(p,'inventory');await p.locator('[data-item="upgrade-weapon"]').click();await p.waitForTimeout(3000);await p.locator('#equip').click();await openTab(p,'character');await p.waitForTimeout(4000);await openTab(p,'forge');await p.locator('[data-forge-slot="武器"]').click();await p.waitForTimeout(4000);
  assert.equal((await saved(p)).forge.武器,1);assert.deepEqual(errors,[]);await c.close();report.video=await video.path();
 }
 await fs.writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server?.kill();}
