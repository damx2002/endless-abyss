import fs from 'node:fs';
import { fresh,loot,stats,power,slots,type State,type Item } from '../src/game';
import { BALANCE as B } from '../src/balance';
import { lootGrowth } from '../src/loot-balance';
import { combatRandom,simulateCombat } from '../src/combat';
import { enemyProfile } from '../src/combat-balance';
const cycles=[1,5,13,20],levels=[30,80,170,250];
function quantile(values:number[],q:number){return +values.sort((a,b)=>a-b)[Math.floor((values.length-1)*q)].toFixed(4);}
function legacy(level:number,cycle:number):State{
 const s={...fresh(),level,clears:cycle-1,floor:30,battle:5,progress:{floor:30,battle:5}};
 const f=Math.min(1,level/170);
 slots.forEach((slot,n)=>s.gear[slot]={id:'legacy-'+n,name:'既有參考裝備',slot,quality:3,level:30,locked:false,affixes:[],stats:{hp:Math.round((n===0?185:183)*f),atk:Math.round((n===0?55:51)*f),def:Math.round((n===0?55:53)*f),crit:.13/6*f,critDmg:.45/6*f}});
 return s;
}
const distributions=[];
for(const cycle of cycles)for(const floor of [5,30])for(const quality of [0,2,3,4]){
 const rng=combatRandom(5700),qroll=B.qualityWeights.slice(0,quality).reduce((a,b)=>a+b,0)+B.qualityWeights[quality]/2;
 const items=Array.from({length:1500},()=>{let first=true;return loot(floor,()=>{if(first){first=false;return qroll;}return rng();},cycle);});
 const attributes=Object.fromEntries((['hp','atk','def','crit','critDmg'] as const).map(k=>[k,{mean:+(items.reduce((a,i)=>a+i.stats[k],0)/items.length).toFixed(4),p10:quantile(items.map(i=>i.stats[k]),.1),p50:quantile(items.map(i=>i.stats[k]),.5),p90:quantile(items.map(i=>i.stats[k]),.9),max:Math.max(...items.map(i=>i.stats[k]))}]));
 const bySlot=slots.map(slot=>{const group=items.filter(i=>i.slot===slot);return {slot,count:group.length,meanPower:Math.round(group.reduce((a,i)=>a+power(i),0)/group.length),meanStats:Object.fromEntries((['hp','atk','def','crit','critDmg'] as const).map(k=>[k,+(group.reduce((a,i)=>a+i.stats[k],0)/group.length).toFixed(4)]))};});
 distributions.push({cycle,floor,quality,samples:items.length,growth:lootGrowth(cycle),meanPower:Math.round(items.reduce((a,i)=>a+power(i),0)/items.length),attributes,bySlot});
}
function bossSummary(s:State){
 const runs=Array.from({length:7},(_,i)=>simulateCombat(stats(s),s.level,enemyProfile(s,'boss'),{seed:100+i}));
 return {seconds:+(runs.reduce((a,r)=>a+r.seconds,0)/runs.length).toFixed(2),wins:runs.filter(r=>r.result==='victory').length,seeds:runs.length};
}
function dropSeconds(s:State){
 // Five-encounter farm composition, actual current combat model. Assumes a win;
 // impossible profiles report unavailable, never a misleading farming ETA.
 const composition=['normal','normal','shield','mage','boss'] as const;
 const runs=composition.map(kind=>simulateCombat(stats(s),s.level,enemyProfile(s,kind),{seed:123}));
 if(runs.some(r=>r.result!=='victory'))return null;
 return +(runs.reduce((a,r)=>a+r.seconds,0)/(4*B.dropRate+1)).toFixed(2);
}
const progression=[];
for(const level of levels)for(const cycle of cycles){
 const s=legacy(level,cycle),old=legacy(level,cycle),rng=combatRandom(435),oldRng=combatRandom(435),snapshots=[];let upgrades=0,first=0,previous=0,oldUpgrades=0;
 for(let drops=0;drops<=5000;drops++){
  if([0,50,200,1000,5000].includes(drops)){
   const sec=dropSeconds(s);snapshots.push({drops,upgrades,newUpgrades:upgrades-previous,hero:stats(s),boss:bossSummary(s),oldRules:{upgrades:oldUpgrades,hero:stats(old),boss:bossSummary(old)},estimatedSecondsPerDrop:sec,estimatedMinutesPerUpgrade:sec&&upgrades>previous?+((sec*(drops-(snapshots.at(-1)?.drops??0))/(upgrades-previous))/60).toFixed(2):null});previous=upgrades;
  }
  if(drops===5000)break;
  const i=loot(30,rng,cycle),prior=s.gear[i.slot];
  // Explicit simulation-only reference strategy; the game never auto-equips by power.
  if(power(i)>power(prior)*1.03){s.gear[i.slot]=i;upgrades++;if(!first)first=drops+1;}
  const oldDrop=loot(30,oldRng,1);if(power(oldDrop)>power(old.gear[oldDrop.slot])*1.03){old.gear[oldDrop.slot]=oldDrop;oldUpgrades++;}
 }
 progression.push({level,cycle,firstUpgradeDrop:first,strategy:'simulation only: >3% same-slot power; manual game comparison required',snapshots});
}
const overlap=[];
for(const cycle of cycles){
 const rng=combatRandom(537),low:Item[]=[],high:Item[]=[];
 for(let i=0;i<1000;i++){low.push(loot(30,rng,1));high.push(loot(30,rng,cycle));}
 overlap.push({cycle,lowCycleLegendaryMax:Math.max(...low.filter(i=>i.quality===4).map(power)),highCycleCommonMax:Math.max(...high.filter(i=>i.quality===0).map(power)),highCycleRareBelowLowCycleLegendary:high.filter(i=>i.quality===2&&power(i)<Math.max(...low.filter(j=>j.quality===4&&j.slot===i.slot).map(power))).length});
}
const report={baseMain:'451eef563b690b35e05cf340d97f5c0d89d53242',samples:distributions.reduce((n,r)=>n+r.samples,0),weightedProgressionDrops:levels.length*cycles.length*5000,notes:['Synthetic legacy budgets, not real player data.','ETA is a snapshot estimate using actual five-encounter composition and unchanged drop chances; excludes pauses, defeats, inventory management and offline throttling.','Low win-rate profiles do not have a valid farming ETA. Power-only equip strategy is illustrative, never gameplay automation.'],distributions,progression,overlap};
fs.mkdirSync('docs/v053',{recursive:true});fs.writeFileSync('docs/v053/loot-simulation.json',JSON.stringify(report,null,2)+'\n');
const html='docs/v053/loot-balance.html';if(fs.existsSync(html))fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace(/\/\* LOOT-BEGIN \*\/[\s\S]*?\/\* LOOT-END \*\//,()=> '/* LOOT-BEGIN */'+JSON.stringify(report)+'/* LOOT-END */'));
const rows=progression.flatMap(p=>p.snapshots.map(r=>({level:p.level,cycle:p.cycle,drops:r.drops,upgrades:r.upgrades,bossSeconds:r.boss.seconds,bossWins:r.boss.wins,oldRulesBossSeconds:r.oldRules.boss.seconds,oldRulesUpgrades:r.oldRules.upgrades,atk:r.hero.atk,hp:r.hero.hp,def:r.hero.def,crit:r.hero.crit,critDmg:r.hero.critDmg,minutesPerUpgrade:r.estimatedMinutesPerUpgrade})));
const fields=Object.keys(rows[0]) as (keyof typeof rows[number])[];fs.writeFileSync('docs/v053/progression.csv','\uFEFF'+[fields.join(','),...rows.map(r=>fields.map(k=>r[k]??'').join(','))].join('\n')+'\n');
console.table(rows.filter(r=>r.level===170&&r.cycle===13));console.table(overlap);
