import type {State} from './game';
import {MILESTONES,CONTRACTS,ACHIEVEMENTS,type Metric} from './rpg-content';
import {rpg} from './rpg-state';import {expectAction} from './rpg-economy';import {frontier,grant} from './rpg-world';
export type GoalKind='milestone'|'contract'|'achievement';
export function metricValue(s:State,metric:string){if(metric==='level')return s.level;if(metric==='frontier')return frontier(s);if(metric==='cycles')return s.clears;if(metric==='forgeTotal')return Object.values(s.forge??{}).reduce((a,n)=>a+n,0);if(metric==='kills')return s.kills;return s.rpg?.metrics[metric as Metric]??0;}
export function goalView(s:State,kind:GoalKind,id:string){
 const r=rpg(s),table=kind==='milestone'?MILESTONES:kind==='contract'?CONTRACTS:ACHIEVEMENTS,g=table.find(g=>g.id===id);if(!g)throw Error('目標不存在');
 const claimed=kind==='milestone'?r.milestones.includes(id):kind==='achievement'?r.achievements.includes(id):false;
 const count=kind==='contract'?(r.contracts[id]??0):0,target=g.target*(count+1);
 // Repeat contracts count only work actually performed under V1, never imported old kill totals.
 const value=kind==='contract'?r.metrics[g.metric as Metric]:metricValue(s,g.metric);
 return {...g,kind,claimed,count,value,target,ready:!claimed&&value>=target&&count<1000000};
}
export function claimGoal(s:State,kind:GoalKind,id:string,nonce:number){
 expectAction(s,nonce);const view=goalView(s,kind,id);if(!view.ready)throw Error('條件尚未完成或獎勵已領取');
 const table=kind==='milestone'?MILESTONES:kind==='contract'?CONTRACTS:ACHIEVEMENTS,g=table.find(g=>g.id===id)!;
 grant(s,{gold:g.gold,...('dust'in g?{dust:g.dust,iron:g.iron,core:g.core}:'core'in g?{core:g.core}:{})});
 const r=rpg(s);if(kind==='milestone')r.milestones.push(id);else if(kind==='achievement')r.achievements.push(id);else r.contracts[id]=(r.contracts[id]??0)+1;r.nonce++;
 return view;
}
export function nextGoal(s:State){const next=MILESTONES.map(g=>goalView(s,'milestone',g.id)).find(g=>!g.claimed);return next?`${next.ready?'可領獎':'下一目標'}：${next.name} · ${Math.min(next.value,next.target)}／${next.target}${next.ready?'（遠征目標領取）':''}`:'長期目標：重複試煉、完成委託，打造套裝與星紋共鳴。';}

// Each repeatable contract contributes at most one payment per press. Run
// against the transaction draft, so a full material store cancels the batch.
export function readyGoals(s:State){
 return ([['milestone',MILESTONES],['contract',CONTRACTS],['achievement',ACHIEVEMENTS]] as const)
  .flatMap(([kind,table])=>table.filter(g=>goalView(s,kind,g.id).ready).map(({id})=>({kind,id})));
}
export function claimReady(s:State,nonce:number){
 expectAction(s,nonce);
 const goals=readyGoals(s);
 if(!goals.length)throw Error('沒有可領取的獎勵');
 for(const g of goals)claimGoal(s,g.kind,g.id,rpg(s).nonce);
 return goals.length;
}
