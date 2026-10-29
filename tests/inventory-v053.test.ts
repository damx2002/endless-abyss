import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,loot,stats,parseSave,receiveItem,offline,win,claimLoot,type Item} from '../src/game';
import {combatRandom} from '../src/combat';
import {lootGrowth,LOOT} from '../src/loot-balance';
import {allStored,stash,dominated,protection,defaultBulkSelection,cleanPreview,shouldAutoSell,sellMany,undoSale,equipStored,storageBlocked,moveStash} from '../src/inventory';
import {CloudSync,RevisionConflict,payloadFor,type CloudRecord} from '../src/cloud-sync';
const item=(id:string,q=0,slot:Item['slot']='武器'):Item=>({...loot(30,()=>0),id,slot,quality:q,affixes:[],rolls:undefined,stats:{hp:0,atk:10,def:0,crit:0,critDmg:0}});
test('cycle curves improve flat rolls gradually and bound percentage growth, with quality/roll overlap',()=>{
  const means:number[]=[];
  for(const cycle of [1,5,13,20]){
    const rng=combatRandom(214),items=Array.from({length:1500},()=>loot(30,rng,cycle));
    means.push(items.reduce((a,i)=>a+i.stats.atk,0)/items.length);
    assert.ok(items.every(i=>i.cycle===cycle&&new Set(i.rolls!.map(r=>r.key)).size===i.rolls!.length));
    assert.ok(lootGrowth(cycle).percent<1.12||cycle===1);
  }
  assert.ok(means.every((v,i)=>!i||v>means[i-1]));
  assert.ok(lootGrowth(Number.MAX_SAFE_INTEGER).flat<=LOOT.flatCap);
  assert.throws(()=>lootGrowth(1.5));assert.throws(()=>lootGrowth(0));
  const low=loot(30,(()=>{let n=0;return ()=>n++===0?.999:0;})(),1);
  const high=loot(30,()=>0,20);assert.ok(low.stats.atk>high.stats.atk,'low-cycle legendary remains above high-cycle common');
  assert.ok(loot(30,()=>0,13).stats.atk>loot(5,()=>0,13).stats.atk);
});
test('Pareto comparison uses same slot and all five attributes, never one power score',()=>{
  const equipped=item('equipped'),weak=item('weak');weak.stats.atk=9;
  assert.equal(dominated(weak,equipped),true);assert.equal(dominated(item('equal'),equipped),false);
  weak.stats.crit=.0001;assert.equal(dominated(weak,equipped),false);
  assert.equal(dominated(weak,undefined),false);assert.equal(dominated(weak,item('boots',0,'鞋子')),false);
});
test('smart preview is read-only and protects rarity, locks, missing slots and future special metadata',()=>{
  const s=fresh();s.gear.武器={...item('gear'),stats:{hp:10,atk:50,def:10,crit:.1,critDmg:.2}};
  s.bag=[item('weak'),item('epic',3),{...item('locked'),locked:true},item('missing',0,'鞋子'),{...item('potential'),stats:{...item('x').stats,crit:.2}},{...item('future'),setId:'future-set'} as unknown as Item];
  const before=JSON.stringify(s),plan=cleanPreview(s);
  assert.deepEqual(plan.ids,['weak']);assert.equal(plan.gold,10);assert.deepEqual(plan.counts,[1,0,0,0,0]);
  assert.equal(JSON.stringify(s),before);assert.equal(plan.retained['特殊用途'],1);assert.equal(plan.retained['史詩／傳說'],1);
  assert.equal(protection(s.bag[5]),'特殊用途');
});
test('new policies are opt-in; empty-slot candidates are kept; legacy policy remains exact',()=>{
  const s=fresh(),a=item('a');assert.equal(shouldAutoSell(s,a),false);
  assert.equal(parseSave(JSON.stringify(s)).lootPolicy,undefined);assert.equal(s.autoSell,0);
  s.autoSell=2;assert.equal(shouldAutoSell(s,a),true);
  s.lootPolicy='conservative';assert.equal(shouldAutoSell(s,a),false);receiveItem(s,a);
  assert.equal(shouldAutoSell(s,item('equal')),false);
  assert.equal(shouldAutoSell(s,{...item('weaker'),stats:{...a.stats,atk:9}}),true);
  s.gear.武器={...item('gear'),stats:{hp:0,atk:20,def:0,crit:0,critDmg:0}};
  assert.equal(shouldAutoSell(s,item('rare',2)),false);s.lootPolicy='smart';assert.equal(shouldAutoSell(s,item('rare',2)),true);
  for(const q of [3,4])assert.equal(shouldAutoSell(s,item('protected'+q,q)),false);
  assert.equal(shouldAutoSell(s,{...a,locked:true}),false);
  s.lootPolicy='off';assert.equal(shouldAutoSell(s,a),false);
});
test('default bulk selection skips every high rarity, lock and special protection without modifying items',()=>{
  const items=[item('common'),item('good',1),item('rare',2),item('epic',3),item('legendary',4),{...item('locked'),locked:true},{...item('special'),setId:'future'} as unknown as Item];
  const raw=JSON.stringify(items);assert.deepEqual(defaultBulkSelection(items),['common','good','rare']);assert.equal(JSON.stringify(items),raw);
  assert.deepEqual(defaultBulkSelection(items.filter(i=>i.quality>=3)),[]);
  assert.deepEqual(defaultBulkSelection(items.map(i=>({...i,locked:true}))),[]);
});
test('empty slots compare all five attributes: upgrades, sidegrades and equal candidates survive in both policies',()=>{
  for(const policy of ['conservative','smart'] as const){
    const s=fresh();s.lootPolicy=policy;const baseline={hp:20,atk:20,def:20,crit:.02,critDmg:.1};
    assert.equal(shouldAutoSell(s,item('first')),false);
    s.bag=[{...item('weak'),stats:{...baseline,atk:1}}];assert.equal(shouldAutoSell(s,{...item('strong'),stats:baseline}),false);
    s.bag=[{...item('candidate'),stats:baseline}];
    assert.equal(shouldAutoSell(s,{...item('better-good',1),stats:{...baseline,atk:21}}),false);
    for(const k of ['hp','atk','def','crit','critDmg'] as const){
      const sidegrade={...item('side-'+k),stats:{hp:0,atk:0,def:0,crit:0,critDmg:0,[k]:baseline[k]+.001}};
      assert.equal(shouldAutoSell(s,sidegrade),false,`${policy} must retain the ${k} advantage`);
    }
    assert.equal(shouldAutoSell(s,{...item('equal'),stats:{...baseline}}),false);
    assert.equal(shouldAutoSell(s,item('dominated')),true);
    assert.equal(shouldAutoSell(s,item('rare-dominated',2)),policy==='smart');
    assert.equal(shouldAutoSell(s,{...item('locked'),locked:true}),false);
    assert.equal(shouldAutoSell(s,{...item('special'),setId:'future'} as unknown as Item),false);
    for(const q of [3,4])assert.equal(shouldAutoSell(s,item('protected'+q,q)),false);
  }
});
test('empty-slot comparison uses a real same-slot candidate from bag/stash and never combines tradeoffs',()=>{
  const s=fresh();s.lootPolicy='smart';const n={...item('new'),stats:{hp:10,atk:10,def:1,crit:.01,critDmg:.1}};
  s.bag=[{...item('attack'),stats:{hp:0,atk:20,def:2,crit:.02,critDmg:.2}}];
  s.stash=[{...item('health'),stats:{hp:20,atk:0,def:2,crit:.02,critDmg:.2}}];
  assert.equal(shouldAutoSell(s,n),false,'no single candidate dominates; a fictional union must not discard it');
  const strong={...item('strong'),locked:true,stats:{hp:20,atk:20,def:2,crit:.02,critDmg:.2}};
  s.stash=[strong];const raw=JSON.stringify(s);assert.equal(shouldAutoSell(s,n),true);assert.equal(JSON.stringify(s),raw,'locked reference is compared but never mutated or sold');
  s.stash=[{...strong,slot:'鞋子'}];assert.equal(shouldAutoSell(s,n),false);
  s.bag=[];s.stash=[];assert.equal(shouldAutoSell(s,n),false);
});
test('online and offline empty-slot loot preserve better/tradeoff candidates and sell only dominated drops',()=>{
  for(const policy of ['conservative','smart'] as const)for(const strongReference of [false,true]){
    const base=fresh();base.level=170;base.mode='farm';base.lootPolicy=policy;base.rpg!.nextEventKill=1e9;
    base.bag=[{...item('existing'),stats:strongReference?{hp:999,atk:999,def:999,crit:.1,critDmg:.5}:{hp:0,atk:1,def:0,crit:0,critDmg:0}}];
    const direct=structuredClone(base),idle=structuredClone(base);
    for(let i=0;i<20;i++)win(direct,()=>0);
    const r=offline(idle,idle.savedAt+8*3600000,()=>0)!;
    const content=(s:typeof base)=>s.bag.map(({id,...i})=>i);
    assert.deepEqual(content(direct),content(idle));assert.equal(idle.gold-r.fights*12,direct.gold-20*12);
    assert.equal(idle.bag.length,strongReference?1:21);assert.equal(idle.bag[0].id,'existing');
  }
});
test('batch sale is atomic and cannot sell equipped or locked gear; undo preserves later XP/drops/progress',()=>{
  const s=fresh();s.gold=100;s.bag=[item('a'),item('b',2),{...item('locked'),locked:true}];s.gear.武器=item('gear');
  let before=JSON.stringify(s);assert.throws(()=>sellMany(s,['a','locked']));assert.equal(JSON.stringify(s),before);
  assert.throws(()=>sellMany(s,['gear']));assert.throws(()=>sellMany(s,['a','a']));
  const receipt=sellMany(s,['a','b'],1000);assert.equal(s.gold,140);assert.deepEqual(s.bag.map(i=>i.id),['locked']);
  s.xp=10;s.kills=1;s.bag.push(item('later',4));s.gold+=23;
  undoSale(s,receipt,false,2000);assert.equal(s.gold,123);assert.equal(s.xp,10);assert.equal(s.kills,1);
  assert.deepEqual(new Set(s.bag.map(i=>i.id)),new Set(['a','b','locked','later']));assert.throws(()=>undoSale(s,receipt,false,2100));
});
test('undo refuses capacity, spent gold, timeout, switched save and sync conflicts without changes',()=>{
  for(const kind of ['capacity','gold','timeout','owner','conflict','duplicate']){
    let s=fresh();s.bag=[item('a')];const receipt=sellMany(s,['a'],0);
    if(kind==='capacity')s.bag=Array.from({length:120},(_,i)=>item('full'+i));
    if(kind==='gold')s.gold=0;if(kind==='owner')s=structuredClone(s);if(kind==='duplicate')s.bag.push(item('a'));
    const before=JSON.stringify(s);assert.throws(()=>undoSale(s,receipt,kind==='conflict',kind==='timeout'?31000:100));assert.equal(JSON.stringify(s),before);
  }
});
test('120 + 40 + one pending is bounded, preserves protected drops and safely blocks combat',()=>{
  const s=fresh();s.bag=Array.from({length:120},(_,i)=>({...item('old'+i,4),locked:true}));
  for(let i=0;i<41;i++)receiveItem(s,{...item('drop'+i,3),locked:true});
  assert.equal(s.bag.length,120);assert.equal(stash(s).length,40);assert.equal(s.pendingLoot?.id,'drop40');assert.equal(storageBlocked(s),true);
  const before=JSON.stringify(s);assert.throws(()=>win(s));assert.equal(JSON.stringify(s),before);
  assert.throws(()=>receiveItem(s,item('extra',4)));assert.equal(JSON.stringify(s),before);
  const loaded=parseSave(before);assert.equal(allStored(loaded).length,161);assert.ok(loaded.bag.every(i=>i.locked));
});
test('stash transfer and equipping pending never lose prior equipment or exceed capacities',()=>{
  const s=fresh();s.bag=Array.from({length:120},(_,i)=>item('old'+i));s.stash=[item('stash',4)];s.gear.武器=item('gear');
  assert.equal(moveStash(s,'stash'),false);assert.equal(equipStored(s,'stash'),true);assert.equal(s.gear.武器.id,'stash');assert.equal(s.stash[0].id,'gear');
  s.pendingLoot=item('pending',3);assert.equal(equipStored(s,'pending'),true);assert.equal(s.pendingLoot.id,'stash');assert.equal(s.gear.武器.id,'pending');
  assert.equal(parseSave(JSON.stringify(s)).bag.length,120);
});
test('offline overflow defers exact remaining count and source; reclaim cannot replay Boss/XP/rewards',()=>{
  const s=fresh();Object.assign(s,{level:170,clears:12,floor:30,battle:5,progress:{floor:30,battle:5}});
  s.gear.武器={...item('offline-gear',4),stats:{hp:5000,atk:5000,def:1000,crit:0,critDmg:0}};
  s.bag=Array.from({length:120},(_,i)=>item('old'+i,4));s.stash=Array.from({length:40},(_,i)=>item('box'+i,4));
  const r=offline(s,s.savedAt+8*3600000,()=>.99)!;
  assert.equal(r.items,1);assert.equal(r.deferred,19);assert.equal(s.pendingLoot?.cycle,13);assert.equal(s.deferredLoot?.floor,30);
  const old=s.bag.map(i=>i.id),xp=s.xp,gold=s.gold,now=s.savedAt;const next=offline(s,now+3600000)!;
  assert.equal(next.fights,0);assert.equal(s.gold,gold);assert.equal(s.xp,xp);
  s.bag=[];claimLoot(s,()=>.99);assert.equal(s.bag.length,20);assert.ok(s.bag.every(i=>i.quality===4&&i.cycle===13));
  assert.equal(s.deferredLoot,undefined);assert.equal(s.pendingLoot,undefined);assert.equal(s.gold,gold);assert.equal(s.xp,xp);
  assert.deepEqual(s.progress,{floor:30,battle:5});assert.equal(s.clears,12);assert.equal(s.kills,0);assert.equal(old.length,120);
  const after=JSON.stringify(s);claimLoot(s,()=>.99);assert.equal(JSON.stringify(s),after);
});
test('online and offline use the exact same smart auto-sale predicate',()=>{
  const base=fresh();base.level=170;base.lootPolicy='smart';base.gear.武器={...item('gear',4),stats:{hp:100,atk:1000,def:100,crit:.2,critDmg:.5}};
  const direct=structuredClone(base),idle=structuredClone(base);for(let i=0;i<20;i++)receiveItem(direct,loot(1,()=>0,1));
  const r=offline(idle,idle.savedAt+8*3600000,()=>0)!;assert.equal(r.items,0);assert.equal(idle.bag.length,0);
  assert.equal(idle.gold-r.fights*12,direct.gold);
});
test('legacy oversized saves stay byte-identical without auto-cleaning; optional metadata is strictly validated',()=>{
  const s=fresh();s.autoSell=0;s.bag=Array.from({length:180},(_,i)=>({...item('legacy'+i,4),locked:true}));
  const raw=JSON.stringify(s);assert.equal(JSON.stringify(parseSave(raw)),raw);
  assert.equal(stats(parseSave(raw)).atk,stats(s).atk);
  for(const change of [{stash:Array.from({length:41},(_,i)=>item('stash'+i))},{pendingLoot:{...item('bad'),cycle:0}},{lootPolicy:'sell-all'},{deferredLoot:{floor:30,cycle:13,count:21}},{stash:[item(s.bag[0].id)]}])assert.throws(()=>parseSave(JSON.stringify({...s,...change})));
  const a=item('floor-only');delete a.cycle;s.bag=[a];assert.deepEqual(parseSave(JSON.stringify(s)).bag,JSON.parse(JSON.stringify([a])));
});
test('long smart farming stops safely at capacity after over 1,000 rolls without selling protected gear',t=>{
  const s=fresh();s.lootPolicy='smart';for(const slot of ['武器','頭盔','盔甲','手套','鞋子','戒指'] as const)s.gear[slot]={...item('gear'+slot,4,slot),stats:{hp:999,atk:999,def:999,crit:.8,critDmg:2}};
  const protectedIds=new Set<string>(),rng=combatRandom(34);let rolled=0;
  for(let n=0;n<10000;n++){
    if(storageBlocked(s))break;
    const drop=loot(30,rng,13);rolled++;if(protection(drop))protectedIds.add(drop.id);receiveItem(s,drop);
  }
  assert.ok(rolled>=1000);const stored=new Set(allStored(s).map(i=>i.id));for(const id of protectedIds)assert.ok(stored.has(id));
  t.diagnostic(`Rolled ${rolled} drops; ${protectedIds.size} protected IDs retained; subsequent attempts blocked.`);
  assert.equal(s.bag.length,120);assert.equal(stash(s).length,40);assert.ok(s.pendingLoot);assert.equal(parseSave(JSON.stringify(s)).pendingLoot?.id,s.pendingLoot.id);
});
test('cloud payload carries new fields and transactional conflict stops batch/undo progress from overwriting remote',async()=>{
  const s=fresh();s.bag=[item('a')];s.stash=[item('protected',4)];s.lootPolicy='smart';
  let record:CloudRecord|null=null;let now=100_000;
  const port={read:async()=>record,write:async(payload:string,expected:number|null)=>{
    if((record?.revision??null)!==expected)throw new RevisionConflict(record);
    return record={payload,revision:(record?.revision??0)+1,updatedAt:now};
  }};
  const sync=new CloudSync(()=>s,()=>{},()=>{},()=>now);await sync.connect(port);await sync.choose('local');
  const sold=sellMany(s,['a']);now+=16000;await sync.sync();assert.equal((record as CloudRecord|null)?.revision,2);
  assert.equal(parseSave((record as unknown as CloudRecord).payload).stash?.[0].id,'protected');
  const remote={...s,gold:999};record={payload:payloadFor(remote),revision:3,updatedAt:now};undoSale(s,sold,false,Date.now());now+=16000;await sync.sync();
  assert.ok(sync.view.choice);assert.equal(record.revision,3);assert.equal(parseSave(record.payload).gold,999);
  const before=JSON.stringify(s);assert.throws(()=>undoSale(s,sold,!!sync.view.choice));assert.equal(JSON.stringify(s),before);
});
