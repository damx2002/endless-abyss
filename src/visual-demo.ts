// Separate developer exhibit: no game state, Firebase, save loading or rewards.
import Phaser from "phaser";
import { BattleStage } from "./battle-stage";
import "./style.css";
export let exhibit: Exhibit;
class Exhibit extends BattleStage {
  create() {
    super.create();
    exhibit = this;
    const listeners = new AbortController();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => listeners.abort());
    const label = document.querySelector("#demo-caption")!;
    const action = (id: string, text: string, run: () => void) => {
      document.getElementById(id)!.addEventListener("click", () => { label.textContent = text; run(); }, {signal:listeners.signal});
    };
    action("demo-attack", "普通攻擊 · 原傷害判定之外的視覺演出", () => { this.heroAttack(); this.hit(this.foe, 128); });
    action("demo-magic", "魔法斬擊 · 純視覺，沒有附加傷害", () => { this.heroAttack(true); });
    action("demo-enemy", "敵人攻擊與主角受擊", () => { this.enemyAttack(); this.hit(this.hero, 24); });
    action("demo-death", "敵人死亡與魔力消散勝利演出", () => { this.defeatFoe(); this.foe.setAlpha(0); this.time.delayedCall(800, () => this.presentFoe(false)); });
    action("demo-boss", "魔力侵蝕 · 骸骨騎士登場", () => this.presentFoe(true));
    action("demo-drop", "傳說裝備掉落光柱", () => this.rareDrop(4));
  }
  update(time: number) { this.animateWorld(time); }
}
new Phaser.Game({ type: Phaser.AUTO, parent: "stage", width: 960, height: 540, antialias: true, scene: Exhibit, audio: { noAudio: true }, scale: {mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH} });
