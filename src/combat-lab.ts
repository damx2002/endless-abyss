// Isolated actual-engine exhibit. No Firebase, player save loading or reward writes.
import Phaser from "phaser";
import {Combat,combatRandom,type CombatEvent} from "./combat";
import {enemyProfile,type EnemyKind} from "./combat-balance";
import {CombatStage} from "./combat-stage";
import {combatMarkup,paintCombat,reportCombat} from "./combat-ui";
import {applyVisualSettings} from "./visual-settings";
import "./style.css";
export let lab:CombatLab;
const hero={hp:5296,atk:1001,def:662,crit:.21,critDmg:1.95};
const get=(id:string)=>document.getElementById(id)!;
get('lab-hud').innerHTML=combatMarkup;
class CombatLab extends CombatStage {
  combat=new Combat(hero,170,combatRandom(123));
  trace:{at:number;wave:EnemyKind;event:CombatEvent}[]=[];
  completed:EnemyKind[]=[];
  private kind:EnemyKind='normal';private tour:EnemyKind[]=[];private nextAt=Infinity;private previous=performance.now();
  create(){
    super.create();lab=this;this.combat.start(enemyProfile({floor:30,battle:1,clears:12},'normal'));this.presentEnemy(this.combat.enemy);
    const listeners=new AbortController();
    for(const kind of ['normal','shield','mage','boss'] as EnemyKind[])get('lab-'+kind).addEventListener('click',()=>this.begin(kind),{signal:listeners.signal});
    get('lab-tour').addEventListener('click',()=>this.begin('shield',true),{signal:listeners.signal});
    get('lab-effects').addEventListener('change',()=>applyVisualSettings({effects:(get('lab-effects') as HTMLInputElement).checked}),{signal:listeners.signal});
    get('lab-low').addEventListener('change',()=>applyVisualSettings({lowPower:(get('lab-low') as HTMLInputElement).checked}),{signal:listeners.signal});
    const timer=setInterval(()=>this.logic(),50);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{clearInterval(timer);listeners.abort();});
    this.previous=performance.now();this.paint();
    // The lab waits for a human/test command, so a screenshot never consumes a player fight.
    this.nextAt=Infinity;this.combat.result='victory';
  }
  begin(kind:EnemyKind,tour=false){
    this.combat=new Combat(hero,170,combatRandom(123));this.trace=[];this.completed=[];this.tour=tour?['mage','boss']:[];
    this.startWave(kind);this.previous=performance.now();get('lab-result').textContent='自動戰鬥中';
  }
  private startWave(kind:EnemyKind){
    this.kind=kind;this.combat.heroHP=hero.hp;this.combat.heroShield=0;this.combat.start(enemyProfile({floor:30,battle:5,clears:12},kind));this.presentEnemy(this.combat.enemy);this.nextAt=Infinity;
    get('lab-result').textContent='自動戰鬥中';get('combat-warning').textContent='';get('lab-wave').textContent=this.combat.enemy.name;this.paint();
  }
  private logic(){
    const now=performance.now(),elapsed=now-this.previous;this.previous=now;
    if(this.combat.result!=='fighting'){
      if(this.tour.length&&now>=this.nextAt){this.combat.rest(700);this.startWave(this.tour.shift()!);}
      return;
    }
    const events=this.combat.advance(Math.min(1000,elapsed));
    for(const event of events){
      this.trace.push({at:this.combat.now,wave:this.kind,event});this.combatEvent(event);reportCombat(event);
      if(event.type==='victory'){this.completed.push(this.kind);this.nextAt=now+700;get('lab-result').textContent=this.tour.length?'勝利 · 下一場即將開始':'完整戰鬥結束 · 勝利';}
      if(event.type==='defeat')get('lab-result').textContent='本次戰鬥失敗';
    }
    this.paint();
  }
  private paint(){
    paintCombat(this.combat);get('lab-hero-hp').textContent=`${this.combat.heroHP} / ${hero.hp}`;get('lab-enemy-hp').textContent=`${this.combat.enemyHP} / ${this.combat.enemy.hp}`;
    get('lab-hero-bar').style.width=`${Math.max(0,this.combat.heroHP)/hero.hp*100}%`;get('lab-enemy-bar').style.width=`${Math.max(0,this.combat.enemyHP)/this.combat.enemy.hp*100}%`;
  }
  update(time:number){this.animateWorld(time);this.project(this.combat.heroShield,this.combat.enemyShield,time);}
}
new Phaser.Game({type:Phaser.AUTO,parent:'stage',width:960,height:540,antialias:true,fps:{target:60,limit:60},scene:CombatLab,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},audio:{noAudio:true}});
