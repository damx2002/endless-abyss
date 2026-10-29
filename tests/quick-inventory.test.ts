import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,emptyStats,parseSave,stats,type Item} from '../src/game';
import {quickPlan,cleanupRules,listItems} from '../src/quick-inventory';
import {sellMany,undoSale,defaultBulkSelection} from '../src/inventory';
const item=(id:string,q=2):Item=>({id,name:'測試裝備',slot:'武器',quality:q,level:30,affixes:[],stats:{...emptyStats(),atk:10}});
function setup(){const s=fresh();s.gear.武器={...item('gear',4),stats:{hp:100,atk:100,def:10,crit:.1,critDmg:.5}};return s;}
test('safe quick cleanup plans exactly 67 items and 1980 gold without touching the 39 protected items',()=>{
 const s=setup();s.bag=[...Array.from({length:67},(_,i)=>item('junk'+i,i<3?1:2)),...Array.from({length:30},(_,i)=>item('high'+i,3+i%2)),...Array.from({length:9},(_,i)=>({...item('locked'+i),locked:true}))];
 const raw=JSON.stringify(s),plan=quickPlan(s,s.bag);assert.equal(plan.ids.length,67);assert.equal(plan.gold,1980);assert.equal(JSON.stringify(s),raw);assert.deepEqual(cleanupRules(s),{mode:'safe',highQuality:false});
 const receipt=sellMany(s,plan.ids);assert.equal(s.bag.length,39);assert.equal(s.gold,1980);s.xp=15;s.kills=10;s.bag.push(item('new-drop',4));undoSale(s,receipt);assert.equal(s.bag.length,107);assert.equal(s.xp,15);assert.equal(s.kills,10);assert.ok(s.bag.some(i=>i.id==='new-drop'));assert.equal(s.gold,0);
});
test('safe default retains empty slots, equal stats, any stat advantage, unknown fields and locked gear',()=>{
 const s=setup();s.bag=[item('safe'),{...item('side'),stats:{...emptyStats(),crit:.1001}},{...item('equal'),stats:{...s.gear.武器!.stats}},item('high',3),{...item('locked'),locked:true},{...item('future'),setId:'future'} as unknown as Item,{...item('empty'),slot:'鞋子'}];
 assert.deepEqual(quickPlan(s,s.bag).ids,['safe']);
 const aggressive=quickPlan(s,s.bag,{mode:'low',highQuality:false});assert.deepEqual(aggressive.ids,['safe','side','equal','empty']);assert.equal(s.cleanup,undefined);assert.equal(s.autoSell,0);
});
test('opt-in high-quality cleanup needs actual same-slot dominance and keeps one Pareto candidate per slot',()=>{
 const s=setup();s.bag=[item('low-high',3),{...item('best-high',4),stats:{...emptyStats(),atk:20}},{...item('tradeoff',3),stats:{...emptyStats(),crit:.2}},{...item('locked-high',4),locked:true},{...item('empty-high',4),slot:'鞋子'}];
 assert.deepEqual(quickPlan(s,s.bag).ids,[]);
 const p=quickPlan(s,s.bag,{mode:'safe',highQuality:true});assert.deepEqual(p.ids,['low-high']);assert.equal(p.retained['每部位保留候選'],1);assert.equal(p.retained['已鎖定'],1);assert.equal(p.retained['部位尚未裝備'],1);assert.equal(p.retained['高品質屬性取捨／相同'],1);
 s.bag=[item('a',3),{...item('b',4),stats:{...emptyStats(),atk:20}}];assert.deepEqual(quickPlan(s,s.bag,{mode:'safe',highQuality:true}).ids,['a']);
});
test('batch API rejects unknown special uses atomically and repeated clicks cannot sell twice',()=>{
 const s=setup();s.bag=[item('a'),{...item('future'),setId:'set'} as unknown as Item];const raw=JSON.stringify(s);
 assert.throws(()=>sellMany(s,['a','future']));assert.equal(JSON.stringify(s),raw);assert.deepEqual(defaultBulkSelection(s.bag),['a']);
 sellMany(s,['a']);const after=JSON.stringify(s);assert.throws(()=>sellMany(s,['a']));assert.equal(JSON.stringify(s),after);
});
test('pending sales share receipt logic; a new pending item or capacity prevents undo without side effects',()=>{
 const s=setup();s.pendingLoot=item('pending');const receipt=sellMany(s,['pending']);assert.equal(s.pendingLoot,undefined);s.pendingLoot=item('new',4);let raw=JSON.stringify(s);assert.throws(()=>undoSale(s,receipt));assert.equal(JSON.stringify(s),raw);
 delete s.pendingLoot;undoSale(s,receipt);assert.equal(parseSave(JSON.stringify(s)).pendingLoot?.id,'pending');assert.equal(s.gold,0);
 const t=setup();t.bag=[item('a')];const r=sellMany(t,['a']);t.bag=Array.from({length:120},(_,i)=>item('new'+i));raw=JSON.stringify(t);assert.throws(()=>undoSale(t,r));assert.equal(JSON.stringify(t),raw);
});
test('cleanup is additive schema-3 opt-in, strict on import, and never changes auto-sale or character stats',()=>{
 const s=setup(),old=JSON.stringify(s),v=stats(s);assert.equal(JSON.stringify(parseSave(old)),old);
 s.cleanup={mode:'low',highQuality:true};s.autoSell=1;s.lootPolicy='conservative';const loaded=parseSave(JSON.stringify(s));assert.deepEqual(loaded,s);assert.deepEqual(stats(loaded),v);
 for(const cleanup of [null,[],{mode:'all',highQuality:true},{mode:'low',highQuality:'true'},{mode:'safe',highQuality:false,extra:true}])assert.throws(()=>parseSave(JSON.stringify({...s,cleanup})));
});
test('slot/group filters and delta sorting leave acquisition order and protected IDs untouched',()=>{
 const s=setup();s.bag=[item('junk'),{...item('better'),stats:{...emptyStats(),atk:200}},item('high',4),{...item('boots'),slot:'鞋子'}];const raw=JSON.stringify(s);
 const base={quality:-1,slot:'' as const,group:'all' as const,sort:'delta' as const};assert.equal(listItems(s,s.bag,base)[0].id,'better');assert.deepEqual(listItems(s,s.bag,{...base,group:'cleanable'}).map(i=>i.id),['junk']);assert.deepEqual(listItems(s,s.bag,{...base,group:'protected'}).map(i=>i.id),['high']);assert.deepEqual(listItems(s,s.bag,{...base,slot:'鞋子'}).map(i=>i.id),['boots']);assert.equal(JSON.stringify(s),raw);
});
test('oversized legacy high-quality bags retain data and one actual candidate under opt-in cleanup',()=>{
 const s=setup();s.bag=Array.from({length:5000},(_,i)=>({...item('legacy'+i,4),stats:{...emptyStats(),atk:i%80},locked:i===4999}));
 const raw=JSON.stringify(s);assert.equal(parseSave(raw).bag.length,5000);assert.equal(quickPlan(s,s.bag).ids.length,0);
 const plan=quickPlan(s,s.bag,{mode:'safe',highQuality:true});assert.equal(plan.ids.length,4998);assert.equal(plan.retained['每部位保留候選'],1);assert.equal(plan.retained['已鎖定'],1);assert.equal(JSON.stringify(s),raw);
});
