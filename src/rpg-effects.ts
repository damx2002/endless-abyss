import type {State,Stats} from './game';
import type {RpgSkillId} from './rpg-content';
export interface BattleEffects {dance:number;breakPower:number;magic:number;chase:number;cooldown:number;ward:number;heal:number;leech:number;shred:number;ignite:boolean;execute:number;reduction:number;loadout:RpgSkillId[];strategy:'balanced'|'burst'|'survival'}
export function setCounts(s:State){const result:Record<string,number>={};for(const i of Object.values(s.gear))if(i.setId)result[i.setId]=(result[i.setId]??0)+1;return result;}
export function battleEffects(s:State):BattleEffects {
 const t=s.rpg?.talents??{},sets=setCounts(s),effects:Record<string,number>={};for(const i of Object.values(s.gear))if(i.effectId)effects[i.effectId]=(effects[i.effectId]??0)+1;
 return {dance:(t.rhythm??0)*.03+(sets.blade>=2?.06:0),breakPower:(t.breaker??0)*.12+(sets.blade>=4?.25:0),magic:(t.voltage??0)*.04+(sets.storm>=4?.08:0),chase:(t.surge??0)*.06+(sets.storm>=4?.1:0)+(effects.echo??0)*.04,cooldown:Math.min(.2,(t.tempo??0)*.02),ward:(t.aegis??0)*.05+(sets.guardian>=4?.1:0)+(effects.aegis??0)*.04,heal:(t.recovery??0)*.01+(s.rpg?.buff?.id==='renew'?s.rpg.buff.power:0),leech:Math.min(.06,(effects.leech??0)*.01),shred:Math.min(.1,(effects.sunder??0)*.02)+(s.rpg?.buff?.id==='shred'?s.rpg.buff.power:0),ignite:(effects.ignite??0)>0,execute:Math.min(.18,(effects.execute??0)*.03),reduction:sets.guardian>=4?.06:0,loadout:s.rpg?.loadout??['dance','thunder','ward'],strategy:s.rpg?.strategy??'balanced'};
}
export function applyCharacterEffects(s:State,v:Stats){
 const t=s.rpg?.talents??{},sets=setCounts(s),b=s.rpg?.buff;
 const attack=(t.edge??0)*.02+(sets.blade>=4?.03:0)+(b?.id==='attack'?b.power:0),health=(t.vitality??0)*.03+(sets.guardian>=2?.06:0),defense=(t.bastion??0)*.03+(b?.id==='guard'?b.power:0);
 if(attack)v.atk=+(v.atk*(1+attack)).toFixed(4);if(health)v.hp=+(v.hp*(1+health)).toFixed(4);if(defense)v.def=+(v.def*(1+defense)).toFixed(4);
 v.crit=Math.min(.75,v.crit+(t.precision??0)*.01+(sets.storm>=2?.02:0)+(b?.id==='focus'?b.power:0));v.critDmg+=(t.focus??0)*.04;return v;
}
