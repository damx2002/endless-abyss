import {ACHIEVEMENTS,BOSSES,CODEX,CONTRACTS,EXPLORATION_EVENTS,MATERIALS,MILESTONES,RPG_SKILLS,TALENTS,TRIALS,type BuffId,type MaterialId,type Metric,type RpgSkillId,type TrialId} from './rpg-content';
import type {State} from './game';
export const COUNTER_CAP=1_000_000_000;
export interface RpgState {
 version:1;originKills:number;materials:Record<MaterialId,number>;talents:Record<string,number>;
 loadout:RpgSkillId[];strategy:'balanced'|'burst'|'survival';eventPolicy:'safe'|'bold';autoDismantle:'off'|'common'|'surplus';
 metrics:Record<Metric,number>;milestones:string[];achievements:string[];contracts:Record<string,number>;codex:string[];
 eventSerial:number;resolvedEvent:number;nextEventKill:number;pendingEvent?:{id:string;serial:number;untilKill:number};
 buff?:{id:BuffId;power:number;remaining:number};trialSerial:number;trial?:{id:TrialId;wave:number;serial:number};trials:Record<TrialId,number>;firstTrials:TrialId[];
 nonce:number;lastOfflineAt:number;playMs:number;
}
export function createRpg(s:Pick<State,'kills'|'savedAt'>):RpgState {
 return {version:1,originKills:s.kills,materials:{dust:0,iron:0,core:0},talents:{},loadout:['dance','thunder','ward'],strategy:'balanced',eventPolicy:'safe',autoDismantle:'off',metrics:{kills:0,elite:0,boss:0,events:0,craft:0,dismantle:0,trial:0,forge:0},milestones:[],achievements:[],contracts:{},codex:[],eventSerial:0,resolvedEvent:0,nextEventKill:Math.min(Number.MAX_SAFE_INTEGER,s.kills+3),trialSerial:0,trials:{aegis:0,tempest:0,famine:0},firstTrials:[],nonce:0,lastOfflineAt:s.savedAt,playMs:0};
}
export const talentPoints=(s:Pick<State,'level'|'rpg'>)=>1+Math.floor((s.level-1)/12)+(s.rpg?.milestones.length??0);
export const spentPoints=(r:RpgState)=>Object.values(r.talents).reduce((a,b)=>a+b,0);
const object=(v:any)=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:any,max=COUNTER_CAP)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
function keys(v:any,allowed:readonly string[],required:readonly string[]=allowed){return object(v)&&Object.keys(v).every(k=>allowed.includes(k))&&required.every(k=>Object.hasOwn(v,k));}
function ids(v:any,allowed:readonly string[]){return Array.isArray(v)&&v.length<=allowed.length&&new Set(v).size===v.length&&v.every(id=>typeof id==='string'&&allowed.includes(id));}
export function validateRpg(value:unknown,s:Pick<State,'level'|'kills'|'rpg'>){
 const r=value as RpgState;const required=Object.keys(createRpg({kills:0,savedAt:0}));
 if(!keys(r,[...required,'pendingEvent','buff','trial'],required)||r.version!==1||!integer(r.originKills,Number.MAX_SAFE_INTEGER)||r.originKills>s.kills)throw Error('遠征資料格式無效');
 if(!keys(r.materials,MATERIALS.map(m=>m.id))||!MATERIALS.every(m=>integer(r.materials[m.id],m.cap)))throw Error('材料資料無效');
 if(!keys(r.metrics,['kills','elite','boss','events','craft','dismantle','trial','forge'])||!Object.values(r.metrics).every(n=>integer(n)))throw Error('遠征計數無效');
 if(!object(r.talents)||!Object.entries(r.talents).every(([id,n])=>TALENTS.some(t=>t.id===id)&&integer(n,3))||spentPoints(r)>talentPoints({...s,rpg:r}))throw Error('天賦點數無效');
 if(!Array.isArray(r.loadout)||r.loadout.length!==3||new Set(r.loadout).size!==3||!r.loadout.every(id=>RPG_SKILLS.some(t=>t.id===id))||!['balanced','burst','survival'].includes(r.strategy)||!['safe','bold'].includes(r.eventPolicy)||!['off','common','surplus'].includes(r.autoDismantle))throw Error('技能／探索設定無效');
 if(!ids(r.milestones,MILESTONES.map(t=>t.id))||!ids(r.achievements,ACHIEVEMENTS.map(t=>t.id))||!ids(r.codex,CODEX.map(t=>t.id))||!ids(r.firstTrials,TRIALS.map(t=>t.id)))throw Error('獎勵／收藏紀錄無效');
 if(!keys(r.contracts,CONTRACTS.map(t=>t.id),[])||!Object.values(r.contracts).every(n=>integer(n,1000000))||!keys(r.trials,TRIALS.map(t=>t.id))||!Object.values(r.trials).every(n=>integer(n)))throw Error('委託／試煉紀錄無效');
 if(![r.eventSerial,r.resolvedEvent,r.trialSerial,r.nonce].every(n=>integer(n))||r.resolvedEvent>r.eventSerial||!integer(r.nextEventKill,Number.MAX_SAFE_INTEGER)||!integer(r.lastOfflineAt,Number.MAX_SAFE_INTEGER)||!integer(r.playMs,1e12))throw Error('遠征序號無效');
 const e=r.pendingEvent;if(e!==undefined&&(!keys(e,['id','serial','untilKill'])||!EXPLORATION_EVENTS.some(x=>x.id===e.id)||!integer(e.serial)||e.serial!==r.eventSerial||e.serial<=r.resolvedEvent||!integer(e.untilKill,Number.MAX_SAFE_INTEGER)))throw Error('探索事件無效');
 const b=r.buff;if(b!==undefined&&(!keys(b,['id','power','remaining'])||!['attack','guard','fortune','danger','focus','renew','shred'].includes(b.id)||!Number.isFinite(b.power)||b.power<0||b.power>.2||!integer(b.remaining,20)||b.remaining<1))throw Error('遠征祝福無效');
 const t=r.trial;if(t!==undefined&&(!keys(t,['id','wave','serial'])||!TRIALS.some(x=>x.id===t.id)||!integer(t.wave,2)||!integer(t.serial)||t.serial!==r.trialSerial))throw Error('試煉進度無效');
}
export function note(s:State,key:Metric,amount=1){if(s.rpg)s.rpg.metrics[key]=Math.min(COUNTER_CAP,s.rpg.metrics[key]+Math.max(0,Math.floor(amount)));}
export function discover(s:State,id:string){const r=s.rpg;if(r&&CODEX.some(t=>t.id===id)&&!r.codex.includes(id))r.codex.push(id);}
export function rpg(s:State){return s.rpg??(s.rpg=createRpg(s));}
