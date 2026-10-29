import {loot,slots,type State,type Item} from './game';
import {rpg,spentPoints,talentPoints,note,discover,COUNTER_CAP} from './rpg-state';
import {SETS,EQUIPMENT_EFFECTS,RECIPES,TALENTS,RPG_SKILLS,MATERIALS,type RpgSkillId} from './rpg-content';
import {allStored,dominated,protection,storageBlocked,stash} from './inventory';
import {BALANCE} from './balance';import {LOOT} from './loot-balance';import {grant,regionFor} from './rpg-world';
export function expectAction(s:State,nonce:number){if(rpg(s).nonce!==nonce||nonce>=COUNTER_CAP)throw Error('操作已執行或角色已變更，請重新查看');}
export const respecCost=(s:State)=>Math.max(100,100+Math.floor(s.level/10)*20);
export function allocateTalent(s:State,id:string,nonce:number){expectAction(s,nonce);const r=rpg(s),t=TALENTS.find(t=>t.id===id);if(!t||(r.talents[id]??0)>=t.max||spentPoints(r)>=talentPoints(s))throw Error('天賦已滿或點數不足');r.talents[id]=(r.talents[id]??0)+1;r.nonce++;}
export function resetTalents(s:State,nonce:number){expectAction(s,nonce);const r=rpg(s);if(!spentPoints(r))throw Error('尚未配置天賦');grant(s,{gold:-respecCost(s)});r.talents={};r.nonce++;}
export function configureSkills(s:State,loadout:RpgSkillId[],strategy:'balanced'|'burst'|'survival',nonce:number){expectAction(s,nonce);if(loadout.length!==3||new Set(loadout).size!==3||!loadout.every(id=>RPG_SKILLS.some(k=>k.id===id))||!['balanced','burst','survival'].includes(strategy))throw Error('請選擇三個不同技能與有效策略');const r=rpg(s);r.loadout=[...loadout];r.strategy=strategy;r.nonce++;}
export function enrichDrop(item:Item,rng:()=>number,kind:'normal'|'shield'|'mage'|'boss'='normal'){
 // Metadata is only attached to a freshly generated item. Raw rolls/ID never change.
 if(item.quality>=2&&rng()<(kind==='boss'?1:kind==='normal'?.16:.4))item.setId=SETS[regionFor(item.level)].id;
 if(item.quality>=2&&rng()<(kind==='boss'?.65:kind==='normal'?.08:.25))item.effectId=EQUIPMENT_EFFECTS[Math.min(5,Math.floor(rng()*6))].id;
 return item;
}
export const dismantleYield=(item:Item)=>({dust:1+item.quality*2,iron:item.quality>=1?item.quality:0,core:0});
export function shouldDismantle(s:State,item:Item){
 const policy=s.rpg?.autoDismantle;if(!policy||policy==='off'||protection(item))return false;
 if(item.quality>(policy==='common'?1:2))return false;
 return s.gear[item.slot]?dominated(item,s.gear[item.slot]):allStored(s).some(i=>i.id!==item.id&&dominated(item,i));
}
export function materialRoom(s:State,reward:{dust:number;iron:number;core:number}){return MATERIALS.every(m=>(s.rpg?.materials[m.id]??0)+reward[m.id]<=m.cap);}
export function autoDismantle(s:State,item:Item){const reward=dismantleYield(item);if(!shouldDismantle(s,item)||!materialRoom(s,reward))return false;grant(s,reward);note(s,'dismantle');return true;}
export function dismantle(s:State,ids:string[],nonce:number,confirmProtected=false){
 expectAction(s,nonce);if(!ids.length||new Set(ids).size!==ids.length)throw Error('請選取不同的未穿戴裝備');
 const items=ids.map(id=>allStored(s).find(i=>i.id===id));
 if(items.some(i=>!i||i.locked||Object.values(s.gear).some(g=>g?.id===i.id)))throw Error('包含鎖定、穿戴或已不存在的裝備，未分解');
 const allowed=['id','slot','quality','name','stats','affixes','level','locked','rolls','cycle','setId','effectId'];
 if(items.some(i=>Object.keys(i!).some(k=>!allowed.includes(k))))throw Error('未知特殊用途裝備不允許分解');
 if(!confirmProtected&&items.some(i=>i!.quality>=3||i!.setId||i!.effectId))throw Error('高品質／套裝／特殊效果裝備需要明確確認');
 const total=items.reduce((a,i)=>{const y=dismantleYield(i!);a.dust+=y.dust;a.iron+=y.iron;return a;},{dust:0,iron:0,core:0});
 grant(s,total);const chosen=new Set(ids);s.bag=s.bag.filter(i=>!chosen.has(i.id));if(s.stash)s.stash=s.stash.filter(i=>!chosen.has(i.id));if(s.pendingLoot&&chosen.has(s.pendingLoot.id))delete s.pendingLoot;
 note(s,'dismantle',ids.length);rpg(s).nonce++;return total;
}
export function craft(s:State,id:string,nonce:number,rng= Math.random){
 expectAction(s,nonce);const recipe=RECIPES.find(r=>r.id===id);if(!recipe||s.level<recipe.level)throw Error('配方尚未解鎖');
 if(storageBlocked(s)||s.deferredLoot||s.bag.length>=LOOT.bagCapacity&&stash(s).length>=LOOT.stashCapacity)throw Error('請先整理背包／暫存空間，未消耗材料');
 const qualityRoll=BALANCE.qualityWeights.slice(0,recipe.quality).reduce((a,b)=>a+b,0)+BALANCE.qualityWeights[recipe.quality]/2;let index=0;
 const item=loot(Math.min(30,s.progress.floor),()=>index++===0?qualityRoll:index===2?(slots.indexOf(recipe.slot)+.5)/slots.length:rng(),s.clears+1);
 item.name=recipe.name;if('setId'in recipe)item.setId=recipe.setId;if('effectId'in recipe)item.effectId=recipe.effectId;
 grant(s,{gold:-recipe.gold,dust:-recipe.dust,iron:-recipe.iron,core:-recipe.core});
 if(s.bag.length<LOOT.bagCapacity)s.bag.push(item);else(s.stash??=[]).push(item);
 if(item.setId)discover(s,'set:'+item.setId);note(s,'craft');rpg(s).nonce++;return item;
}
