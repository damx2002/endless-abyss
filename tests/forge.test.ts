import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,loot,stats,parseSave,emptyStats,slots,offline} from '../src/game';
import {effectiveItemStats,forgeLevel,forgeCost,forgeQuote,forgeSlot} from '../src/forge';
import {sellMany,undoSale,equipStored} from '../src/inventory';
import {CloudSync,RevisionConflict,payloadFor,type CloudRecord} from '../src/cloud-sync';
import {simulateCombat} from '../src/combat';
import {enemyProfile} from '../src/combat-balance';
function fixture(){const s=fresh();s.gold=10000000;s.gear.武器={...loot(30,()=>.5,13),slot:'武器',stats:{hp:200,atk:100,def:50,crit:.1234567,critDmg:.3456789}};return s;}
test('legacy JSON has no inserted forge; zero exactly preserves all five attributes and schema 1/2/3',()=>{
 for(const version of [1,2,3]){const s=fixture(),old={...s,version};if(version===1)delete (old as any).autoSell;const loaded=parseSave(JSON.stringify(old));assert.equal(loaded.version,4);assert.equal(Object.hasOwn(loaded,'forge'),false);assert.deepEqual(loaded.gear,s.gear);assert.equal(forgeLevel(loaded,'武器'),0);assert.deepEqual(stats(loaded),stats(s));assert.deepEqual(effectiveItemStats(s.gear.武器,0),s.gear.武器!.stats);}
});
test('all six slots +1..+10 only amplify equipped flat stats; items/rolls/IDs and natural growth unchanged',()=>{
 const s=fixture(),raw=JSON.stringify(s.gear),base=stats(s),item=s.gear.武器!;
 for(let n=1;n<=10;n++){const quote=forgeQuote(s,'武器'),before=s.gold;forgeSlot(s,'武器',quote);assert.equal(forgeLevel(s,'武器'),n);assert.equal(s.gold,before-quote.cost!);const v=stats(s);for(const k of ['hp','atk','def'] as const)assert.ok(Math.abs(v[k]-(base[k]+item.stats[k]*.02*n))<.000001);assert.equal(v.crit,base.crit);assert.equal(v.critDmg,base.critDmg);assert.equal(JSON.stringify(s.gear),raw);}
 assert.equal(forgeCost(10),null);const snapshot=JSON.stringify(s);assert.throws(()=>forgeSlot(s,'武器',forgeQuote(s,'武器')));assert.equal(JSON.stringify(s),snapshot);
 for(const slot of slots){const copy=fixture();copy.gear[slot]={...copy.gear.武器!,slot,id:slot};forgeSlot(copy,slot,forgeQuote(copy,slot));assert.equal(copy.forge?.[slot],1);}
});
test('invalid JSON forge rejected strictly: range, integer, unknown keys, NaN/null/array and Infinity',()=>{
 for(const bad of [null,[],false,'1',1,{武器:-1},{武器:11},{武器:.1},{武器:'1'},{武器:null},{武器:NaN},{武器:Infinity},{typo:1},{__proto__:null,unexpected:1}]){const s={...fixture(),forge:bad};assert.throws(()=>parseSave(JSON.stringify(s)));}
 for(const bad of [-1,11,NaN,Infinity,1.1])assert.throws(()=>forgeCost(bad));
 for(const good of [{},{武器:0},{武器:10,戒指:2}])assert.deepEqual(parseSave(JSON.stringify({...fixture(),forge:good})).forge,good);
});
test('cost and purchase are atomic: insufficient, unsafe gold, cloud gate, stale token and rapid repeated quote',()=>{
 const s=fixture(),token=forgeQuote(s,'武器');for(const gold of [0,119,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){s.gold=gold;const snapshot=JSON.stringify(s);assert.throws(()=>forgeSlot(s,'武器',token));assert.equal(JSON.stringify(s),snapshot);}
 s.gold=120;let snapshot=JSON.stringify(s);assert.throws(()=>forgeSlot(s,'武器',token,true));assert.equal(JSON.stringify(s),snapshot);
 forgeSlot(s,'武器',token);assert.equal(s.gold,0);s.gold=999999;snapshot=JSON.stringify(s);assert.throws(()=>forgeSlot(s,'武器',token));assert.equal(JSON.stringify(s),snapshot);
 assert.equal(forgeCost(0),120);assert.equal(Array.from({length:10},(_,n)=>forgeCost(n)!).reduce((a,b)=>a+b,0)*6,4577160);
});
test('empty slots cannot spend gold; quote non-mutating; equipping new item preserves permanent level',()=>{
 const s=fixture(),raw=JSON.stringify(s);forgeQuote(s,'頭盔');assert.equal(JSON.stringify(s),raw);assert.throws(()=>forgeSlot(s,'頭盔',forgeQuote(s,'頭盔')));assert.equal(JSON.stringify(s),raw);
 const token=forgeQuote(s,'武器');forgeSlot(s,'武器',token);const newItem={...s.gear.武器!,id:'new',stats:{...emptyStats(),atk:200}};s.bag.push(newItem);const gold=s.gold;assert.ok(equipStored(s,'new'));assert.equal(s.forge?.武器,1);assert.equal(s.gold,gold);assert.equal(stats(s).atk,15+204);assert.throws(()=>forgeSlot(s,'武器',token));
});
test('sale undo subtracts only sale proceeds; never rolls back forging, XP, loot or gold spent',()=>{
 const s=fixture();s.bag.push(loot(1,()=>0));const oldGold=s.gold,receipt=sellMany(s,[s.bag[0].id]);forgeSlot(s,'武器',forgeQuote(s,'武器'));s.xp+=3;s.bag.push(loot(2,()=>0));undoSale(s,receipt);assert.equal(s.gold,oldGold-120);assert.equal(s.forge?.武器,1);assert.equal(s.xp,3);assert.equal(s.bag.length,2);
 const poor=fixture();poor.gold=110;poor.bag.push(loot(1,()=>0));const r=sellMany(poor,[poor.bag[0].id]);forgeSlot(poor,'武器',forgeQuote(poor,'武器'));const raw=JSON.stringify(poor);assert.throws(()=>undoSale(poor,r),/金幣不足/);assert.equal(JSON.stringify(poor),raw);
});
test('actual skill/normal/Boss combat consumes forged stats; no encounter or progress mutation',()=>{
 const s=fixture();s.level=170;s.clears=12;s.floor=30;s.battle=5;s.progress={floor:30,battle:5};const original={floor:s.floor,battle:s.battle,kills:s.kills,xp:s.xp,clears:s.clears};
 const before=stats(s);s.forge={武器:10};const after=stats(s);assert.ok(after.atk>before.atk);const enemy=enemyProfile(s,'boss'),old=simulateCombat(before,s.level,enemy,{seed:123}),next=simulateCombat(after,s.level,enemy,{seed:123});
 assert.ok(next.events.some(e=>e.type==='hit'&&e.target==='enemy'&&e.damage>0));assert.ok(next.seconds<=old.seconds||next.incoming<=old.incoming);assert.deepEqual({floor:s.floor,battle:s.battle,kills:s.kills,xp:s.xp,clears:s.clears},original);
});
test('forge payload changes participate in CAS; conflicting device rejected, other UID starts without sigils',async()=>{
 const a=fixture(),b=parseSave(JSON.stringify(a));let remote:CloudRecord|null=null,now=100000;
 const port={read:async()=>remote,write:async(payload:string,expected:number|null)=>{if((remote?.revision??null)!==expected)throw new RevisionConflict(remote);return remote={payload,revision:(expected??0)+1,updatedAt:now};}};
 const ca=new CloudSync(()=>a,()=>{},()=>{},()=>now),cb=new CloudSync(()=>b,()=>{},()=>{},()=>now);
 await ca.connect(port);await ca.choose('local');await cb.connect(port);await cb.choose('cloud');
 forgeSlot(a,'武器',forgeQuote(a,'武器'));now+=60000;await ca.sync(true);assert.equal(parseSave(remote!.payload).forge?.武器,1);
 forgeSlot(b,'武器',forgeQuote(b,'武器'));b.gold-=1;await cb.sync(true);assert.ok(cb.view.choice);assert.equal(parseSave(remote!.payload).gold,a.gold);assert.throws(()=>forgeSlot(b,'武器',forgeQuote(b,'武器'),!!cb.view.choice));assert.equal(fresh().forge,undefined);assert.ok(payloadFor(a).includes('forge'));
});

test('forging and offline settlement preserve pending Boss/frontier; repeated claim has no rewards',()=>{
 const s=fixture();s.level=170;s.clears=12;s.floor=30;s.battle=5;s.progress={floor:30,battle:5};s.forge={武器:10};const now=100000000;s.savedAt=now-28800000;s.rpg!.lastOfflineAt=s.savedAt;const prior=structuredClone(s);const reward=offline(s,now,()=>0);assert.ok(reward);assert.equal(s.floor,prior.floor);assert.equal(s.battle,5);assert.deepEqual(s.progress,prior.progress);assert.equal(s.clears,12);assert.deepEqual(s.gear,prior.gear);assert.deepEqual(s.forge,prior.forge);const after=JSON.stringify(s);assert.equal(offline(s,now,()=>0),null);assert.equal(JSON.stringify(s),after);
});
