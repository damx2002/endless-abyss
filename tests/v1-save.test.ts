import {test} from 'node:test';import assert from 'node:assert/strict';
import {fresh,loot,parseSave,stats,slots} from '../src/game';
import {talentPoints} from '../src/rpg-state';
test('schema1/2/3 explicitly migrate without mutating original character/items/forge/policies',()=>{
 for(const version of [1,2,3]){const original={...fresh(),version,level:170,gold:98765,clears:12,kills:1234,forge:{武器:3},cleanup:{mode:'safe',highQuality:false},bag:[loot(30,()=>.99,13)]} as any;delete original.rpg;if(version===1)delete original.autoSell;const raw=JSON.stringify(original),up= parseSave(raw);assert.equal(up.version,4);for(const k of ['level','gold','clears','kills','forge','cleanup','bag'])assert.deepEqual((up as any)[k],original[k]);assert.equal(JSON.stringify(original),raw);assert.deepEqual(up.rpg!.talents,{});assert.equal(talentPoints(up),15);assert.deepEqual(stats(up),stats(original));}
});
test('schema4 validates bounded materials, skills, collections and claim/talent counters; future versions rejected',()=>{
 const s=fresh();assert.equal(parseSave(JSON.stringify(s)).version,4);assert.throws(()=>parseSave(JSON.stringify({...s,version:5})));
 for(const mutate of [(v:any)=>v.rpg.materials.dust=-1,(v:any)=>v.rpg.materials.core=100001,(v:any)=>v.rpg.talents.edge=4,(v:any)=>v.rpg.talents.edge=3,(v:any)=>v.rpg.loadout=['dance','dance','ward'],(v:any)=>v.rpg.achievements=['unknown'],(v:any)=>v.rpg.codex=['enemy:slime','enemy:slime'],(v:any)=>v.rpg.metrics.kills=NaN,(v:any)=>v.rpg.version=2,(v:any)=>delete v.rpg]){const v=structuredClone(s);mutate(v);assert.throws(()=>parseSave(JSON.stringify(v)));}
});
test('set/effect fields only allowed from registry; old item properties/IDs are preserved',()=>{
 const s=fresh(),i=loot(5,()=>0);s.bag.push(i);const before=JSON.stringify(i);assert.equal(JSON.stringify(parseSave(JSON.stringify(s)).bag[0]),before);(i as any).setId='fake';assert.throws(()=>parseSave(JSON.stringify(s)));i.setId='blade';i.effectId='leech';assert.equal(parseSave(JSON.stringify(s)).bag[0].id,i.id);
});
