import fs from 'node:fs';
import assert from 'node:assert/strict';
import {FORGE,forgeCost} from '../src/forge';
import {fresh,stats,monster,emptyStats,slots,type State,type Stats} from '../src/game';
import {simulateCombat} from '../src/combat';
import {enemyProfile,type EnemyKind} from '../src/combat-balance';
import {BALANCE} from '../src/balance';
// Calibration precedes implementation. No player saves or gameplay tuning modified.
export const proposal={bonusPerLevel:.02,maxLevel:10,baseCost:120,costGrowth:2.5};
const cost=(level:number)=>Math.round(proposal.baseCost*proposal.costGrowth**level);
function fixture(level:number,cycle:number,strength:'weak'|'standard'|'strong') {
 const s:State={...fresh(),level,clears:cycle-1,floor:30,battle:5,progress:{floor:30,battle:5},gold:0};
 const scale=Math.min(1,level/170)*({weak:.25,standard:1,strong:1.65}[strength]);
 slots.forEach((slot,n)=>s.gear[slot]={id:`simulation-${n}`,name:'合成參考裝備（非玩家資料）',slot,quality:3,level:30,affixes:[],stats:{hp:Math.round((n===0?185:183)*scale),atk:Math.round((n===0?55:51)*scale),def:Math.round((n===0?55:53)*scale),crit:.13/6*scale,critDmg:.45/6*scale}});
 return s;
}
function proposedStats(s:State,forge:number):Stats {
 const result=stats(s);
 for(const item of Object.values(s.gear))for(const key of ['hp','atk','def'] as const)result[key]+=item.stats[key]*proposal.bonusPerLevel*forge;
 return result;
}
const rows=[];
for(const level of [1,30,80,170,250])for(const cycle of [1,5,13,20])for(const strength of ['weak','standard','strong'] as const)for(const forge of [0,1,5,10]){
 const state=fixture(level,cycle,strength),candidate=proposedStats(state,forge);
 state.forge=Object.fromEntries(slots.map(slot=>[slot,forge]));const hero=stats(state);
 for(const key of Object.keys(hero) as (keyof Stats)[])assert.ok(Math.abs(hero[key]-candidate[key])<.000001);
 const battles=Object.fromEntries((['normal','shield','mage','boss'] as EnemyKind[]).map(kind=>{
  const runs=Array.from({length:7},(_,n)=>simulateCombat(hero,level,enemyProfile(state,kind),{seed:100+n}));
  return [kind,{seconds:+(runs.reduce((a,r)=>a+r.seconds,0)/runs.length).toFixed(2),winRate:runs.filter(r=>r.result==='victory').length/runs.length,incoming:Math.round(runs.reduce((a,r)=>a+r.incoming,0)/runs.length)}];
 }));
 // Simulated five-encounter composition and original drops. Sale ETA explicitly
 // assumes only common/good sold; ignores idle storage blocks, travel and defeats.
 const composition=[1,2,3,4,5].map(battle=>{const target={...state,battle};const fight=simulateCombat(hero,level,monster(target),{seed:123});return {fight,reward:monster(target)};});
 const soldPerDrop=BALANCE.qualityWeights[0]*10+BALANCE.qualityWeights[1]*20;
 const expectedGold=composition.reduce((n,r)=>n+r.reward.gold+(r.reward.boss?1:BALANCE.dropRate)*soldPerDrop,0);
 const duration=composition.reduce((n,r)=>n+r.fight.seconds,0);
 const safe=composition.every(r=>r.fight.result==='victory');
 const goldPerHour=safe?Math.round(expectedGold/duration*3600):null;
 rows.push({level,cycle,strength,forge,hero,battles,goldPerHour,firstUpgradeMinutes:goldPerHour?+(cost(0)/goldPerHour*60).toFixed(2):null});
}
const costs=Array.from({length:10},(_,level)=>({from:level,to:level+1,gold:cost(level),cumulative:Array.from({length:level+1},(_,n)=>cost(n)).reduce((a,b)=>a+b,0)}));
const budgets=[0,120,1000,10000,98765,1000000].map(gold=>{let remaining=gold;const levels=slots.map(()=>0);let upgrades=0;while(true){const next=levels.findIndex(n=>n<10&&cost(n)<=remaining);if(next<0)break;remaining-=cost(levels[next]++);upgrades++;}return {gold,upgrades,levels,remaining};});
assert.deepEqual({...FORGE},{maxLevel:10,bonusPerLevel:.02,baseCost:120,costGrowth:2.5});
for(let n=0;n<10;n++)assert.equal(cost(n),forgeCost(n));
const intro=fixture(1,1,'standard');intro.floor=1;intro.battle=1;intro.progress={floor:1,battle:1};
const introFight=simulateCombat(stats(intro),1,monster(intro),{seed:123});
const introductoryIncome={floor:1,level:1,cycle:1,goldPerKill:monster(intro).gold,normalFightSeconds:introFight.seconds,firstUpgradeKills:Math.ceil(cost(0)/monster(intro).gold),notes:'Optimistic fresh-HP timing; selling drops helps, early equipment required for forging.'};
const report={introductoryIncome,base:'bd735ea2419761e4b2b3338045719cb6d8634685',phase:'actual implementation parity verified against pre-implementation proposal',proposal,costs,allSlotsMaxGold:costs.at(-1)!.cumulative*6,budgets,notes:['Synthetic reference budgets match V0.5.3 six-slot legacy simulation; not real player holdings.','Floor30, seven seeds 100..106, fresh HP/cooldowns for each encounter; defeat times are not clear times.','No changes to baseStats, crit, crit damage, skills, enemy profiles, quality/drop chances.','Gold/hour is an optimistic online five-battle snapshot including only common/good sales; no storage pauses or full campaign sustain.','Low level/high cycle combinations may be impossible before and after forging; no fabricated income ETA.','Costs fixed by slot level only, not character level/cycle. Finite gold cannot universally prevent maxing if an old save already has enough.'],rows};
fs.mkdirSync('docs/v06',{recursive:true});fs.writeFileSync('docs/v06/forge-simulation.json',JSON.stringify(report,null,2)+'\n');
const table=rows.map(r=>({level:r.level,cycle:r.cycle,strength:r.strength,forge:r.forge,atk:r.hero.atk,def:r.hero.def,hp:r.hero.hp,goldPerHour:r.goldPerHour,normalSeconds:r.battles.normal.seconds,normalWinRate:r.battles.normal.winRate,shieldSeconds:r.battles.shield.seconds,shieldWinRate:r.battles.shield.winRate,mageSeconds:r.battles.mage.seconds,mageWinRate:r.battles.mage.winRate,bossSeconds:r.battles.boss.seconds,bossWinRate:r.battles.boss.winRate,totalGold:costs[r.forge-1]?.cumulative*6||0}));
const fields=Object.keys(table[0]) as (keyof typeof table[number])[];fs.writeFileSync('docs/v06/forge-simulation.csv',[fields.join(','),...table.map(r=>fields.map(k=>r[k]??'').join(','))].join('\n')+'\n');
console.table(costs);console.log('All six +10 gold',report.allSlotsMaxGold);
console.table(rows.filter(r=>r.level===170&&r.cycle===13&&r.strength==='standard').map(r=>({forge:r.forge,atk:r.hero.atk,def:r.hero.def,hp:r.hero.hp,boss:r.battles.boss.seconds,win:r.battles.boss.winRate,goldPerHour:r.goldPerHour})));
