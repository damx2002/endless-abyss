import type {EnemyTrait} from './rpg-content';
import {BALANCE} from "./balance";
// World scaling is independent of the player's level/equipment: old floors stay farmable.
export const COMBAT = {
  tickMs: 20,
  armorBase: 90,
  armorAttackFactor: .55,
  minDamageFraction: .18,
  worldFloor: .06,
  worldCycle: 1.22,
  attackCycle: 1.12,
  attackSoftCycle: 13,
  attackLateCycle: .7,
  enemyHP: 35,
  enemyAttack: 8,
  enemyArmor: 2.8,
  eliteHP: 4.8,
  mageHP: 5.3,
  bossHP: 18,
  eliteAttack: 1.12,
  bossAttack: 1.35,
  enemyInterval: 1300,
  bossInterval: 1700,
  bossPhaseAt: .55,
  bossWard: .12,
  eliteWard: .28,
  heroInterval: BALANCE.heroInterval*1000,
  basicWindup: 100,
  dance: { unlock: 6, cooldown: 7200, initial: 1800, hitGap: 210, multiplier: .58, rankBonus: .055, shieldMultiplier: 2.5 },
  thunder: { unlock: 18, cooldown: 9000, initial: 3400, windup: 450, multiplier: 1.9, rankBonus: .14, chase: .5 },
  ward: { unlock: 30, cooldown: 12500, duration: 4200, fraction: .18, rankBonus: .015 },
  pierce: {unlock:10,cooldown:8200,initial:2400,multiplier:1.25,rankBonus:.07,windup:220},
  ember: {unlock:22,cooldown:10500,initial:3000,multiplier:.8,rankBonus:.06,windup:350},
  renew: {unlock:35,cooldown:15000,initial:0,multiplier:.8,rankBonus:.04,windup:180},
  rankEvery: 40,
  maxRank: 10,
} as const;
export type EnemyKind = "normal" | "shield" | "mage" | "boss";
export interface EnemyProfile {
  kind: EnemyKind; boss: boolean; name: string; hp: number; atk: number; def: number; shield: number;
  wardRegen: boolean; echo: boolean;
  id?:string; region?:number; trait?:EnemyTrait; mechanic?:"aegis"|"mirror"|"eclipse"; trial?:"aegis"|"tempest"|"famine";
}
export function enemyProfile(s: {floor:number;battle:number;clears:number}, force?: EnemyKind): EnemyProfile {
  const boss = s.floor % 10 === 0 && s.battle === 5;
  const kind = force ?? (boss ? "boss" : s.battle === 3 && (s.floor >= 4 || s.clears >= 1) ? "shield" : s.battle === 4 && (s.floor >= 7 || s.clears >= 2) ? "mage" : "normal");
  const world = (1 + (s.floor - 1) * COMBAT.worldFloor) * Math.pow(1 + s.clears, COMBAT.worldCycle);
  const hp = Math.round(COMBAT.enemyHP * world * ({normal:1,shield:COMBAT.eliteHP,mage:COMBAT.mageHP,boss:COMBAT.bossHP}[kind]));
  const names = ["洞窟史萊姆", "迷途骷髏", "深淵蝙蝠", "腐化守衛"];
  return {wardRegen:s.clears>=4&&kind==="shield",echo:s.clears>=12&&(kind==="mage"||kind==="boss"),kind,boss:kind==="boss",name:kind==="boss" ? ["骸骨君王","深淵監視者","永夜魔王"][Math.max(0,Math.floor(s.floor/10)-1)] || "骸骨君王" : kind==="shield" ? "符鎧精英 · 骸骨衛士" : kind==="mage" ? "咒術精英 · 星骸術士" : names[(s.floor+s.battle)%4],hp,atk:Math.round(COMBAT.enemyAttack * (1 + (s.floor - 1) * COMBAT.worldFloor) * Math.pow(Math.min(1+s.clears,COMBAT.attackSoftCycle),COMBAT.attackCycle)*Math.pow(Math.max(1,(1+s.clears)/COMBAT.attackSoftCycle),COMBAT.attackLateCycle) * (kind==="boss"?COMBAT.bossAttack:kind!=="normal"?COMBAT.eliteAttack:1)),def:Math.round(COMBAT.enemyArmor*(1+s.clears)**.85*(1+s.floor*.035)),shield:kind==="shield"?Math.round(hp*COMBAT.eliteWard):0};
}
