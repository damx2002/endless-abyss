import type {Stats} from "./game";
import {COMBAT as C, type EnemyProfile} from "./combat-balance";
export type Skill = "dance" | "thunder" | "ward";
export type Attack = "basic" | "dance" | "thunder" | "chase" | "strike" | "arcane" | "nova";
export type CombatEvent =
  | {type:"cast";skill:Skill;rank:number}
  | {type:"hit";target:"hero"|"enemy";attack:Attack;damage:number;absorbed:number;crit:boolean;index:number}
  | {type:"warn";attack:"arcane"|"nova";duration:number;echo:boolean}
  | {type:"shield";target:"hero"|"enemy";amount:number}
  | {type:"break";target:"hero"|"enemy"}
  | {type:"phase";phase:2}
  | {type:"victory"|"defeat"};
export function rankFor(level:number,skill:Skill) {
  return level<C[skill].unlock?0:Math.min(C.maxRank,1+Math.floor((level-C[skill].unlock)/C.rankEvery));
}
export function skillCooldown(level:number,skill:Skill) {
  const bonus = skill==="ward"?0:Math.min(.2,Math.max(0,rankFor(level,skill)-1)*.025);
  return Math.round(C[skill].cooldown*(1-bonus));
}
export function mitigatedDamage(attack:number, defense:number, magic=false) {
  const k=C.armorBase + Math.max(0,attack)*C.armorAttackFactor;
  return Math.max(1,Math.round(attack*Math.max(C.minDamageFraction,k/(k+Math.max(0,defense)*(magic?.35:1)))));
}
// Dedicated stream: Phaser texture UUIDs/particles cannot consume combat randomness.
export function combatRandom(seed:number) {
  let value=seed>>>0;
  return ()=>{value=(value+0x6D2B79F5)>>>0;let t=Math.imul(value^(value>>>15),1|value);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
}
interface Pending {at:number;mult:number;attack:Attack;index:number;magic:boolean;shieldMult:number}
export class Combat {
  now=0; heroHP:number; heroShield=0; shieldUntil=0;
  enemy!: EnemyProfile; enemyHP=0; enemyShield=0; phase:1|2=1;
  result:"fighting"|"victory"|"defeat"="fighting";
  ready={dance:C.dance.initial as number,thunder:C.thunder.initial as number,ward:0};
  private carry=0; private nextBasic=C.heroInterval as number; private nextStrike=0; private nextSpell=0; private born=0;
  private casting:{at:number;attack:"arcane"|"nova";mult:number}|null=null;
  private pending:Pending[]=[];
  private regenUsed=false; private echo:{at:number;mult:number;attack:"arcane"|"nova"}|null=null;
  constructor(public hero:Stats,public level:number,private rng:()=>number=combatRandom(1),public skills=true) {this.heroHP=hero.hp;}
  start(enemy:EnemyProfile) {
    this.enemy={...enemy};this.enemyHP=enemy.hp;this.enemyShield=enemy.shield;this.phase=1;this.result="fighting";
    this.born=this.now;this.pending=[];this.casting=null;this.regenUsed=false;this.echo=null;
    this.nextBasic=Math.max(this.nextBasic,this.now+300);
    this.nextStrike=this.now+(enemy.boss?C.bossInterval:C.enemyInterval);
    this.nextSpell=this.now+(enemy.boss?3600:enemy.kind==="mage"?1600:Infinity);
  }
  updateHero(stats:Stats,level:number) {this.hero={...stats};this.level=level;this.heroHP=Math.min(this.heroHP,stats.hp);}
  rest(ms:number) {this.now+=ms;this.heroShield=0;this.carry=0;}
  cooldown(skill:Skill) {return Math.max(0,this.ready[skill]-this.now);}
  get pendingCount(){return this.pending.length+(this.casting?1:0)+(this.echo?1:0);}
  advance(ms:number):CombatEvent[] {
    if(!Number.isFinite(ms)||ms<0)throw Error("invalid-combat-delta");
    const events:CombatEvent[]=[];
    this.carry+=ms;
    // Fixed simulation clock, unrelated to tween completion, renderer FPS or visuals.
    while(this.carry>=C.tickMs&&this.result==="fighting") {
      this.carry-=C.tickMs;this.now+=C.tickMs;this.tick(events);
    }
    if(this.result!=="fighting")this.carry=0;
    return events;
  }
  private tick(events:CombatEvent[]) {
    if(this.heroShield>0&&this.now>=this.shieldUntil){this.heroShield=0;events.push({type:"break",target:"hero"});}
    if(this.skills&&rankFor(this.level,"ward")>0&&this.now>=this.ready.ward&&this.heroShield===0&&
      (this.heroHP<this.hero.hp*.6 || (this.enemy.kind!=="normal"&&this.now-this.born>=1000&&(this.casting!==null||this.heroHP<this.hero.hp*.88)))) {
      const rank=rankFor(this.level,"ward");this.heroShield=Math.round(this.hero.hp*(C.ward.fraction+(rank-1)*C.ward.rankBonus));
      this.shieldUntil=this.now+C.ward.duration;this.ready.ward=this.now+skillCooldown(this.level,"ward");
      events.push({type:"cast",skill:"ward",rank},{type:"shield",target:"hero",amount:this.heroShield});
    }
    if(this.skills&&rankFor(this.level,"dance")>0&&this.now>=this.ready.dance&&this.pending.length===0) {
      const rank=rankFor(this.level,"dance");this.ready.dance=this.now+skillCooldown(this.level,"dance");
      events.push({type:"cast",skill:"dance",rank});
      for(let i=0;i<3;i++)this.pending.push({at:this.now+100+i*C.dance.hitGap,mult:C.dance.multiplier+(rank-1)*C.dance.rankBonus,attack:"dance",index:i+1,magic:false,shieldMult:C.dance.shieldMultiplier});
    } else if(this.skills&&rankFor(this.level,"thunder")>0&&this.now>=this.ready.thunder&&this.pending.length===0) {
      const rank=rankFor(this.level,"thunder");this.ready.thunder=this.now+skillCooldown(this.level,"thunder");
      events.push({type:"cast",skill:"thunder",rank});
      this.pending.push({at:this.now+C.thunder.windup,mult:C.thunder.multiplier+(rank-1)*C.thunder.rankBonus,attack:"thunder",index:1,magic:true,shieldMult:1});
    }
    if(this.now>=this.nextBasic&&this.pending.length===0) {
      this.nextBasic=this.now+C.heroInterval;
      this.pending.push({at:this.now+C.basicWindup,mult:1,attack:"basic",index:1,magic:false,shieldMult:1});
    }
    const due=this.pending.filter(p=>p.at<=this.now);this.pending=this.pending.filter(p=>p.at>this.now);
    for(const p of due) {
      const crit=this.rng()<this.hero.crit;
      const raw=mitigatedDamage(this.hero.atk*p.mult*(crit?this.hero.critDmg:1),this.enemy.def,p.magic);
      const blocked=Math.min(this.enemyShield,Math.round(raw*p.shieldMult));
      const wasShielded=this.enemyShield>0;
      this.enemyShield=Math.max(0,this.enemyShield-blocked);
      // Extra break power erodes the ward only; it never becomes phantom health damage.
      const damage=Math.max(0,raw-Math.min(raw,Math.ceil(blocked/p.shieldMult)));
      this.enemyHP=Math.max(0,this.enemyHP-damage);
      events.push({type:"hit",target:"enemy",attack:p.attack,damage,absorbed:blocked,crit,index:p.index});
      if(wasShielded&&this.enemyShield===0)events.push({type:"break",target:"enemy"});
      if(p.attack==="thunder"&&crit)this.pending.push({at:this.now+260,mult:C.thunder.chase,attack:"chase",index:2,magic:true,shieldMult:1});
      if(this.enemyHP<=0){this.result="victory";this.pending=[];this.casting=null;this.echo=null;events.push({type:"victory"});return;}
    }
    if(this.enemy.wardRegen&&!this.regenUsed&&this.enemyHP<=this.enemy.hp*.5) {
      this.regenUsed=true;this.enemyShield+=Math.round(this.enemy.hp*.12);
      events.push({type:"shield",target:"enemy",amount:this.enemyShield});
    }
    if(this.echo&&this.now>=this.echo.at) {
      const echo=this.echo;this.echo=null;this.enemyHit(echo.mult,echo.attack,events,2);
      if(this.result!=="fighting")return;
    }
    if(this.enemy.boss&&this.phase===1&&this.enemyHP<=this.enemy.hp*C.bossPhaseAt) {
      this.phase=2;this.enemyShield+=Math.round(this.enemy.hp*C.bossWard);
      events.push({type:"phase",phase:2},{type:"shield",target:"enemy",amount:this.enemyShield});
      this.nextSpell=Math.min(this.nextSpell,this.now+300);
    }
    if(this.casting&&this.now>=this.casting.at) {
      const cast=this.casting;this.casting=null;
      this.enemyHit(cast.mult,cast.attack,events);
      if(this.enemy.echo&&this.result==="fighting")this.echo={at:this.now+360,mult:cast.mult*.3,attack:cast.attack};
      this.nextSpell=this.now+(this.phase===2?4400:6500);
      this.nextStrike=this.now+900;
    }
    if(this.result!=="fighting")return;
    if(!this.casting&&this.now>=this.nextSpell) {
      const attack=this.phase===2?"nova":"arcane",duration=this.enemy.boss?1800:1250;
      this.casting={at:this.now+duration,attack,mult:this.phase===2?1.8:1.45};
      events.push({type:"warn",attack,duration,echo:this.enemy.echo});
    }
    if(!this.casting&&this.now>=this.nextStrike) {
      this.enemyHit(this.phase===2?1.12:1,"strike",events);
      this.nextStrike=this.now+(this.enemy.boss?C.bossInterval:C.enemyInterval);
    }
  }
  private enemyHit(mult:number,attack:"strike"|"arcane"|"nova",events:CombatEvent[],index=1) {
    const raw=mitigatedDamage(this.enemy.atk*mult,this.hero.def,attack!=="strike");
    const absorbed=Math.min(this.heroShield,raw);this.heroShield-=absorbed;
    const damage=raw-absorbed;this.heroHP=Math.max(0,this.heroHP-damage);
    events.push({type:"hit",target:"hero",attack,damage,absorbed,crit:false,index});
    if(this.heroHP<=0){this.result="defeat";this.pending=[];this.casting=null;this.echo=null;events.push({type:"defeat"});}
  }
}
export function simulateCombat(hero:Stats,level:number,enemy:EnemyProfile,options:{seed?:number;skills?:boolean;maxMs?:number;rng?:()=>number}={}) {
  const combat=new Combat(hero,level,options.rng??combatRandom(options.seed??17),options.skills??true);combat.start(enemy);
  const events:CombatEvent[]=[];
  while(combat.result==="fighting"&&combat.now<(options.maxMs??120000))events.push(...combat.advance(100));
  return {seconds:combat.now/1000,result:combat.result,heroHP:combat.heroHP,incoming:hero.hp-combat.heroHP,events};
}
