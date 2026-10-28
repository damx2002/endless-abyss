import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {blockProduction} from './navigation.mjs';
const output='.local/v052-validation';await fs.mkdir(output,{recursive:true});
const base=process.env.COMBAT_TEST_URL||'http://127.0.0.1:4192/endless-abyss/';
const server=process.env.COMBAT_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4192','--strictPort'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox'],headless:true});
const report={date:new Date().toISOString(),productionWrites:0,checks:[]};
const fixture={version:3,autoSell:0,mode:'advance',progress:{floor:30,battle:5},fallback:false,level:170,xp:12,gold:98765,floor:30,battle:5,clears:12,kills:1948,bag:[],gear:{武器:{id:'v04-preserved-id',name:'星輝魔法劍',slot:'武器',level:30,quality:4,locked:true,affixes:['猛攻','堅韌'],stats:{hp:1100,atk:310,def:320,crit:.13,critDmg:.45}}},savedAt:0};
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base)).ok){ready=true;break}}catch{}await delay(100)}assert.ok(ready);
 for(const [name,viewport] of [['mobile',{width:390,height:844}],['desktop',{width:1440,height:1000}]]){
  const c=await browser.newContext({viewport});await blockProduction(c);
  await c.addInitScript(s=>{localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()}));localStorage.setItem('endless-abyss-v1-before-cloud','preserve-me');},fixture);
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('#stage[data-ready=true]').waitFor();
  await p.locator('#pause').click();await p.evaluate(()=>scrollTo(0,0));
  assert.equal(await p.locator('#rank-dance').textContent(),' Lv.5');assert.equal(await p.locator('#rank-thunder').textContent(),' Lv.4');assert.equal(await p.locator('#rank-ward').textContent(),' Lv.4');
  const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
  assert.deepEqual(s.gear,fixture.gear);assert.equal(s.version,3);assert.equal(s.gold,fixture.gold);assert.equal(s.clears,12);
  assert.equal(await p.evaluate(()=>localStorage.getItem('endless-abyss-v1-before-cloud')),'preserve-me');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:`${output}/${name}-battle.png`});
  assert.deepEqual(errors,[]);await c.close();
 }
 const c=await browser.newContext({viewport:{width:1100,height:1000},recordVideo:{dir:`${output}/video`,size:{width:1100,height:1000}}});await blockProduction(c);
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'combat-lab.html');await p.locator('#stage[data-ready=true]').waitFor();
 const evalLab=expression=>p.evaluate(async expression=>{const {lab}=await import('/endless-abyss/src/combat-lab.ts');return Function('lab',expression)(lab)},expression);
 const waitLab=async(expression,timeout=30000)=>{const end=Date.now()+timeout;while(Date.now()<end){if(await evalLab(expression))return;await p.waitForTimeout(100);}throw Error('Timed out: '+expression);};
 const baseline=await evalLab('return lab.children.length');
 await p.locator('#lab-tour').click();
 await waitLab("return lab.trace.some(r=>r.event.type==='cast'&&r.event.skill==='dance')");
 await p.screenshot({path:`${output}/triple-dance.png`});
 await waitLab("return lab.trace.some(r=>r.event.type==='cast'&&r.event.skill==='thunder')");
 await p.screenshot({path:`${output}/thunder.png`});
 await waitLab("return lab.trace.some(r=>r.event.type==='cast'&&r.event.skill==='ward')");
 await p.screenshot({path:`${output}/starlight-ward.png`});
 await waitLab("return lab.trace.some(r=>r.wave==='boss'&&r.event.type==='phase')",60000);
 await p.screenshot({path:`${output}/boss-phase2.png`});
 await waitLab("return lab.completed.includes('boss')",45000);
 const tour=await evalLab('return {completed:lab.completed,trace:lab.trace,now:lab.combat.now}');
 assert.deepEqual(tour.completed,['shield','mage','boss']);
 for(const skill of ['dance','thunder','ward'])assert.ok(tour.trace.some(r=>r.event.type==='cast'&&r.event.skill===skill));
 assert.ok(tour.trace.some(r=>r.event.type==='hit'&&r.event.attack==='dance'&&r.event.index===3));
 assert.ok(tour.trace.some(r=>r.event.type==='hit'&&r.event.absorbed>0));
 assert.ok(tour.trace.some(r=>r.event.type==='hit'&&r.event.attack==='nova'));
 await p.waitForTimeout(2000);assert.equal(await evalLab('return lab.children.length'),baseline);
 report.checks.push('actual engine tour: shield elite, mage, two-phase boss; three skills, real hits and absorption; retained objects return to baseline');
 // Re-run the same real-renderer boss with opposite presentation settings.
 const outcomes=[];
 for(const low of [false,true]){
  await p.locator('#lab-effects').setChecked(!low);await p.locator('#lab-low').setChecked(low);
  await p.locator('#lab-boss').click();
  await waitLab("return lab.combat.result!=='fighting'",45000);
  outcomes.push(await evalLab('return {result:lab.combat.result,hp:lab.combat.heroHP,now:lab.combat.now,events:lab.trace.map(r=>r.event)}'));
  await p.waitForTimeout(1500);
 }
 assert.deepEqual(outcomes[0],outcomes[1]);
 const resources=await evalLab('return {objects:lab.children.length,pending:lab.combat.pendingCount,timers:lab.time._active.length+lab.time._pendingInsertion.length}');
 assert.equal(resources.objects,baseline);assert.equal(resources.pending,0);assert.ok(resources.timers<=1);
 assert.equal(await p.evaluate(()=>localStorage.getItem('endless-abyss-v1')),null);
 assert.deepEqual(errors,[]);report.checks.push('effects on vs effects off + low power: identical actual engine events, damage, casts, outcome and elapsed combat time');report.resources=resources;report.tour=tour;report.boss=outcomes[0];
 await c.close();await fs.writeFile(`${output}/results.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:report.checks,resources,boss:{seconds:outcomes[0].now/1000,result:outcomes[0].result,hp:outcomes[0].hp}},null,2));
}finally{await browser.close();server?.kill();}
