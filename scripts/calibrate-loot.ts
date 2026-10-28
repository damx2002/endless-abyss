// Pre-implementation calibration, reproducible from first-cycle generation.
import fs from 'node:fs';
import {loot,emptyStats,stats,fresh,power,slots,type State,type Item} from '../src/game';
import {combatRandom,simulateCombat} from '../src/combat';
import {enemyProfile} from '../src/combat-balance';
const models=[{name:'gentle',log:.22,root:.025},{name:'moderate',log:.30,root:.04},{name:'steep',log:.40,root:.05}];
const rows=[];
for(const model of models)for(const cycle of [1,5,13,20]){
 const multiplier=1+model.log*Math.log2(cycle)+model.root*Math.sqrt(cycle-1),rng=combatRandom(325);
 const s:State={...fresh(),level:170,clears:cycle-1,floor:30,battle:5,progress:{floor:30,battle:5}};
 // Six explicit legacy budgets total HP1100/ATK310/DEF320/crit.13/critDmg.45.
 slots.forEach((slot,n)=>s.gear[slot]={id:'legacy-'+n,name:'既有參考裝備',slot,quality:3,level:30,affixes:[],stats:{hp:n===0?185:183,atk:n===0?55:51,def:n===0?55:53,crit:.13/6,critDmg:.45/6}});
 const original=structuredClone(s);let upgrades=0,first=0;const values:number[]=[];
 const enemy=enemyProfile(s,'boss');const before=simulateCombat(stats(s),170,enemy,{seed:123});
 for(let n=1;n<=6000;n++){
  const i=loot(30,rng);for(const k of ['hp','atk','def'] as const)i.stats[k]=Math.round(i.stats[k]*multiplier);
  for(const k of ['crit','critDmg'] as const)i.stats[k]=Math.round(i.stats[k]*(1+.12*(1-1/Math.sqrt(cycle)))*10000)/10000;
  values.push(power(i));
  if(power(i)>power(s.gear[i.slot])*1.03){s.gear[i.slot]=i;upgrades++;if(!first)first=n;}
 }
 const after=simulateCombat(stats(s),170,enemy,{seed:123});values.sort((a,b)=>a-b);
 rows.push({model:model.name,cycle,multiplier:+multiplier.toFixed(3),drops:values.length,meanPower:Math.round(values.reduce((a,b)=>a+b,0)/values.length),p10:values[600],p90:values[5400],firstUpgradeDrop:first,referenceUpgrades:upgrades,before:stats(original),after:stats(s),bossBefore:before.seconds,bossAfter:after.seconds,bossWin:after.result});
}
fs.mkdirSync('docs/v053',{recursive:true});fs.writeFileSync('docs/v053/calibration.json',JSON.stringify(rows,null,2)+'\n');console.table(rows.map(({model,cycle,multiplier,meanPower,firstUpgradeDrop,referenceUpgrades,bossBefore,bossAfter})=>({model,cycle,multiplier,meanPower,firstUpgradeDrop,referenceUpgrades,bossBefore,bossAfter})));
