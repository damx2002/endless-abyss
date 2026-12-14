import {openTab,loadInventoryItem} from "./navigation.mjs";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const directory=".local/v05-validation";
await fs.mkdir(directory,{recursive:true});
const external=process.env.VISUAL_TEST_URL;
const base=external || "http://127.0.0.1:4188/endless-abyss/";
const server=external ? null : spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4188","--strictPort"],{stdio:"ignore"});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
const report={date:new Date().toISOString(),environment:"headless Chromium on cloud host; viewport emulation, not physical Android",productionWrites:0,checks:[],performance:[]};
const equipment={id:"v04-legacy-sword-id",name:"舊版鎖定長劍",slot:"武器",quality:4,level:20,locked:true,affixes:["猛攻"],stats:{hp:10,atk:50,def:2,crit:.02,critDmg:.2}};
const fixture={version:3,autoSell:2,mode:"advance",progress:{floor:10,battle:5},fallback:true,level:30,xp:12,gold:123456,floor:10,battle:5,clears:3,kills:300,bag:[{...equipment,id:"legacy-bag-id"}],gear:{武器:equipment},savedAt:0};
try {
 let ready=false;
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok){ready=true;break;}}catch{}await delay(100);}
 assert.ok(ready,"local Vite server available");
 for(const [name,viewport] of [["mobile",{width:390,height:844}],["desktop",{width:1440,height:1000}]]){
  const context=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  // Deny all external networking. No test may reach production Firebase or real players.
  await context.addInitScript(()=>sessionStorage.setItem("abyss-mode","classic"));
  await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1" ? route.continue() : route.abort());
  await context.addInitScript(s=>{
    if(sessionStorage.getItem("v05-seeded"))return;
    localStorage.setItem("endless-abyss-v1",JSON.stringify({...s,savedAt:Date.now()}));
    localStorage.setItem("endless-abyss-v1-before-cloud","protected-backup-sentinel");
    sessionStorage.setItem("v05-seeded","1");
  },fixture);
  const page=await context.newPage(); const errors=[], failedAssets=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)failedAssets.push(r.url());});
  await page.goto(base);
  await page.locator('#stage[data-ready="true"]').waitFor();
  await page.locator("#pause").click();
  await page.waitForTimeout(650);
  assert.equal(await page.locator('#stage').getAttribute('data-boss'),"true");
  assert.equal(await page.locator('#stage').getAttribute('data-asset-error'),null);
  assert.equal(await page.locator('.boss-fight').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem("endless-abyss-v1")));
  assert.equal(before.version,4); // Explicit schema migration, every pre-existing character field remains equal.
  for(const field of ['gold','floor','battle','clears','kills','bag','gear','progress']) assert.deepEqual(before[field],fixture[field],field);
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:`${directory}/${name}-battle.png`});
  await page.screenshot({path:`${directory}/${name}-full.png`,fullPage:true});
  await openTab(page,"inventory");
  await loadInventoryItem(page,'legacy-bag-id');await page.locator('[data-item="legacy-bag-id"]').click();
  assert.equal(await page.locator('#sell-item').isDisabled(),true);
  await page.getByRole('button',{name:'關閉',exact:true}).click();
  await openTab(page,"settings");
  await page.locator('#visual-effects').uncheck();
  await page.locator('#visual-reducedMotion').check();
  await page.locator('#visual-lowPower').check();
  const after=await page.evaluate(()=>({save:JSON.parse(localStorage.getItem("endless-abyss-v1")),backup:localStorage.getItem("endless-abyss-v1-before-cloud"),prefs:JSON.parse(localStorage.getItem("endless-abyss-visual-v05"))}));
  for(const field of Object.keys(before).filter(k=>k!=="savedAt")) assert.deepEqual(after.save[field],before[field]);
  assert.equal(after.backup,"protected-backup-sentinel");assert.equal(after.prefs.effects,false);assert.equal(after.prefs.lowPower,true);
  await openTab(page,"adventure");
  await page.locator('#mode').selectOption('farm');await page.locator('#farm-floor').selectOption('2');await page.locator('#mode').selectOption('advance');
  assert.ok((await page.locator('#progress').textContent()).includes('5 / 5'));
  assert.ok((await page.locator('#floor').textContent()).includes('10'));
  for(const [tab,selector] of [['adventure','#pause'],['settings','#cloud-login'],['settings','#export'],['settings','#import'],['settings','.rpg-nav a'],['settings','.visual-options label']]){
    await openTab(page,tab);
    const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert.ok(boxes.every(b=>b.height>=44),`44px targets: ${selector}`);
  }
  assert.equal(await page.locator('#cloud-account').count(),1);assert.equal(await page.locator('#save-backup').count(),1);
  assert.deepEqual(failedAssets,[]);assert.deepEqual(errors,[]);
  report.checks.push(`${name}: no overflow/assets/errors; old v04 equipment, locks/cycle/Boss retained; preferences isolated; floor switches; 44px controls; account/backup entries`);
  await context.close();
 }
 // Isolated animation exhibit imports no save, game or Firebase modules.
 const context=await browser.newContext({viewport:{width:1100,height:850},recordVideo:{dir:`${directory}/video`,size:{width:1100,height:850}}});
 await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'visual-demo.html');await page.locator('#stage[data-ready="true"]').waitFor();
 const scene=async expression=>page.evaluate(async expression=>{const {exhibit}=await import('/endless-abyss/src/visual-demo.ts');return Function('scene',expression)(exhibit);},expression);
 const initial=await scene('return scene.children.length');
 const performance=await page.evaluate(()=>new Promise(resolve=>{
  const start=performance.now(),samples=[];let last=start;
  const tick=t=>{samples.push(t-last);last=t;if(t-start<3000)requestAnimationFrame(tick);else{samples.sort((a,b)=>a-b);resolve({frames:samples.length,elapsedMs:Math.round(t-start),medianMs:samples[Math.floor(samples.length*.5)],p95Ms:samples[Math.floor(samples.length*.95)]});}};
  requestAnimationFrame(tick);
 }));
 await page.clock.install();
 async function poseShot(button, texture, file) {
  // Keep the target ahead of the cross-process RPC on slower CI runners.
  // The attack itself is still checked after exactly runFor(140).
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+2000));
  await page.locator(button).click();
  await page.clock.runFor(140);
  assert.equal(await scene('return scene.hero.list[0].texture.key'),texture);
  await page.screenshot({path:`${directory}/${file}`,clip:await page.locator('#stage').boundingBox()});
  await page.clock.resume();
 }
 await page.waitForTimeout(500);await poseShot('#demo-attack','hero-attack','normal-attack.png');
 await page.waitForTimeout(1000);await poseShot('#demo-magic','hero-magic','magic-slash.png');
 await page.waitForTimeout(1000);await page.locator('#demo-enemy').click();await page.waitForTimeout(600);
 await page.locator('#demo-boss').click();await page.waitForTimeout(700);await page.locator('#stage').screenshot({path:`${directory}/boss-entry.png`});
 await page.locator('#demo-death').click();await page.waitForTimeout(900);await page.locator('#demo-drop').click();await page.waitForTimeout(1100);
 const animation=await scene(`return {textures:scene.textures.getTextureKeys(),canvas:document.querySelectorAll('canvas').length}`);
 assert.equal(animation.canvas,1);assert.ok(animation.textures.includes('hero-magic'));
 for(let i=0;i<8;i++){
  await scene('scene.scene.restart(); return true');await page.waitForTimeout(100);
 }
 await page.waitForTimeout(500);
 assert.equal(await scene('return scene.children.length'),initial,'restart cleans up old scene objects');
 await scene('for(let i=0;i<30;i++){scene.heroAttack(i%2===0);scene.hit(scene.foe,128,true);scene.rareDrop(4);}return true');
 await page.waitForTimeout(1600);
 assert.equal(await scene('return scene.children.length'),initial,'FX lifetimes return to baseline');
 report.performance.push({name:'animation exhibit rAF sampling; software-host smoke only',...performance,sceneObjects:initial,restarts:8,burstAttacks:30});
 assert.ok(performance.frames>20,'renderer does not stall');assert.deepEqual(errors,[]);
 report.checks.push('normal/magic/hurt/death/victory/Boss/rare exhibit; 8 restarts and 30 FX bursts without retained objects or errors');
 assert.equal(await page.evaluate(()=>localStorage.getItem('endless-abyss-v1')),null,'exhibit never creates a save');
 await context.close();
 await fs.writeFile(`${directory}/results.json`,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
} catch(error) {
 const detail=String(error?.stack||error);
 await fs.writeFile(`${directory}/failure.txt`,detail+'\n');
 console.error('::error title=Visual regression::'+detail.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A'));
 throw error;
} finally {await browser.close();server?.kill();}
