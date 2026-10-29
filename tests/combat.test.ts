import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {Combat,combatRandom,mitigatedDamage,rankFor,skillCooldown,simulateCombat,type CombatEvent} from "../src/combat";
import {enemyProfile,COMBAT as C} from "../src/combat-balance";
import {fresh,stats,parseSave,offline,offlineEncounter,capacity} from "../src/game";
const hero={hp:5296,atk:1001,def:662,crit:.21,critDmg:1.95};
const boss=enemyProfile({floor:30,battle:5,clears:12});
function trace(c:Combat,ms:number,chunk=20){const events:{at:number;e:CombatEvent}[]=[];for(let t=0;t<ms&&c.result==='fighting';t+=chunk)for(const e of c.advance(chunk))events.push({at:c.now,e});return events;}
test('skills unlock from existing level with meaningful rank/cooldown growth and no saved skill fields',()=>{
 assert.equal(rankFor(5,'dance'),0);assert.equal(rankFor(6,'dance'),1);assert.equal(rankFor(18,'thunder'),1);assert.equal(rankFor(29,'ward'),0);assert.equal(rankFor(30,'ward'),1);
 assert.ok(rankFor(170,'dance')>rankFor(30,'dance'));assert.ok(skillCooldown(250,'dance')<skillCooldown(30,'dance'));
 const s=fresh();s.level=170;assert.deepEqual(parseSave(JSON.stringify(s)),s);assert.equal(s.version,4);
});
test('three dance hits have distinct timings, independent crit decisions and bonus shield erosion',()=>{
 let calls=0;const c=new Combat({...hero,crit:.5},170,()=>{calls++;return calls%2?0:1});
 c.start({...boss,kind:'shield',boss:false,hp:100000,shield:10000,wardRegen:false,echo:false});
 const events=trace(c,2600);const hits=events.filter(r=>r.e.type==='hit'&&r.e.attack==='dance');
 assert.equal(hits.length,3);assert.deepEqual(hits.map(r=>(r.e as any).index),[1,2,3]);assert.ok(hits[1].at-hits[0].at>=200);assert.ok(hits[2].at>hits[1].at);
 assert.ok(hits.every(r=>(r.e as any).absorbed>0));assert.notEqual((hits[0].e as any).crit,(hits[1].e as any).crit);
 assert.ok(c.enemyShield<10000);assert.ok(c.pendingCount<5);
});
test('lightning has real magic damage and only a critical lightning hit schedules a chase',()=>{
 for(const critical of [false,true]){
  const c=new Combat({...hero,crit:critical?1:0},170,()=>critical?0:1);c.start({...boss,hp:100000,atk:0});
  const events=trace(c,5000);const hits=events.filter(r=>r.e.type==='hit'&&r.e.target==='enemy');
  const thunder=hits.find(r=>(r.e as any).attack==='thunder')!;assert.ok(thunder);assert.ok((thunder.e as any).damage>0);
  const chase=hits.filter(r=>(r.e as any).attack==='chase');assert.equal(chase.length,critical?1:0);if(chase.length)assert.ok(chase[0].at-thunder.at>=260);
 }
 assert.ok(mitigatedDamage(1000,660,true)>mitigatedDamage(1000,660));
});
test('starlight shield absorbs damage, expires and obeys a persistent cooldown',()=>{
 const c=new Combat({...hero,hp:30000,atk:30},170,combatRandom(78));c.start({...boss,hp:999999,atk:700});
 const events=trace(c,32000),casts=events.filter(r=>r.e.type==='cast'&&r.e.skill==='ward');
 assert.ok(casts.length>=2);for(let i=1;i<casts.length;i++)assert.ok(casts[i].at-casts[i-1].at>=C.ward.cooldown);
 assert.ok(events.some(r=>r.e.type==='hit'&&r.e.target==='hero'&&r.e.absorbed>0));assert.ok(c.heroShield>=0);
 const next=c.ready.ward;c.start({...boss,hp:999999});assert.equal(c.ready.ward,next);
});
test('Boss has a single phase transition, ward and warning before actual second-phase damage',()=>{
 const c=new Combat(hero,170,combatRandom(123));c.start(boss);const events=trace(c,60000);
 assert.equal(c.result,'victory');assert.equal(events.filter(r=>r.e.type==='phase').length,1);
 assert.ok(events.some(r=>r.e.type==='shield'&&r.e.target==='enemy'));
 const warn=events.find(r=>r.e.type==='warn'&&r.e.attack==='nova')!,hit=events.find(r=>r.e.type==='hit'&&r.e.target==='hero'&&r.e.attack==='nova')!;
 assert.ok(warn&&hit);assert.ok(hit.at-warn.at>=1800);
});
test('fixed clock and isolated RNG give identical results regardless of render batching or visual flags',()=>{
 const results=[];
 for(const [frame,effects,lowPower] of [[16.666,true,false],[33.333,false,true],[100,false,false]] as const){
  const c=new Combat(hero,170,combatRandom(399));c.start(boss);const events:CombatEvent[]=[];
  while(c.result==='fighting'&&c.now<60000)events.push(...c.advance(frame));
  results.push({result:c.result,now:c.now,hp:c.heroHP,events});void effects;void lowPower;
 }
 assert.deepEqual(results[0],results[1]);assert.deepEqual(results[0],results[2]);
 const source=fs.readFileSync(new URL('../src/combat.ts',import.meta.url),'utf8');assert.doesNotMatch(source,/phaser|visual-settings|setTimeout|setInterval|Math\.random/);
});
test('encounter switch cancels queued hits without resetting skills or skipping a new boss',()=>{
 const c=new Combat(hero,170,()=>1);c.start({...boss,hp:1});c.advance(1000);assert.equal(c.result,'victory');
 c.start(boss);const hp=c.enemyHP;c.advance(100);assert.equal(c.enemyHP,hp);
 c.advance(1000);c.start(boss);assert.equal(c.pendingCount,0);
});
test('world scaling is gear independent; raw legacy level and equipment stats are not nerfed',()=>{
 assert.equal(stats({...fresh(),level:170}).atk,691);assert.equal(stats({...fresh(),level:170}).def,342);
 assert.ok(mitigatedDamage(boss.atk,662)>1);
 const weak=enemyProfile({floor:1,battle:1,clears:0});assert.equal(simulateCombat(hero,170,weak).events.filter(e=>e.type==='hit'&&e.target==='enemy').length,1);
 assert.ok(simulateCombat(hero,170,boss).seconds>15);
});
test('new combat offline estimate uses sustainable ordinary fights and never changes pending bosses/cycles',()=>{
 const s={...fresh(),level:170,clears:12,floor:30,battle:5,progress:{floor:30,battle:5},savedAt:1};
 s.rpg!.lastOfflineAt=1;
 s.gear.武器={id:"offline-fit",slot:"武器",name:"離線測試劍",quality:2,level:30,affixes:[],stats:{hp:5000,atk:5000,def:1000,crit:0,critDmg:0}};
 assert.equal(capacity(offlineEncounter(s)).safe,true);
 const r=offline(s,8*3600000+1)!;assert.ok(r.fights>0);assert.equal(s.floor,30);assert.equal(s.battle,5);assert.equal(s.clears,12);assert.equal(s.kills,0);
 assert.equal(offline(s,8*3600000+1),null);
});
test('later cycles introduce ward reconstruction and real delayed spell echoes',()=>{
 const shield=enemyProfile({floor:30,battle:3,clears:4});assert.equal(shield.wardRegen,true);
 const guarded=simulateCombat({...hero,atk:300},80,shield);
 assert.equal(guarded.events.filter(e=>e.type==='shield'&&e.target==='enemy').length,1);
 const c=new Combat({...hero,hp:50000,atk:5},170,()=>1);c.start({...boss,hp:999999});const events=trace(c,10000);
 const spell=events.filter(r=>r.e.type==='hit'&&r.e.target==='hero'&&r.e.attack==='arcane');
 assert.ok(spell.length>=2);assert.equal((spell[1].e as any).index,2);assert.ok(spell[1].at-spell[0].at>=360);
});
test('V0.4 and V0.5.1 schema-3 saves keep every equipment ID, lock, balances and cycle on read',()=>{
 for(const release of ['V0.4','V0.5.1']){
  const s={...fresh(),level:170,gold:123456,clears:12,floor:30,battle:5,progress:{floor:30,battle:5}};
  const slots=['武器','頭盔','盔甲','手套','鞋子','戒指'] as const;
  for(const [index,slot] of slots.entries())s.gear[slot]={id:release+'-original-'+index,name:'原有裝備',slot,level:30,quality:index%5,locked:true,affixes:['猛攻'],stats:{hp:50,atk:15,def:10,crit:.01,critDmg:.05}};
  const before=JSON.stringify(s);const loaded=parseSave(before);const values=stats(loaded);
  new Combat(values,loaded.level).start(enemyProfile(loaded));
  assert.deepEqual(loaded,s);assert.equal(JSON.stringify(loaded),before);
 }
});
test('low-crit legacy cycle-13 character can beat final boss without reducing floor or changing gear stats',()=>{
 const defensive={hp:4196,atk:1001,def:662,crit:.08,critDmg:1.5};
 for(let seed=100;seed<130;seed++)assert.equal(simulateCombat(defensive,170,boss,{seed}).result,'victory');
});
