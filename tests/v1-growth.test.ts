import {test} from 'node:test';import assert from 'node:assert/strict';
import {fresh,stats,loot,parseSave,receiveItem,emptyStats,slots,type Item} from '../src/game';import {TALENTS,RECIPES,SETS,EQUIPMENT_EFFECTS} from '../src/rpg-content';
import {allocateTalent,resetTalents,configureSkills,respecCost,craft,dismantle,shouldDismantle,enrichDrop} from '../src/rpg-economy';
import {battleEffects} from '../src/rpg-effects';import {talentPoints,spentPoints} from '../src/rpg-state';
import {Combat,simulateCombat} from '../src/combat';import {enemyProfile} from '../src/combat-balance';import {protection,canManuallySell,allStored} from '../src/inventory';
const item=(id:string,atk=5,quality=0):Item=>({id,slot:'武器',name:id,quality,level:1,stats:{...emptyStats(),atk},affixes:[]});
test('high-level points are unspent, all twelve talents affect mapped stats/effects, and nonce/cost respec are atomic',()=>{
 const s=fresh();s.level=170;s.gold=1000;assert.equal(talentPoints(s),15);assert.equal(spentPoints(s.rpg!),0);const raw=JSON.stringify(s.gear);
 for(const t of TALENTS){const before=JSON.stringify({v:stats(s),e:battleEffects(s)}),nonce=s.rpg!.nonce;allocateTalent(s,t.id,nonce);assert.notEqual(JSON.stringify({v:stats(s),e:battleEffects(s)}),before,t.id);const after=JSON.stringify(s);assert.throws(()=>allocateTalent(s,t.id,nonce));assert.equal(JSON.stringify(s),after);}
 const cost=respecCost(s);resetTalents(s,s.rpg!.nonce);assert.equal(s.gold,1000-cost);assert.equal(spentPoints(s.rpg!),0);assert.equal(JSON.stringify(s.gear),raw);const before=JSON.stringify(s);assert.throws(()=>resetTalents(s,s.rpg!.nonce));assert.equal(JSON.stringify(s),before);
});
test('three new skills do real pierce/DoT/healing with level gates, distinct cooldowns and selectable priorities',()=>{
 const s=fresh();s.level=170;configureSkills(s,['pierce','ember','renew'],'survival',0);const enemy={...enemyProfile({floor:30,battle:5,clears:12}),hp:100000,atk:200};
 const c=new Combat({...stats(s),hp:15000},170,()=>1,true,battleEffects(s));c.heroHP=6000;c.start(enemy);const events=c.advance(18000);
 for(const id of ['pierce','ember','renew']){assert.ok(events.some(e=>e.type==='cast'&&e.skill===id),id);assert.ok(events.some(e=>e.type==='hit'&&e.attack===id&&e.damage>0),id);assert.ok(c.cooldown(id as any)>0);}
 assert.ok(events.some(e=>e.type==='hit'&&e.attack==='burn'&&e.damage>0));assert.ok(events.some(e=>e.type==='heal'&&e.amount>0));assert.ok(c.pendingCount<6);
 const low=new Combat(stats(fresh()),1,()=>1,true,battleEffects(s));low.start({...enemy,hp:1000,atk:1});assert.equal(low.advance(18000).filter(e=>e.type==='cast').length,0);
 const raw=JSON.stringify(s);assert.throws(()=>configureSkills(s,['dance','dance','ward'],'balanced',s.rpg!.nonce));assert.equal(JSON.stringify(s),raw);
});
test('three sets have independent actual 2/4 bonuses and six equipment effects affect combat resolver',()=>{
 for(const set of SETS){const s=fresh();s.level=170;const base=JSON.stringify({v:stats(s),e:battleEffects(s)});for(const [n,slot] of slots.entries()){s.gear[slot]={...item('set-'+n,0),slot,setId:set.id};if(n===1||n===3)assert.notEqual(JSON.stringify({v:stats(s),e:battleEffects(s)}),base);}}
 for(const e of EQUIPMENT_EFFECTS){const s=fresh();s.gear.武器={...item('effect',5),effectId:e.id};const fields=battleEffects(s);assert.ok(({sunder:fields.shred,leech:fields.leech,aegis:fields.ward,ignite:fields.ignite,echo:fields.chase,execute:fields.execute})[e.id]);assert.equal(protection(s.gear.武器),'特殊用途');assert.equal(canManuallySell(s.gear.武器),true);}
});
test('eight recipes create real persisted unique items; insufficient gold/material/capacity and replay spend nothing',()=>{
 for(const recipe of RECIPES){const s=fresh();s.level=170;s.gold=100000;s.progress={floor:30,battle:5};s.floor=30;s.battle=5;s.clears=12;s.rpg!.materials={dust:10000,iron:10000,core:100};const n=s.rpg!.nonce;const i=craft(s,recipe.id,n,()=>.5);assert.equal(i.slot,recipe.slot);assert.equal(i.quality,recipe.quality);assert.equal(i.cycle,13);assert.ok(s.bag.some(x=>x.id===i.id));assert.equal(s.gold,100000-recipe.gold);assert.equal(s.rpg!.materials.dust,10000-recipe.dust);assert.equal(parseSave(JSON.stringify(s)).bag[0].id,i.id);const after=JSON.stringify(s);assert.throws(()=>craft(s,recipe.id,n));assert.equal(JSON.stringify(s),after);}
 for(const reason of ['gold','dust','space']){const s=fresh();s.gold=1000;s.rpg!.materials={dust:100,iron:100,core:0};if(reason==='gold')s.gold=0;if(reason==='dust')s.rpg!.materials.dust=0;if(reason==='space'){s.bag=Array.from({length:120},(_,n)=>item('bag'+n));s.stash=Array.from({length:40},(_,n)=>item('stash'+n));}const before=JSON.stringify(s);assert.throws(()=>craft(s,'traveler-sword',0));assert.equal(JSON.stringify(s),before);}
});
test('manual dismantling is preflighted, protected consent is explicit, equipped/locked/unknown fail without partial removal',()=>{
 const s=fresh();s.bag=[item('a',5),item('epic',10,3),{...item('lock'),locked:true}];s.gear.武器=item('gear');
 for(const ids of [['a','lock'],['gear'],['epic'],['a','a']]){const raw=JSON.stringify(s);assert.throws(()=>dismantle(s,ids,0));assert.equal(JSON.stringify(s),raw);}
 const yield1=dismantle(s,['a'],0);assert.equal(yield1.dust,1);assert.equal(s.rpg!.materials.dust,1);const n=s.rpg!.nonce;dismantle(s,['epic'],n,true);assert.equal(s.rpg!.materials.dust,8);assert.equal(s.rpg!.materials.iron,3);assert.equal(s.rpg!.metrics.dismantle,2);assert.equal(s.bag[0].id,'lock');assert.equal(s.gear.武器.id,'gear');
});
test('opt-in automatic dismantling preserves valuable candidates and all protection; full material storage keeps loot',()=>{
 for(const policy of ['common','surplus'] as const){const s=fresh();s.rpg!.autoDismantle=policy;s.bag=[item('weak',1)];assert.equal(shouldDismantle(s,item('upgrade',10)),false);assert.equal(shouldDismantle(s,{...item('tradeoff',0),stats:{...emptyStats(),hp:20}}),false);s.bag=[item('strong',100)];assert.equal(shouldDismantle(s,item('trash',1)),true);for(const i of [{...item('locked'),locked:true},item('epic',1,3),{...item('set'),setId:'blade' as const},{...item('effect'),effectId:'leech' as const}]){assert.equal(shouldDismantle(s,i),false);receiveItem(s,i);}const gold=s.gold;assert.equal(receiveItem(s,item('consume')),false);assert.equal(s.gold,gold);assert.equal(s.rpg!.materials.dust,1);s.rpg!.materials.dust=1000000;assert.equal(receiveItem(s,item('keep-full')),true);assert.ok(allStored(s).some(i=>i.id==='keep-full'));}
 const s=fresh();s.bag=[item('weak',0)];assert.equal(shouldDismantle(s,item('new')),false);assert.equal(s.rpg!.autoDismantle,'off');
});
test('new loot alone gets set/effect metadata; 1000 boss rolls preserve raw stats, rolls and every ID',()=>{
 const seen=new Set<string>(),effects=new Set<string>();for(let n=0;n<1000;n++){const i=loot(30,()=>.99,13),raw=JSON.stringify({id:i.id,stats:i.stats,rolls:i.rolls});enrichDrop(i,()=>((n%6)+.1)/6,'boss');seen.add(i.id);if(i.effectId)effects.add(i.effectId);assert.equal(JSON.stringify({id:i.id,stats:i.stats,rolls:i.rolls}),raw);}assert.equal(seen.size,1000);assert.ok(effects.size>=3);
});

test('duplicate incoming IDs and blocked pending loot can never mint automatic dismantling materials',()=>{const s=fresh();s.rpg!.autoDismantle='surplus';s.gear.武器=item('gear',100);s.bag=[item('duplicate',1)];const raw=JSON.stringify(s);assert.throws(()=>receiveItem(s,s.bag[0]));assert.equal(JSON.stringify(s),raw);s.pendingLoot=item('pending',20);const before=JSON.stringify(s);assert.throws(()=>receiveItem(s,item('new',1)));assert.equal(JSON.stringify(s),before);});

test('future special stats are retained by manual and automatic disassembly even with confirmation',()=>{const s=fresh(),i=item('future-stat');(i.stats as any).attackSpeed=.1;s.bag=[i];s.rpg!.autoDismantle='surplus';s.gear.武器=item('gear',100);const raw=JSON.stringify(s);assert.equal(shouldDismantle(s,i),false);assert.throws(()=>dismantle(s,[i.id],0,true));assert.equal(JSON.stringify(s),raw);});
