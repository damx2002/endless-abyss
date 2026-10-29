import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {openTab,blockProduction,openInventorySettings,loadInventoryItem} from './navigation.mjs';
const output='.local/v051-validation';await fs.mkdir(output,{recursive:true});
const base=process.env.TABS_TEST_URL || 'http://127.0.0.1:4189/endless-abyss/';
const server=process.env.TABS_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4189','--strictPort'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const item=(id,quality=0)=>({id,name:['旅人長劍','星輝魔劍','精準符文劍','秘紋長劍','月光魔劍'][quality],slot:'武器',quality,level:15,locked:true,affixes:['猛攻'],stats:{hp:30,atk:25+quality*9,def:3,crit:.01,critDmg:.08}});
const fixture={version:3,autoSell:0,mode:'farm',progress:{floor:10,battle:5},fallback:true,level:50,xp:12,gold:78910,floor:2,battle:1,clears:2,kills:300,bag:[...Array.from({length:12},(_,i)=>item(`retained-bag-${i}`,i%5)),{...item('sell-confirm'),locked:false}],gear:{武器:item('retained-gear-id',4)},savedAt:0};
const report={date:new Date().toISOString(),version:JSON.parse(await fs.readFile('package.json','utf8')).version,sizes:[],productionWrites:0};
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base)).ok){ready=true;break}}catch{}await delay(100)}assert.ok(ready);
 for(const [name,viewport] of [['phone390',{width:390,height:844}],['phone360',{width:360,height:800}],['desktop',{width:1440,height:1000}]]){
  const mobile=viewport.width<=760;
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});await blockProduction(context);
  await context.addInitScript(s=>{
   // Seeded QA entropy remains unique for Phaser text texture UUIDs.
   let seed=123456789;
   Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
   if(!sessionStorage.getItem('tabs-fixture')){
    localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()}));
    localStorage.setItem('endless-abyss-v1-before-cloud','do-not-change-backup');
    sessionStorage.setItem('tabs-fixture','1');
   }
  },fixture);
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.locator('#stage[data-ready=true]').waitFor();
  await page.evaluate(()=>{window.__retainedNodes={canvas:document.querySelector('canvas'),cloud:document.querySelector('#cloud-account'),panels:[...document.querySelectorAll('[data-mobile-tab]')]}});
  const start=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
  const stageTop=await page.locator('#stage').evaluate(el=>el.getBoundingClientRect().top);
  if(mobile){assert.ok(stageTop<210,'combat occupies first screen');assert.equal(await page.locator('#character').isVisible(),false);}
  const pages=[];
  for(const tab of ['adventure','character','inventory','forge','settings']){
   await openTab(page,tab);
   await page.waitForFunction(tab=>document.body.dataset.activeTab===tab,tab);
   assert.equal(await page.locator('.rpg-nav [aria-current]').count(),1);
   const layout=await page.evaluate(()=>[...document.querySelectorAll('[data-mobile-tab]')].map(el=>({id:el.id,tab:el.dataset.mobileTab,inactive:el.dataset.inactive,hidden:el.hidden,inert:el.inert,rect:el.getBoundingClientRect().toJSON(),aria:el.getAttribute('aria-hidden')})));
   if(mobile){
    assert.ok(await page.evaluate(()=>scrollY===0),'new tab starts at top');
    for(const panel of layout){
     if(panel.tab===tab){assert.equal(panel.inert,false);assert.equal(panel.hidden,false);assert.ok(panel.rect.width>0);}
     else {assert.equal(panel.inert,true);assert.equal(panel.aria,'true');assert.ok(panel.hidden || panel.rect.right<0,'inactive content occupies no flow');}
    }
   }else assert.ok(layout.every(p=>!p.hidden&&!p.inert),'desktop keeps all sections');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${output}/${name}-${tab}.png`});
   const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')).kills);
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem('endless-abyss-v1')).kills>=k+2,before,{timeout:15000});
   assert.equal(await page.evaluate(()=>window.__retainedNodes.canvas===document.querySelector('canvas')&&window.__retainedNodes.cloud===document.querySelector('#cloud-account')&&window.__retainedNodes.panels.every(el=>el.isConnected)),true,'all mounted nodes retained');
   pages.push({tab,combatContinued:true});
  }
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')).bag.some(i=>!i.id.startsWith('retained-')&&i.id!=='sell-confirm'),null,{timeout:20_000});
  const earned=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
  assert.ok(earned.bag.length>start.bag.length,'loot earned while navigating before intentional sale');
  // Hidden settings are mounted/initialized; no duplicate canvas after repeated navigation.
  assert.equal(await page.locator('#email-register').count(),1);assert.equal(await page.locator('canvas').count(),1);
  await openTab(page,'inventory');
  const scrolling=await page.locator('#items').evaluate(el=>({overflow:getComputedStyle(el).overflowY,maxHeight:getComputedStyle(el).maxHeight}));
  if(mobile){assert.equal(scrolling.overflow,'visible');assert.equal(scrolling.maxHeight,'none');}
  await loadInventoryItem(page,'retained-bag-0');await page.locator('[data-item="retained-bag-0"]').click();
  assert.equal(await page.locator('#sell-item').isDisabled(),true);
  assert.equal(await page.locator('.comparison-row').count(),5);
  assert.ok(await page.locator('.comparison-power').textContent());
  const modalBox=await page.locator('#modal').boundingBox();assert.ok(modalBox.y>=0&&modalBox.y+modalBox.height<=viewport.height+1);
  await page.screenshot({path:`${output}/${name}-comparison.png`});
  await page.locator('#close-modal').click();
  await openInventorySettings(page);await page.locator('#sell').click();
  assert.equal(await page.locator('[data-item="sell-confirm"]').count(),0,'quick common sale has no confirmation');
  await page.locator('#undo-sale').click();
  assert.equal(await page.locator('[data-item="sell-confirm"]').count(),1,'undo restores this sale');
  await page.locator('#sell').click();
  assert.equal(await page.locator('[data-item="sell-confirm"]').count(),0);
  assert.equal(await page.locator('[data-item="retained-bag-0"]').count(),1,'locked common survives bulk sale');
  if(mobile){
   await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
   const bottom=await page.locator('#items').evaluate(el=>el.lastElementChild.getBoundingClientRect().bottom);
   const navTop=await page.locator('.inventory-dock').evaluate(el=>el.getBoundingClientRect().top);
   assert.ok(bottom<=navTop-4,'last item clears bottom navigation');
  }
  await openTab(page,'character');
  await page.evaluate(()=>history.back());
  await page.waitForFunction(()=>document.body.dataset.activeTab==='inventory');
  await page.reload();await page.waitForSelector('#stage[data-ready=true]',{state:"attached"});
  assert.equal(await page.locator('body').getAttribute('data-active-tab'),'inventory');
  await page.locator('.rpg-nav a[href="#character"]').focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('body').getAttribute('data-active-tab'),'character');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'character');
  await page.locator('#cloud-summary').click();assert.equal(await page.locator('#cloud-account').isVisible(),true);
  assert.equal(await page.locator('body').getAttribute('data-active-tab'),'settings');
  await page.goto(base+'#save-backup');assert.equal(await page.locator('#export').isVisible(),true);
  assert.equal(await page.locator('body').getAttribute('data-active-tab'),'settings');
  await openTab(page,'adventure');await page.locator('#stage[data-ready=true]').waitFor();
  const rendered=await page.locator('canvas').screenshot();assert.ok(rendered.length>30_000,'restored stage is not black');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
  assert.ok(saved.gold>start.gold);assert.ok(saved.kills>start.kills);assert.ok(saved.bag.filter(i=>i.id.startsWith('retained-bag-')).length===12);
  assert.equal(saved.version,4);assert.equal(saved.gear.武器.id,'retained-gear-id');assert.equal(saved.clears,2);assert.equal(saved.floor,2);
  assert.deepEqual(saved.progress,{floor:10,battle:5});assert.ok(saved.bag.some(i=>i.id==='retained-bag-0'&&i.locked));
  assert.equal(await page.evaluate(()=>localStorage.getItem('endless-abyss-v1-before-cloud')),'do-not-change-backup');
  assert.ok(await page.locator('#cloud-summary').textContent());
  // Cross the responsive boundary repeatedly; desktop must clear mobile hidden/inert.
  for(let i=0;i<3;i++){
   await page.setViewportSize({width:1440,height:1000});
   await page.waitForFunction(()=>!document.body.classList.contains('mobile-pages'));
   assert.equal(await page.locator('[data-mobile-tab][hidden]').count(),0);
   await page.setViewportSize(viewport);
  }
  await openTab(page,'adventure');
  assert.equal(await page.locator('.rpg-nav a[href="#forge"]').count(),1);
  assert.deepEqual(errors,[]);
  report.sizes.push({name,viewport,stageTop,pages,killsGained:saved.kills-start.kills,itemsGainedBeforeSale:earned.bag.length-start.bag.length,noOverflow:true,noPageErrors:true});
  await context.close();
 }
 // Exercise recoverable codec/network failures and an explicit terminal-load warning.
 for (const terminal of [false,true]) {
  const c=await browser.newContext({viewport:{width:390,height:844}});await blockProduction(c);
  await c.route(terminal?'**/art/v05/*':'**/art/v05/*.webp',route=>route.abort());
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);await p.locator('#stage[data-ready=true]').waitFor();
  assert.equal(await p.locator('#stage').getAttribute('data-asset-fallback'),'true');
  assert.equal(await p.locator('#stage-loading').isVisible(),terminal);
  assert.equal(await p.locator('#stage').getAttribute('data-asset-error'),terminal?'true':null);
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-abyss-v1'))?.kills>0,null,{timeout:20_000});
  assert.deepEqual(errors,[]);
  if(terminal)await p.screenshot({path:`${output}/asset-error.png`});
  await c.close();
 }
 report.assetFallback='WebP failure recovers PNG; terminal failure warns and preserves combat/save';
 await fs.writeFile(`${output}/results.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server?.kill();}
