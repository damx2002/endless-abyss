import fs from 'node:fs';import assert from 'node:assert/strict';
import {fresh,stats,monster,win,parseSave,slots,power,type State} from '../src/game';import {Combat,combatRandom} from '../src/combat';import {battleEffects} from '../src/rpg-effects';import {allStored,equipStored} from '../src/inventory';import {allocateTalent,craft,dismantle} from '../src/rpg-economy';import {talentPoints,spentPoints} from '../src/rpg-state';import {beginTrial} from '../src/rpg-world';import {claimGoal,goalView} from '../src/rpg-goals';import {forgeQuote,forgeSlot} from '../src/forge';
const reports:any[]=[];
for(const legacy of [false,true]){
 const state=fresh();if(legacy){Object.assign(state,{level:170,gold:98765,clears:12,floor:30,battle:5,progress:{floor:30,battle:5}});for(const [n,slot] of slots.entries())state.gear[slot]={id:'old-'+n,name:'既有裝備'+n,slot,quality:3,level:30,locked:true,affixes:['舊詞綴'],stats:{hp:1100/6,atk:310/6,def:320/6,crit:.13/6,critDmg:.45/6}};}
 // Explicitly upgrade a raw schema3 fixture to prove initial byte-level equipment retention.
 const raw={...state,version:3};delete raw.rpg;const s=parseSave(JSON.stringify(raw)),originalGear=JSON.stringify(s.gear);assert.equal(JSON.stringify(state.gear),originalGear);
 const rng=combatRandom(legacy?73:11),combat=new Combat(stats(s),s.level,combatRandom(legacy?9:1),true,battleEffects(s));let fights=0,losses=0,crafts=0,forged=false,trial=false,craftID='';const trace=[];
 // Historical achievement is explicitly claimed by the simulated player, never granted on migration.
 claimGoal(s,'achievement','level-0',s.rpg!.nonce);
 while(fights<(legacy?85:180)){
  const beforeLevel=s.level,m=monster(s);combat.effects=battleEffects(s);combat.updateHero(stats(s),s.level);combat.start(m);const start=combat.now;
  while(combat.result==='fighting'&&combat.now-start<120000)combat.advance(100);
  if(combat.result!=='victory'){losses++;combat.heroHP=stats(s).hp;if(losses>3)throw Error('journey stalled '+JSON.stringify({legacy,fights,level:s.level,floor:s.floor,battle:s.battle}));continue;}
  win(s,rng);fights++;trace.push({floor:s.floor,battle:s.battle,kind:m.kind,trial:m.trial,seconds:(combat.now-start)/1000,level:s.level});
  const effects=battleEffects(s);combat.heroHP=Math.min(stats(s).hp,combat.heroHP+Math.round(stats(s).hp*(m.trial==='famine'?0:.12+effects.heal)));if(s.level>beforeLevel&&m.trial!=='famine')combat.heroHP=stats(s).hp;
  // A simulated player chooses better ordinary equipment; locked old gear is kept in this legacy scenario.
  if(!legacy)for(const i of [...allStored(s)])if(!s.gear[i.slot]||power(i)>power(s.gear[i.slot]))equipStored(s,i.id);
  const surplus=allStored(s).filter(i=>!i.locked&&i.quality<3&&!i.setId&&!i.effectId&&s.gear[i.slot]);if(surplus.length)dismantle(s,surplus.map(i=>i.id),s.rpg!.nonce);
  if(s.gear.武器&&!forged&&s.gold>=120){forgeSlot(s,'武器',forgeQuote(s,'武器'));forged=true;}
  if(!crafts&&s.gold>=80&&s.rpg!.materials.dust>=6&&s.rpg!.materials.iron>=2){const i=craft(s,'traveler-sword',s.rpg!.nonce,rng);craftID=i.id;crafts++;if(!legacy&&power(i)>power(s.gear.武器))equipStored(s,i.id);}
  while(spentPoints(s.rpg!)<Math.min(3,talentPoints(s)))allocateTalent(s,'edge',s.rpg!.nonce);
  if(!s.rpg!.trial&&!trial&&(s.clears>0||s.progress.floor>=10)){beginTrial(s,'aegis');combat.heroHP=stats(s).hp;trial=true;}
  for(const id of ['first-steps','astral-gate','new-cycle'])if(goalView(s,'milestone',id).ready)claimGoal(s,'milestone',id,s.rpg!.nonce);
  if(crafts&&forged&&s.rpg!.trials.aegis>0&&s.rpg!.milestones.length>=2&&(legacy||s.clears>0))break;
 }
 assert.ok(crafts&&forged&&s.rpg!.trials.aegis>0,'complete connected loop');assert.ok(s.rpg!.metrics.dismantle>0);assert.ok(s.rpg!.milestones.length>=2);assert.ok(s.rpg!.codex.length>0);if(legacy)assert.equal(JSON.stringify(s.gear),originalGear,'legacy gear never replaced or rerolled by the scenario');const copy=parseSave(JSON.stringify(s));assert.deepEqual(copy,s);
 reports.push({character:legacy?'legacy Lv170 cycle13':'fresh level1 cycle1',fights,losses,elapsedCombatSeconds:combat.now/1000,finalLevel:s.level,cycle:s.clears+1,frontier:s.progress,gold:s.gold,materials:s.rpg!.materials,crafts,craftID,forge:s.forge,trialClears:s.rpg!.trials,metrics:s.rpg!.metrics,claimed:s.rpg!.milestones,codex:s.rpg!.codex.length,trace});
}
fs.writeFileSync('docs/v1/gameplay-loops.json',JSON.stringify({notes:['Actual fixed-clock Combat results feed win(), inventory, resource costs, forging, crafting, talent allocation, trial rewards and unique claims.','Player decisions are automated in this simulation, not hidden game auto-equip. Fresh journey equips chosen improvements; legacy journey deliberately retains every old equipped ID/stat.','This deterministic domain playthrough is separate from the real UI recording and Emulator tests.'],reports},null,2)+'\n');console.table(reports.map(({trace,...r})=>r));
