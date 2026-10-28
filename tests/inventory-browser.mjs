import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {openTab,blockProduction} from './navigation.mjs';
const output='.local/v053-validation';await fs.mkdir(output,{recursive:true});
const base=process.env.INVENTORY_TEST_URL||'http://127.0.0.1:4193/endless-abyss/';
const server=process.env.INVENTORY_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4193','--strictPort'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const slots=['武器','頭盔','盔甲','手套','鞋子','戒指'];
const item=(id,q=0,slot='武器',extra={})=>({id,name:['旅人長劍','遺跡護甲','星輝秘裝','月詠魔裝','天穹聖裝'][q],slot,quality:q,level:30,cycle:13,affixes:[],locked:false,stats:{hp:20,atk:10,def:2,crit:0,critDmg:0},...extra});
const fixture={version:3,autoSell:0,mode:'farm',progress:{floor:30,battle:5},fallback:false,level:170,xp:12,gold:98765,floor:2,battle:1,clears:12,kills:1948,bag:[],gear:{},savedAt:0};
for(const slot of slots)fixture.gear[slot]=item('gear-'+slot,3,slot,{locked:true,stats:{hp:200,atk:55,def:55,crit:.025,critDmg:.08}});
fixture.bag=[...Array.from({length:24},(_,i)=>item('weak-'+i,i%3,slots[i%6])),...Array.from({length:4},(_,i)=>item('epic-'+i,3)),...Array.from({length:4},(_,i)=>item('legend-'+i,4)),...Array.from({length:4},(_,i)=>item('locked-'+i,0,'武器',{locked:true})),...Array.from({length:4},(_,i)=>item('potential-'+i,2,'武器',{stats:{hp:20,atk:5,def:0,crit:.04,critDmg:0}}))];
const report={date:new Date().toISOString(),productionWrites:0,sizes:[]};
async function create(viewport,seed,video=false){
 const c=await browser.newContext({viewport,...(video?{recordVideo:{dir:output+'/video',size:viewport}}:{})});await blockProduction(c);
 await c.addInitScript(s=>{if(sessionStorage.getItem('inventory-seeded'))return;sessionStorage.setItem('inventory-seeded','1');localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()}));localStorage.setItem('endless-abyss-v1-before-cloud','original-backup');},seed);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('#stage[data-ready=true]').waitFor();return {c,p,errors};
}
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready);
 for(const [name,viewport] of [['phone390',{width:390,height:844}],['phone360',{width:360,height:800}],['desktop',{width:1440,height:1000}]]){
  const {c,p,errors}=await create(viewport,fixture,name==='phone390');await openTab(p,'inventory');
  assert.equal(await p.locator('#auto-sell').inputValue(),'0');await p.locator('#batch-mode').click();
  await p.locator('#select-visible').click();assert.equal(await p.locator('#items .q3[aria-pressed=true],#items .q4[aria-pressed=true]').count(),0);
  assert.equal(await p.locator('#items [disabled][aria-pressed=true]').count(),0);await p.locator('#clear-selection').click();
  for(const quality of ['3','4']){await p.locator('#quality').selectOption(quality);await p.locator('#select-visible').click();assert.equal(await p.locator('#items [aria-pressed=true]').count(),0);}
  await p.locator('#quality').selectOption('-1');
  for(const id of ['epic-0','legend-0','weak-0'])await p.locator(`[data-item="${id}"]`).click();
  await p.locator('#sell-selected').click();assert.equal(await p.locator('.high-quality-warning[role=alert]').isVisible(),true);
  assert.ok((await p.locator('.high-quality-warning').textContent()).includes('史詩 1 件、傳說 1 件'));
  p.once('dialog',d=>{assert.ok(d.message().includes('再次確認'));return d.dismiss();});await p.locator('#confirm-sale').click();
  assert.equal(await p.locator('#modal').evaluate(d=>d.open),true);
  for(const id of ['epic-0','legend-0','weak-0'])assert.ok((await saved(p)).bag.some(i=>i.id===id),'rejecting extra confirmation preserves the complete list');
  await p.screenshot({path:`${output}/${name}-high-quality-warning.png`});
  p.once('dialog',d=>d.accept());await p.locator('#confirm-sale').click();
  for(const id of ['epic-0','legend-0','weak-0'])assert.ok(!(await saved(p)).bag.some(i=>i.id===id));
  await p.locator('#undo-sale').click();for(const id of ['epic-0','legend-0','weak-0'])assert.ok((await saved(p)).bag.some(i=>i.id===id));
  await p.locator('#quality').selectOption('0');await p.locator('#select-visible').click();
  const ids=await p.locator('#items [aria-pressed=true]').evaluateAll(els=>els.map(e=>e.dataset.item));assert.ok(ids.length>=8);assert.ok(ids.every(id=>!id.startsWith('locked-')));
  const before=await saved(p);await p.waitForFunction(k=>JSON.parse(localStorage.getItem('endless-abyss-v1')).kills>=k+2,before.kills,{timeout:15000});
  for(const id of ids)assert.equal(await p.locator(`[data-item="${id}"]`).getAttribute('aria-pressed'),'true');
  await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${output}/${name}-batch.png`});
  await p.locator('#sell-selected').click();assert.ok(await p.locator('#modal-body').textContent());
  const preview=await saved(p);assert.ok(ids.every(id=>preview.bag.some(i=>i.id===id)),'preview never removes selection');
  await p.locator('#confirm-sale').click();let sold=await saved(p);assert.ok(ids.every(id=>!sold.bag.some(i=>i.id===id)));
  const earnedIds=sold.bag.filter(i=>!fixture.bag.some(j=>j.id===i.id)).map(i=>i.id);const kills=sold.kills;
  await p.locator('#undo-sale').click();const restored=await saved(p);assert.ok(ids.every(id=>restored.bag.some(i=>i.id===id)));assert.ok(earnedIds.every(id=>restored.bag.some(i=>i.id===id)));assert.ok(restored.kills>=kills);
  await p.locator('#batch-mode').click();await p.locator('#quality').selectOption('-1');await p.locator('#smart-clean').click();
  assert.ok((await p.locator('#modal-body').textContent()).includes('史詩／傳說'));
  assert.equal(await p.locator('.sale-preview-list .q3,.sale-preview-list .q4').count(),0);
  await p.screenshot({path:`${output}/${name}-smart-preview.png`});await p.locator('#cancel-sale').click();
  for(const id of fixture.bag.filter(i=>i.locked||i.quality>=3||i.id.startsWith('potential-')).map(i=>i.id))assert.ok((await saved(p)).bag.some(i=>i.id===id));
  await p.locator('#smart-clean').click();await p.locator('#confirm-sale').click();
  const cleaned=await saved(p);assert.ok(fixture.bag.filter(i=>i.id.startsWith('weak-')).every(i=>!cleaned.bag.some(j=>i.id===j.id)));
  await p.locator('[data-item="potential-0"]').click();assert.equal(await p.locator('.comparison-row').count(),5);assert.ok(await p.locator('.comparison-row .positive').count()>0);assert.ok((await p.locator('.comparison').textContent()).includes('+1.5%'),'fractional percentage comparison is readable');await p.locator('#close-modal').click();
  await p.locator('#auto-sell').selectOption('smart');await p.reload();await p.locator('#stage[data-ready=true]').waitFor({state:'attached'});assert.equal(await p.locator('#auto-sell').inputValue(),'smart');
  const end=await saved(p);assert.equal(end.lootPolicy,'smart');assert.deepEqual(end.gear,fixture.gear);assert.equal(end.clears,12);assert.deepEqual(end.progress,fixture.progress);assert.equal(end.version,3);
  assert.equal(await p.evaluate(()=>localStorage.getItem('endless-abyss-v1-before-cloud')),'original-backup');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(viewport.width<760)assert.equal(await p.locator('#items').evaluate(el=>getComputedStyle(el).overflowY),'visible');
  await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${output}/${name}-inventory.png`});assert.deepEqual(errors,[]);
  report.sizes.push({name,viewport,selected:ids.length,killsDuringSelection:sold.kills-before.kills,bulkSkipsHighQuality:true,explicitHighQualityConfirmation:'reject retains whole list; accept sells manual selection; undo restores',previewReadOnly:true,undoKeptNewDrops:true,protectedKept:true,noOverflow:true});await c.close();
 }
 const full=structuredClone(fixture);full.bag=Array.from({length:120},(_,i)=>item('full-'+i,4,'武器',{locked:true}));full.stash=Array.from({length:40},(_,i)=>item('box-'+i,3,'武器',{locked:true}));full.pendingLoot=item('pending-id',4,'武器',{locked:true});
 const {c,p,errors}=await create({width:390,height:844},full);await p.waitForTimeout(1800);assert.equal((await saved(p)).kills,full.kills);assert.equal(await p.locator('#loot-alert').isVisible(),true);
 await openTab(p,'inventory');assert.ok((await p.locator('#storage-warning').textContent()).includes('安全待領'));await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${output}/phone-full.png`});
 await p.locator('#inspect-pending').click();assert.equal(await p.locator('#sell-item').isDisabled(),true);await p.locator('#equip').click();const equipped=await saved(p);assert.equal(equipped.gear.武器.id,'pending-id');assert.equal(equipped.pendingLoot.id,full.gear.武器.id);assert.equal(equipped.bag.length,120);assert.equal(equipped.stash.length,40);
 const ids=new Set([...equipped.bag,...equipped.stash,equipped.pendingLoot,...Object.values(equipped.gear)].map(i=>i.id));assert.ok([...full.bag,...full.stash,full.pendingLoot,...Object.values(full.gear)].every(i=>ids.has(i.id)));assert.deepEqual(errors,[]);await c.close();
 report.fullCapacity='120 bag + 40 stash + 1 pending retained, combat paused, locked pending cannot sell, equip swap retains prior';
 await fs.writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server?.kill();}
