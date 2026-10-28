import type {Item,State,Slot} from './game';
import {power} from './game';
import {canManuallySell,dominated,specialUse,statKeys,type CleanPlan} from './inventory';
export interface CleanupRules {mode:'safe'|'low';highQuality:boolean}
export const cleanupRules = (s:State):CleanupRules => s.cleanup ?? {mode:'safe',highQuality:false};
export function quickPlan(s:State,items:Item[],rules=cleanupRules(s)):CleanPlan {
  const plan:CleanPlan={ids:[],gold:0,counts:[0,0,0,0,0],retained:{}};
  // Opt-in high-quality cleanup still keeps one actual Pareto-frontier candidate
  // per slot in this storage. Equipped items are never in the sale list.
  const keep=new Set<string>();
  if(rules.highQuality){
    const candidates=new Map<Slot,Item>();
    // A monotonically dominating replacement leaves a real Pareto candidate.
    // Linear work even for oversized legacy bags; no score-based deletion.
    for(const item of items.filter(i=>i.quality>=3)){
      const prior=candidates.get(item.slot);
      if(!prior||dominated(prior,item))candidates.set(item.slot,item);
    }
    for(const item of candidates.values())keep.add(item.id);
  }
  for(const i of items){
    let reason:string|undefined;
    if(Object.values(s.gear).some(g=>g?.id===i.id))reason='已穿戴';
    else if(i.locked)reason='已鎖定';
    else if(specialUse(i))reason='特殊用途';
    else if(i.quality>=3){
      if(!rules.highQuality)reason='高品質預設保護';
      else if(!s.gear[i.slot])reason='部位尚未裝備';
      else if(!dominated(i,s.gear[i.slot]))reason='高品質屬性取捨／相同';
      else if(keep.has(i.id))reason='每部位保留候選';
    }else if(rules.mode==='safe'){
      if(!s.gear[i.slot])reason='部位尚未裝備';
      else if(!dominated(i,s.gear[i.slot]))reason='屬性取捨／相同';
    }
    if(reason)plan.retained[reason]=(plan.retained[reason]??0)+1;
    else {plan.ids.push(i.id);plan.gold+=10*(i.quality+1);plan.counts[i.quality]++;}
  }
  return plan;
}
export type ItemGroup='all'|'review'|'cleanable'|'protected';
export function itemReason(s:State,i:Item,cleanable:Set<string>) {
  if(i.locked)return '已鎖定';if(specialUse(i))return '特殊用途保留';
  if(cleanable.has(i.id))return i.quality>=3?'已授權：全面落後':'可清理';
  if(i.quality>=3)return '高品質保護';if(!s.gear[i.slot])return '空部位候選';
  if(statKeys.some(k=>i.stats[k]>s.gear[i.slot]!.stats[k]))return '屬性取捨，點開比較';
  return '屬性相同';
}
export function listItems(s:State,items:Item[],options:{quality:number;slot:Slot|'';group:ItemGroup;sort:'acquired'|'quality'|'level'|'delta'},plan=quickPlan(s,items)) {
  const clean=new Set(plan.ids);
  return items.map((item,index)=>({item,index})).filter(({item:i})=>
    (options.quality<0||i.quality===options.quality)&&(!options.slot||i.slot===options.slot)&&
    (options.group==='all'||options.group==='cleanable'&&clean.has(i.id)||options.group==='protected'&&(!canManuallySell(i)||i.quality>=3)&&!clean.has(i.id)||options.group==='review'&&canManuallySell(i)&&!clean.has(i.id)))
    .sort((a,b)=>(options.sort==='quality'?b.item.quality-a.item.quality:options.sort==='level'?b.item.level-a.item.level:options.sort==='delta'?(power(b.item)-power(s.gear[b.item.slot]))-(power(a.item)-power(s.gear[a.item.slot])):0)||b.index-a.index).map(r=>r.item);
}
