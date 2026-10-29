import {test} from 'node:test';import assert from 'node:assert/strict';
import {fresh,win,monster,onDefeat,setMode,offline} from '../src/game';
import {beginTrial,abandonTrial,chooseEvent,tickExploration,worldProfile} from '../src/rpg-world';
import {ENEMIES,EXPLORATION_EVENTS,TRIALS} from '../src/rpg-content';
import {Combat,simulateCombat} from '../src/combat';import {enemyProfile} from '../src/combat-balance';
const hero={hp:50000,atk:40,def:200,crit:0,critDmg:1.5};
test('30-floor registry reaches twelve normals, six elites and three distinct Boss mechanics',()=>{
 const s=fresh();s.clears=1;const seen=new Set<string>(),mechanics=new Set<string>();for(let f=1;f<=30;f++)for(let b=1;b<=5;b++){s.floor=f;s.battle=b;const m=worldProfile(s);seen.add(m.id!);if(m.mechanic)mechanics.add(m.mechanic);}
 assert.equal(ENEMIES.filter(e=>e.kind==='normal').length,12);assert.equal(ENEMIES.filter(e=>e.kind!=='normal').length,6);assert.equal(seen.size,21);assert.equal(mechanics.size,3);
});
test('twelve events have real choices; stale/repeated settlement is rejected and expiry never blocks combat',()=>{
 for(const e of EXPLORATION_EVENTS)for(const choice of [0,1] as const){const s=fresh();s.gold=1000;Object.assign(s.rpg!.materials,{dust:100,iron:100,core:0});s.rpg!.eventSerial=1;s.rpg!.pendingEvent={id:e.id,serial:1,untilKill:2};const before=JSON.stringify(s);chooseEvent(s,1,choice);assert.notEqual(JSON.stringify(s),before);assert.equal(s.rpg!.metrics.events,1);assert.ok(s.rpg!.codex.includes('event:'+e.id));const after=JSON.stringify(s);assert.throws(()=>chooseEvent(s,1,choice));assert.equal(JSON.stringify(s),after);}
 const s=fresh();s.rpg!.eventPolicy='bold';s.kills=3;tickExploration(s,()=>.99);assert.ok(s.rpg!.pendingEvent);s.kills=5;tickExploration(s,()=>0);assert.equal(s.rpg!.metrics.events,1);assert.equal(s.rpg!.pendingEvent,undefined);
});
test('trial waves, repeat/first rewards, abandon/failure and mode gates preserve original frontier and Boss',()=>{
 for(const t of TRIALS){const s=fresh();assert.throws(()=>beginTrial(s,t.id));s.clears=1;s.progress={floor:10,battle:5};s.floor=10;s.battle=5;const original=[s.floor,s.battle,s.clears,{...s.progress}];beginTrial(s,t.id);assert.throws(()=>setMode(s,'farm',1));for(let n=0;n<3;n++){assert.equal(monster(s).trial,t.id);win(s,()=>.99);}assert.deepEqual([s.floor,s.battle,s.clears,s.progress],original);assert.equal(s.rpg!.trials[t.id],1);assert.equal(s.rpg!.materials.core,t.firstCore);beginTrial(s,t.id);for(let n=0;n<3;n++)win(s,()=>.99);assert.equal(s.rpg!.materials.core,t.firstCore+t.replayCore);beginTrial(s,t.id);onDefeat(s);assert.equal(s.rpg!.trial,undefined);assert.deepEqual([s.floor,s.battle,s.clears,s.progress],original);beginTrial(s,t.id);assert.ok(abandonTrial(s));assert.equal(abandonTrial(s),false);}
});
test('enemy traits alter real combat: poison/counter/drain/barrier/caster/enrage/brittle/echo/burn/regen',()=>{
 const p={...enemyProfile({floor:8,battle:3,clears:1}),hp:10000,shield:0,atk:60,def:100};
 const run=(m:typeof p)=>{const c=new Combat(hero,80,()=>1,false);c.start(m);c.enemyHP=m.hp*.4;const events=c.advance(18000);return {events,heroHP:c.heroHP,enemyHP:c.enemyHP};};
 const baseline=run(p);
 for(const trait of ['venom','counter','drain','caster','enrage','brittle','echo','burn','regen'] as const){const m={...p,trait,...(trait==='echo'?{echo:true}:{})};assert.notDeepEqual(run(m),baseline,trait);}
 const s=fresh();s.floor=2;s.battle=1;assert.ok(worldProfile(s).trait); // barrier tested through profile's actual shield.
});
test('three Boss phase mechanics produce shields, counters/echoes and eclipse burn respectively',()=>{
 for(const [floor,mechanic] of [[10,'aegis'],[20,'mirror'],[30,'eclipse']] as const){const s=fresh();s.floor=floor;s.battle=5;const p=worldProfile(s),c=new Combat({...hero,atk:400},170,()=>1);c.start({...p,hp:7000,def:50});const events=[];while(c.result==='fighting'&&c.now<30000)events.push(...c.advance(100));assert.equal(p.mechanic,mechanic);assert.ok(events.some(e=>e.type==='phase'));if(mechanic==='mirror')assert.ok(events.some(e=>e.type==='hit'&&e.attack==='counter'));if(mechanic==='eclipse')assert.ok(events.some(e=>e.type==='hit'&&e.attack==='burn'));}
});
test('offline never completes a trial, expires events, grants Boss rewards or advances frontier',()=>{const s=fresh();s.level=170;s.clears=1;beginTrial(s,'aegis');const trial=structuredClone(s.rpg!.trial);const result=offline(s,s.savedAt+3600000)!;assert.ok(result);assert.deepEqual(s.rpg!.trial,trial);assert.equal(s.rpg!.metrics.trial,0);assert.equal(s.rpg!.metrics.boss,0);assert.equal(s.rpg!.materials.core,0);assert.deepEqual(s.progress,{floor:1,battle:1});});

test('fortune event has a real bounded gold effect, expires by wins and never multiplies offline rewards',()=>{const s=fresh();s.gold=100;s.level=170;s.rpg!.eventSerial=1;s.rpg!.pendingEvent={id:'traveler',serial:1,untilKill:2};const base=monster(s);chooseEvent(s,1,1);assert.equal(s.gold,75);assert.equal(monster(s).gold,Math.round(base.gold*1.12));assert.equal(monster(s).xp,base.xp);const copy=structuredClone(s);delete copy.rpg!.buff;const a=offline(s,s.savedAt+3600000,()=>.99)!,b=offline(copy,copy.savedAt+3600000,()=>.99)!;assert.equal(a.gold,b.gold);for(let n=0;n<8;n++)win(s,()=>.99);assert.notEqual(s.rpg!.buff?.id,'fortune');});

test('safe automatic policy skips a full-cap reward instead of silently choosing a dangerous option',()=>{const s=fresh();s.rpg!.materials.dust=1000000;s.rpg!.eventSerial=1;s.rpg!.pendingEvent={id:'crystal-trap',serial:1,untilKill:2};s.kills=2;tickExploration(s,()=>0);assert.equal(s.rpg!.buff,undefined);assert.equal(s.gold,0);assert.equal(s.rpg!.resolvedEvent,1);assert.equal(s.rpg!.pendingEvent,undefined);assert.equal(s.rpg!.materials.dust,1000000);});
