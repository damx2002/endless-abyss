import type {State} from './game';
import {addXp} from './game';
import {enemyProfile,type EnemyProfile} from './combat-balance';
import {REGIONS,ENEMIES,BOSSES,EXPLORATION_EVENTS,TRIALS,MATERIALS,type TrialId,type EventChoice} from './rpg-content';
import {rpg,note,discover,COUNTER_CAP} from './rpg-state';
export const worldRewardGold=(s:State,base:number)=>Math.round(base*(1+(s.rpg?.buff?.id==='fortune'?s.rpg.buff.power:0)));
export const regionFor=(floor:number)=>Math.min(2,Math.max(0,Math.floor((floor-1)/10)));
export const encounterFloor=(s:State)=>TRIALS.find(t=>t.id===s.rpg?.trial?.id)?.floor??s.floor;
export const frontier=(s:State)=>s.clears>0?30:s.progress.floor;
export function worldProfile(s:State):EnemyProfile {
 const trial=s.rpg?.trial,t=TRIALS.find(t=>t.id===trial?.id),floor=t?.floor??s.floor;
 const p=enemyProfile({...s,floor,battle:t?3:s.battle},t?(t.id==='tempest'?'mage':trial!.wave===2?'mage':'shield'):undefined);
 const region=regionFor(floor),boss=BOSSES[region];
 if(p.boss)return {...p,atk:Math.round(p.atk*(s.rpg?.buff?.id==='danger'?1+s.rpg.buff.power:1)),id:boss.id,region,name:boss.name,mechanic:boss.mechanic,echo:region===1||p.echo};
 const candidates=ENEMIES.filter(e=>e.region===region&&e.kind===p.kind);
 const e=candidates[(floor+s.battle+(trial?.wave??0))%candidates.length];
 const danger=s.rpg?.buff?.id==='danger'?1+s.rpg.buff.power:1;
 return {...p,name:e.name,id:e.id,region,trait:e.trait,echo:p.echo||e.trait==='echo',wardRegen:p.wardRegen||e.trait==='regen',atk:Math.round(p.atk*danger*(t?.id==='tempest'?1.08:1)),shield:p.shield+(e.trait==='barrier'?Math.round(p.hp*.12):0)+(t?.id==='aegis'?Math.round(p.hp*.15):0),...(t?{trial:t.id}: {})};
}
// All resource grants preflight the complete change before writing any balance.
export function grant(s:State,reward:{gold?:number;dust?:number;iron?:number;core?:number}) {
 const r=rpg(s);const gold=s.gold+(reward.gold??0);
 if(!Number.isSafeInteger(gold)||gold<0)throw Error('金幣不足或超過安全範圍');
 for(const m of MATERIALS){const n=r.materials[m.id]+(reward[m.id]??0);if(!Number.isSafeInteger(n)||n<0||n>m.cap)throw Error(`${m.name}不足或容量已滿`);}
 s.gold=gold;for(const m of MATERIALS)r.materials[m.id]+=reward[m.id]??0;
}
export function chooseEvent(s:State,serial:number,choice:0|1) {
 const r=rpg(s),pending=r.pendingEvent;
 if(!pending||pending.serial!==serial||serial<=r.resolvedEvent)throw Error('事件已結算或已改變');
 const event=EXPLORATION_EVENTS.find(e=>e.id===pending.id)!;
 const selected=event.choices[choice];if(!selected)throw Error('選項無效');
 grant(s,selected);if(selected.xp)addXp(s,selected.xp);
 if(selected.buff)r.buff={id:selected.buff,power:selected.power!,remaining:selected.duration!};
 r.resolvedEvent=serial;delete r.pendingEvent;r.nextEventKill=Math.min(Number.MAX_SAFE_INTEGER,s.kills+5);note(s,'events');discover(s,'event:'+event.id);
 return `${event.name}：${selected.label}`;
}
function canAfford(s:State,c:EventChoice){return s.gold+(c.gold??0)>=0&&MATERIALS.every(m=>rpg(s).materials[m.id]+(c[m.id]??0)>=0&&rpg(s).materials[m.id]+(c[m.id]??0)<=m.cap)&&Number.isSafeInteger(s.gold+(c.gold??0));}
export function tickExploration(s:State,rng:()=>number){
 const r=rpg(s);if(r.buff&&--r.buff.remaining<=0)delete r.buff;
 if(r.pendingEvent&&s.kills>=r.pendingEvent.untilKill){
  const e=EXPLORATION_EVENTS.find(e=>e.id===r.pendingEvent!.id)!,preferred=r.eventPolicy==='bold'?1:0;
  const pick=canAfford(s,e.choices[preferred])?preferred:preferred===1&&canAfford(s,e.choices[0])?0:undefined;
  if(pick!==undefined)chooseEvent(s,r.pendingEvent.serial,pick as 0|1);
  else {r.resolvedEvent=r.pendingEvent.serial;delete r.pendingEvent;r.nextEventKill=s.kills+5;} // Full balances never block idling.
 }
 if(!r.pendingEvent&&s.kills>=r.nextEventKill&&r.eventSerial<COUNTER_CAP){
  const e=EXPLORATION_EVENTS[Math.min(EXPLORATION_EVENTS.length-1,Math.floor(rng()*EXPLORATION_EVENTS.length))];
  r.pendingEvent={id:e.id,serial:++r.eventSerial,untilKill:Math.min(Number.MAX_SAFE_INTEGER,s.kills+2)};
 }
}
export function beginTrial(s:State,id:TrialId){const t=TRIALS.find(t=>t.id===id),r=rpg(s);if(!t||frontier(s)<t.unlock)throw Error('此試煉尚未解鎖');if(r.trial)throw Error('請先完成或退出目前試煉');if(r.trialSerial>=COUNTER_CAP)throw Error('試煉序號已達上限');r.trial={id,wave:0,serial:++r.trialSerial};}
export function abandonTrial(s:State){const r=rpg(s);if(!r.trial)return false;delete r.trial;return true;}
// Called once by the same authoritative win() that handles ordinary encounters.
export function worldVictory(s:State,m:EnemyProfile,rng:()=>number){
 const r=rpg(s);note(s,'kills');if(m.kind!=='normal')note(s,'elite');if(m.boss)note(s,'boss');if(m.id)discover(s,'enemy:'+m.id);
 // Saturated material storage keeps existing values; combat must not stop at cap.
 r.materials.dust=Math.min(MATERIALS[0].cap,r.materials.dust+1+(m.boss?3:0));
 if(m.kind!=='normal')r.materials.iron=Math.min(MATERIALS[1].cap,r.materials.iron+(m.boss?3:1));
 if(m.boss)r.materials.core=Math.min(MATERIALS[2].cap,r.materials.core+1);
 tickExploration(s,rng);
 if(!r.trial)return false;
 if(r.trial.wave<2){r.trial.wave++;return true;}
 const t=TRIALS.find(t=>t.id===r.trial!.id)!,first=!r.firstTrials.includes(t.id);
 r.materials.core=Math.min(MATERIALS[2].cap,r.materials.core+(first?t.firstCore:t.replayCore));
 if(first)r.firstTrials.push(t.id);r.trials[t.id]=Math.min(COUNTER_CAP,r.trials[t.id]+1);note(s,'trial');delete r.trial;return true;
}
