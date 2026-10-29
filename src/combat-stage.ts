import Phaser from "phaser";
import {BattleStage} from "./battle-stage";
import {visuals} from "./visual-settings";
import type {CombatEvent} from "./combat";
import type {EnemyProfile} from "./combat-balance";
// All timing here is decorative. No callback applies damage, skills or rewards.
export class CombatStage extends BattleStage {
  private heroWard!:Phaser.GameObjects.Graphics;
  private enemyWard!:Phaser.GameObjects.Graphics;
  private telegraph?:Phaser.GameObjects.Graphics;
  private style=0;
  private label?:Phaser.GameObjects.Text;
  create(){
    super.create();
    this.heroWard=this.add.graphics().setDepth(6);
    this.heroWard.lineStyle(3,0x9dedff,.85).strokeEllipse(260,353,156,265);
    this.heroWard.lineStyle(1,0xb5c9ff,.55).strokeEllipse(260,353,175,280);
    for(let i=0;i<6;i++){const y=250+i*36;this.heroWard.lineBetween(184,y,195,y+12);this.heroWard.lineBetween(336,y,325,y+12);}
    this.enemyWard=this.add.graphics().setDepth(6);
    this.enemyWard.lineStyle(3,0x8bdfff,.8).strokeEllipse(708,355,174,260);
    this.enemyWard.lineStyle(1,0xc8b0ff,.55).strokeEllipse(708,355,188,278);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const x=708+Math.cos(a)*97,y=355+Math.sin(a)*130;this.enemyWard.strokeRect(x-5,y-5,10,10);}
    this.heroWard.setVisible(false);this.enemyWard.setVisible(false);
  }
  presentEnemy(profile:EnemyProfile){
    this.telegraph?.destroy();this.label?.destroy();
    this.presentFoe(profile.boss);
    this.setRegion(profile.region??0);
    this.foeArt.setTint(profile.kind==='mage'?0xd8bbff:profile.kind==='shield'?0xa9e9ff:0xffffff);
    this.enemyWard?.setVisible(visuals.effects&&profile.shield>0);
    if(profile.kind==='shield'||profile.kind==='mage')this.skillLabel(profile.kind==='shield'?'符鎧精英 · 護盾再構':'咒術精英 · 星骸詠唱','#c9e4ff');
  }
  project(heroShield:number,enemyShield:number,time:number){
    this.heroWard.setVisible(visuals.effects&&heroShield>0).setAlpha((visuals.reducedMotion||visuals.lowPower) ? .7 : .65+Math.sin(time/230)*.1);
    this.heroWard.setX(this.hero.x-260);
    this.enemyWard.setX(this.foe.x-708).setVisible(visuals.effects&&enemyShield>0);
  }
  combatEvent(event:CombatEvent){
    if(event.type==='cast'){
      this.skillLabel({dance:'三連劍舞',thunder:'雷霆魔劍',ward:'星光護盾',pierce:'破甲突刺',ember:'烈焰印記',renew:'回復劍印'}[event.skill]+` · Lv.${event.rank}`,event.skill==='ward'?'#b3efff':event.skill==='thunder'?'#dfc2ff':'#fff0bf');
      if(event.skill==='thunder'||event.skill==='ember'){
        this.heroAttack(true);
        if(visuals.effects){
          const bolt=this.add.graphics().setPosition(355,285).setDepth(9);
          bolt.lineStyle(10,0xa68bff,.5).beginPath().moveTo(0,0).lineTo(55,-30).lineTo(45,5).lineTo(140,-12).lineTo(115,20).lineTo(210,5).strokePath();
          bolt.lineStyle(3,0xc8faff,1).beginPath().moveTo(0,0).lineTo(55,-30).lineTo(45,5).lineTo(140,-12).lineTo(115,20).lineTo(210,5).strokePath();
          this.temporary(bolt,{x:visuals.reducedMotion?355:520,alpha:0,duration:440});
        }
      }
    }else if(event.type==='heal'){
      const t=this.add.text(260,225,`回復 +${event.amount}`,{fontSize:'20px',color:'#95edc1',stroke:'#14213e',strokeThickness:4}).setOrigin(.5).setDepth(21);this.temporary(t,{alpha:0,y:200,duration:700});
    }else if(event.type==='hit'){
      if(event.target==='enemy'&&(event.attack==='basic'||event.attack==='dance'||event.attack==='pierce'||event.attack==='renew'))this.heroAttack(false,event.attack==='dance'?event.index-1:this.style++%3);
      if(event.target==='hero'){
        this.enemyAttack();
        if(event.attack==='arcane'||event.attack==='nova'){
          this.telegraph?.destroy();
          if(visuals.effects){
            const wave=this.add.ellipse(260,450,event.attack==='nova'?285:160,76).setStrokeStyle(event.attack==='nova'?7:4,0xc5a9ff,.9).setDepth(8);
            this.temporary(wave,{scaleX:1.35,scaleY:1.5,alpha:0,duration:420});this.burst(260,330,0xacaaff,visuals.lowPower?3:10);
          }
        }
      }
      if(event.damage>0)this.hit(event.target==='hero'?this.hero:this.foe,event.damage,event.crit);
      if(event.absorbed>0)this.absorbNumber(event.target,event.absorbed);
    }else if(event.type==='warn'){
      this.skillLabel((event.attack==='nova'?'危險 · 星骸崩解':'預警 · 秘法貫刺')+(event.echo?' · 二重回響':''),'#ffd0c0');
      this.telegraph?.destroy();
      if(visuals.effects){
        const g=this.add.graphics().setDepth(2);g.lineStyle(3,0xe2b4c9,.9).strokeEllipse(260,458,270,75).strokeEllipse(260,458,240,58);
        g.lineBetween(210,440,310,476);g.lineBetween(310,440,210,476);this.telegraph=g;
        this.temporary(g,{alpha:visuals.reducedMotion ? .45 : .2,duration:event.duration});
      }
    }else if(event.type==='phase'){
      this.skillLabel('第二階段 · 魔力解放','#f1c7ff');
      this.foeArt.setTint(0xe2c0ff);if(visuals.effects)this.burst(708,330,0xc4a5ff,12);
    }else if(event.type==='break'){
      if(event.target==='enemy')this.skillLabel('破盾！','#c2f6ff');
      if(visuals.effects)this.burst(event.target==='hero'?260:708,350,0x9de6ff,8);
    }else if(event.type==='victory'){this.telegraph?.destroy();this.defeatFoe();this.tweens.killTweensOf(this.foe);this.foe.setAlpha(0);}
    else if(event.type==='defeat'){this.telegraph?.destroy();}
  }
  private skillLabel(text:string,color:string){
    if(!visuals.effects)return;
    this.label?.destroy();
    const label=this.add.text(480,105,text,{fontFamily:'serif',fontSize:'25px',color,stroke:'#14213e',strokeThickness:6}).setOrigin(.5).setDepth(22);
    this.label=label;this.temporary(label,{alpha:0,y:visuals.reducedMotion?105:92,delay:550,duration:450});
  }
  private absorbNumber(target:'hero'|'enemy',amount:number){
    const t=this.add.text(target==='hero'?260:708,260,`${target==='hero'?'護盾吸收':'破盾 −'} ${amount}`,{fontSize:'18px',fontFamily:'sans-serif',color:'#96e9ff',stroke:'#14213e',strokeThickness:4}).setOrigin(.5).setDepth(21);
    this.temporary(t,{alpha:0,y:visuals.reducedMotion?260:240,duration:700});
  }
}
