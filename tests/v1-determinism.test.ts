import {test} from 'node:test';import assert from 'node:assert/strict';import {fresh,stats,monster,type State} from '../src/game';import {Combat,combatRandom} from '../src/combat';import {battleEffects} from '../src/rpg-effects';
const setup=()=>{const s=fresh();s.level=170;s.clears=12;s.floor=30;s.battle=5;s.rpg!.talents={edge:3,voltage:3,aegis:3};s.rpg!.loadout=['pierce','ember','renew'];s.gear.武器={id:'fixture',name:'測試劍',quality:3,level:30,slot:'武器',affixes:[],effectId:'leech',stats:{hp:1100,atk:310,def:320,crit:.13,critDmg:.45}};return s;};
function trace(s:State,batch:number){const c=new Combat(stats(s),s.level,combatRandom(17),true,battleEffects(s));c.heroHP=c.hero.hp*.6;c.start(monster(s));const events=[];while(c.result==='fighting'&&c.now<120000)events.push(...c.advance(batch));return {events,result:c.result,now:c.now,hp:c.heroHP,pending:c.pendingCount};}
test('new skills, DoT, talents and traits remain identical across render timing and all visual preferences',()=>{
 const s=setup();for(const [floor,battle] of [[10,5],[20,5],[30,5],[30,1],[30,3],[30,4]]){s.floor=floor;s.battle=battle;const expected=trace(s,20);for(const batch of [3,17,100,731])assert.deepEqual(trace(s,batch),expected,'all effect settings share exact same fixed clock and RNG');}
});
test('20000 encounters keep combat pending/status storage bounded, cancel attacks on transition and never create JS timers',()=>{
 const s=setup(),c=new Combat(stats(s),170,combatRandom(170),true,battleEffects(s));let maxPending=0,timers=0;const original={timeout:globalThis.setTimeout,interval:globalThis.setInterval};
 (globalThis as any).setTimeout=(...args:any[])=>{timers++;return (original.timeout as any)(...args);};(globalThis as any).setInterval=(...args:any[])=>{timers++;return (original.interval as any)(...args);};
 try{for(let i=0;i<20000;i++){s.floor=i%30+1;s.battle=i%5+1;c.heroHP=c.hero.hp;c.start(monster(s));const born=c.now;while(c.result==='fighting'&&c.now-born<120000){c.advance(100);maxPending=Math.max(maxPending,c.pendingCount);assert.ok(c.pendingCount<=6);}assert.notEqual(c.result,'fighting');c.start(monster(s));assert.ok(c.pendingCount<=1);}}finally{globalThis.setTimeout=original.timeout;globalThis.setInterval=original.interval;}
 assert.ok(maxPending<=6);assert.equal(timers,0);
});
