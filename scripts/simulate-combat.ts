import fs from "node:fs";
import {stats,fresh,emptyStats,type State} from "../src/game";
import {enemyProfile,type EnemyKind} from "../src/combat-balance";
import {simulateCombat} from "../src/combat";
export function fixture(level:number,cycle:number,gear:"weak"|"standard"|"strong") {
 const s:State={...fresh(),level,clears:cycle-1,floor:30,battle:5,progress:{floor:30,battle:5}};
 const factor={weak:.25,standard:1,strong:1.65}[gear];
 // Explicit synthetic gear budgets, not real-player saves or implicit level scaling.
 const budget=Math.min(1,level/170)*factor;
 s.gear.武器={id:"simulation-only",name:"模擬裝備總加成",slot:"武器",quality:4,level:30,affixes:[],stats:{...emptyStats(),atk:Math.round(310*budget),hp:Math.round(1100*budget),def:Math.round(320*budget),crit:.13*budget,critDmg:.45*budget}};
 return s;
}
const rows=[];
for(const level of [1,30,80,170,250])for(const cycle of [1,5,13,20])for(const gear of ["weak","standard","strong"] as const)for(const floor of [10,30])for(const kind of ["normal","shield","mage","boss"] as EnemyKind[]){
 const s=fixture(level,cycle,gear);s.floor=floor;s.progress.floor=floor;
 const hero=stats(s),enemy=enemyProfile(s,kind);
 const runs=Array.from({length:7},(_,i)=>simulateCombat(hero,level,enemy,{seed:100+i}));
 const wins=runs.filter(r=>r.result==="victory");
 const oldScale=1+(floor-1)*.16+(cycle-1)*.35,oldHP=Math.round((kind==="boss"?240:65)*oldScale),oldAtk=Math.round((kind==="boss"?18:8)*oldScale),oldDef=Math.round(floor*.7);
 rows.push({level,cycle,gear,floor,kind,hero,enemy,old:{hp:oldHP,atk:oldAtk,damageTaken:Math.max(1,oldAtk-hero.def),seconds:Math.ceil(oldHP/Math.max(1,hero.atk-oldDef))*.85},winRate:wins.length/runs.length,seconds:Math.round(runs.reduce((a,r)=>a+r.seconds,0)/runs.length*100)/100,incoming:Math.round(runs.reduce((a,r)=>a+r.incoming,0)/runs.length)});
}
fs.writeFileSync('docs/v052/simulation.json',JSON.stringify(rows,null,2)+'\n');
console.table(rows.filter(r=>r.gear==='standard'&&r.floor===30&&[[1,1],[30,1],[80,5],[170,13],[250,20]].some(([l,c])=>r.level===l&&r.cycle===c)).map(r=>({level:r.level,cycle:r.cycle,kind:r.kind,seconds:r.seconds,winRate:r.winRate})));
// Sustained campaigns carry HP and all cooldowns across encounters; no demo refill.
const campaigns=[];
const {Combat,combatRandom}=await import('../src/combat');
for(const [level,cycle] of [[30,1],[80,5],[170,13],[250,20]])for(const gear of ['weak','standard','strong'] as const){
 const attempts=[];
 for(let seed=500;seed<507;seed++){
  const s=fixture(level,cycle,gear),hero=stats(s),combat=new Combat(hero,level,combatRandom(seed));let victories=0;
  for(let floor=1;floor<=30;floor++){
   for(let battle=1;battle<=5;battle++){
    combat.start(enemyProfile({floor,battle,clears:cycle-1}));const began=combat.now;
    while(combat.result==='fighting'&&combat.now-began<120000)combat.advance(100);
    if(combat.result!=='victory')break;
    victories++;combat.heroHP=Math.min(hero.hp,combat.heroHP+Math.round(hero.hp*.12));
   }
   if(combat.result!=='victory')break;
  }
  attempts.push({victories,seconds:combat.now/1000,heroHP:combat.heroHP});
 }
 campaigns.push({level,cycle,gear,complete:attempts.filter(r=>r.victories===150).length,total:attempts.length,attempts});
}
fs.writeFileSync('docs/v052/campaigns.json',JSON.stringify(campaigns,null,2)+'\n');
console.table(campaigns.map(r=>({level:r.level,cycle:r.cycle,gear:r.gear,completed:`${r.complete}/${r.total}`,minWins:Math.min(...r.attempts.map(a=>a.victories))})));
const exportRows=rows.map(r=>({level:r.level,cycle:r.cycle,gear:r.gear,floor:r.floor,kind:r.kind,winRate:r.winRate,seconds:r.seconds,incoming:r.incoming,heroHP:r.hero.hp,heroAttack:r.hero.atk,heroDefense:r.hero.def,enemyHP:r.enemy.hp,enemyAttack:r.enemy.atk,enemyDefense:r.enemy.def,oldHP:r.old.hp,oldAttack:r.old.atk,oldDamageTaken:r.old.damageTaken,oldNoCritTTK:Math.round(r.old.seconds*100)/100}));
const csvFields=Object.keys(exportRows[0]) as (keyof typeof exportRows[number])[];
const csv=[csvFields.join(','),...exportRows.map(r=>csvFields.map(k=>r[k]).join(','))].join('\n');
fs.writeFileSync('docs/v052/simulation.csv','\uFEFF'+csv+'\n');
if(fs.existsSync('docs/v052/balance.html')) {
 const html=fs.readFileSync('docs/v052/balance.html','utf8').replace(/\/\* MATRIX-BEGIN \*\/[\s\S]*?\/\* MATRIX-END \*\//,'/* MATRIX-BEGIN */'+JSON.stringify(rows)+'/* MATRIX-END */');
 fs.writeFileSync('docs/v052/balance.html',html);
}

if(campaigns.find(r=>r.level===170&&r.cycle===13&&r.gear==='standard')?.complete!==7)throw Error('Legacy cycle-13 sustained progression regression');
