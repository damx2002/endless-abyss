import Phaser from "phaser";
import { visuals } from "./visual-settings";

// Rendering-only adapter: never receives a save, an RNG, rewards or damage formulas.
// Named poses / anchors make final hand-animated assets replaceable without editing combat.
const ROOT = `${import.meta.env.BASE_URL}art/v05/`;
const POSES = {
  idle: { file: "swordsman-idle.png", anchor: .47, foot: .96, body: .89 },
  attack: { file: "swordsman-attack.png", anchor: .49, foot: .93, body: .81 },
  magic: { file: "swordsman-magic.png", anchor: .55, foot: .97, body: .81 },
} as const;
export class BattleStage extends Phaser.Scene {
  hero!: Phaser.GameObjects.Container;
  foe!: Phaser.GameObjects.Container;
  protected heroArt!: Phaser.GameObjects.Image;
  protected foeArt!: Phaser.GameObjects.Image;
  private sky!: Phaser.GameObjects.Image;
  private motes: Phaser.GameObjects.Arc[] = [];
  private aura!: Phaser.GameObjects.Ellipse;
  private heroPose = 0;
  private foePose = 0;
  private strikeCount = 0;
  protected boss = false;
  private fx = new Set<Phaser.GameObjects.GameObject>();
  private audioContext?: AudioContext;
  private bossTitle?: Phaser.GameObjects.Text;
  private baseHeroScale = 1;
  private baseFoeScale = 1;
  constructor(key = "dungeon") { super(key); }
  preload() {
    const assets = new Map<string, string>([
      ["ruins", "starlit-ruins.png"],
      ...Object.entries(POSES).map(([pose, info]) => ["hero-" + pose, info.file] as [string, string]),
      ["skeleton", "skeleton-swordsman.png"], ["bone-knight", "bone-knight.png"],
    ]);
    const stage = document.querySelector<HTMLElement>("#stage");
    const loading = document.querySelector<HTMLElement>("#stage-loading");
    if (stage) { delete stage.dataset.assetError; delete stage.dataset.assetFallback; }
    if (loading) { loading.hidden = false; loading.classList.remove("failed"); }
    const progress = (value: number) => { if (loading) loading.textContent = `正在開啟星輝遺跡… ${Math.round(value * 100)}%`; };
    const error = (file: Phaser.Loader.File) => {
      const original = assets.get(file.key);
      if (original) {
        // A separate temporary key avoids colliding with the in-flight failed file.
        this.load.image(file.key + "-fallback", ROOT + original);
        if (stage) stage.dataset.assetFallback = "true";
      } else if (file.key.endsWith("-fallback") && stage) stage.dataset.assetError = "true";
    };
    const complete = () => {
      for (const key of assets.keys())
        if (this.textures.exists(key + "-fallback")) this.textures.renameTexture(key + "-fallback", key);
      if (loading) {
        const failed = stage?.dataset.assetError === "true";
        loading.hidden = !failed;
        loading.classList.toggle("failed", failed);
        if (failed) loading.textContent = "部分圖像暫時無法載入；戰鬥與進度照常保留。請檢查連線後重新整理。";
      }
    };
    this.load.on("progress", progress);
    this.load.on("loaderror", error);
    this.load.once("complete", complete);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off("progress", progress); this.load.off("loaderror", error); this.load.off("complete", complete);
    });
    for (const [key, file] of assets) this.load.image(key, ROOT + file.replace(".png", ".webp"));
  }
  setRegion(region:number){this.sky?.setTint([0xffffff,0xc6bcf3,0xffd4b4][region]??0xffffff);}
  create() {
    this.motes = [];
    this.audioContext = undefined;
    this.sky = this.add.image(480, 270, "ruins").setDisplaySize(960, 540).setDepth(-10);
    // A painted world, live midground runes and near-camera motes provide depth.
    this.aura = this.add.ellipse(480, 430, 370, 84, 0x6cdbff, .035).setStrokeStyle(1, 0x8adfff, .25).setDepth(-2);
    for (const x of [263, 701]) {
      this.add.ellipse(x, 467, 145, 21, 0x08132c, .4).setDepth(-1);
      this.add.ellipse(x, 469, 98, 10, 0x9dd8ff, .06).setDepth(-1);
    }
    this.hero = this.add.container(260, 470).setDepth(4);
    this.heroArt = this.add.image(0, 0, "hero-idle");
    this.hero.add(this.heroArt);
    this.setHeroPose("idle");
    this.foe = this.add.container(708, 470).setDepth(4);
    this.foeArt = this.add.image(0, 0, "skeleton");
    this.foe.add(this.foeArt);
    this.presentFoe(false, false);
    for (let i = 0; i < 22; i++) {
      const dot = this.add.circle((i * 131 + 17) % 960, (i * 73) % 510, i % 3 === 0 ? 2 : 1, i % 4 ? 0x9bdcfa : 0xf9dc9b, .35).setDepth(i % 2 ? -3 : 8);
      this.motes.push(dot);
    }
    const change = () => {

      if (!visuals.effects || visuals.reducedMotion || visuals.lowPower) {
        this.cameras.main.resetFX();
        this.sky.setPosition(480, 270);
        this.aura.setAlpha(visuals.effects ? .5 : 0);
        for (const object of this.fx) if (object.active) object.destroy();
        this.fx.clear();
      }
      if (!visuals.sound) void this.audioContext?.suspend();
      else {
        try {
          this.audioContext ??= new AudioContext();
          void this.audioContext.resume().catch(() => {});
        } catch { /* Unsupported or blocked audio never interrupts combat. */ }
      }
    };
    window.addEventListener("visual-settings-change", change);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("visual-settings-change", change);
      void this.audioContext?.close();
      this.fx.clear();
    });
    change();
    const stage = document.querySelector<HTMLElement>("#stage");
    if (stage) stage.dataset.ready = "true";
  }
  protected setHeroPose(pose: keyof typeof POSES) {
    const info = POSES[pose];
    this.heroArt.setTexture("hero-" + pose).setOrigin(info.anchor, info.foot);
    this.baseHeroScale = 262 / (this.heroArt.height * info.body);
    this.heroArt.setScale(this.baseHeroScale);
  }
  presentFoe(boss: boolean, entrance = true) {
    this.foePose++;
    this.boss = boss;
    this.tweens.killTweensOf(this.foe);
    this.foe.setPosition(708, 470).setAlpha(1).setAngle(0);
    this.foeArt.setTexture(boss ? "bone-knight" : "skeleton").setOrigin(.52, .95).clearTint();
    this.baseFoeScale = (boss ? 310 : 235) / (this.foeArt.height * .88);
    this.foeArt.setScale(this.baseFoeScale);
    this.bossTitle?.destroy();
    const stage = document.querySelector<HTMLElement>("#stage");
    if (stage) stage.dataset.boss = String(boss);
    if (entrance && !visuals.reducedMotion && !visuals.lowPower)
      this.tweens.add({ targets: this.foe, alpha: { from: 0, to: 1 }, x: { from: 735, to: 708 }, duration: 380 });
    if (boss) {
      this.bossTitle = this.add.text(480, 90, "魔力侵蝕 · 骸骨騎士", { fontFamily: "serif", fontSize: "23px", color: "#f2dcff", stroke: "#171b3e", strokeThickness: 5 }).setOrigin(.5).setDepth(12);
      const title = this.bossTitle;
      this.time.delayedCall(2600, () => { if (title.active) title.destroy(); });
      if (entrance && visuals.effects) {
        this.burst(708, 370, 0xb18aff, 14);
        if (!visuals.reducedMotion && !visuals.lowPower) this.cameras.main.shake(200, .0025);
        this.soundCue("boss");
      }
    }
  }
  heroAttack(magic = false, variation = 0) {
    const token = ++this.heroPose;
    this.strikeCount++;
    const spell = magic;
    const mobileStill = visuals.reducedMotion || visuals.lowPower;
    this.tweens.killTweensOf(this.hero);
    this.hero.setPosition(260, 470).setAlpha(1).setAngle(0);
    this.setHeroPose(spell && visuals.effects ? "magic" : "attack");
    this.heroArt.setAngle(mobileStill ? 0 : [0,-7,6][variation % 3]);
    if (!mobileStill)
      this.tweens.add({ targets: this.hero, x: 302, duration: 105, hold: 65, yoyo: true, ease: "Cubic.Out" });
    if (visuals.effects) {
      this.slash(spell, variation);
      this.soundCue(spell ? "magic" : "sword");
    }
    this.time.delayedCall(mobileStill ? 180 : 470, () => {
      if (token === this.heroPose) { this.setHeroPose("idle"); this.heroArt.setAngle(0); }
    });
  }
  enemyAttack() {
    const token = ++this.foePose;
    this.tweens.killTweensOf(this.foe);
    this.foe.setPosition(708, 470).setAngle(0).setAlpha(1);
    if (!visuals.reducedMotion && !visuals.lowPower) {
      this.tweens.add({ targets: this.foe, x: 648, angle: -8, duration: 125, hold: 70, yoyo: true, ease: "Quad.In" });
      this.time.delayedCall(400, () => { if (token === this.foePose) this.foe.setAngle(0); });
    }
    if (visuals.effects) {
      const arc = this.add.arc(390, 340, 70, 210, 330, false).setStrokeStyle(3, this.boss ? 0xbfa0ff : 0xd6e6f3, .8).setDepth(7);
      this.temporary(arc, { alpha: 0, x: 330, duration: 260 });
    }
  }
  hit(target: Phaser.GameObjects.Container, amount: number, crit = false) {
    const isHero = target === this.hero;
    const text = this.add.text(target.x, 195 + (isHero ? 25 : 0), `${crit ? "CRITICAL  暴擊\n" : ""}${amount}`, {
      fontFamily: "Georgia, serif", fontStyle: "bold", fontSize: crit ? "34px" : "27px",
      color: isHero ? "#ffc0bd" : crit ? "#ffe4a3" : "#f0faff", align: "center", stroke: "#13213a", strokeThickness: 5,
    }).setOrigin(.5).setDepth(20);
    this.temporary(text, { y: visuals.reducedMotion ? text.y : text.y - 50, alpha: 0, duration: 850, ease: "Quad.Out" });
    this.tweens.add({ targets: target, alpha: .5, duration: 75, yoyo: true, repeat: 1 });
    if (visuals.effects) {
      this.burst(target.x, 348, crit ? 0xffe8ad : 0xaff5ff, crit ? 12 : 6);
      if (crit && !visuals.reducedMotion && !visuals.lowPower) this.cameras.main.shake(95, .0017);
    }
    if (!visuals.reducedMotion && !visuals.lowPower) {
      const art = isHero ? this.heroArt : this.foeArt;
      this.tweens.add({ targets: art, x: isHero ? -9 : 9, duration: 90, yoyo: true });
    }
  }
  defeatFoe() {
    // A detached death image outlives the immediately advanced gameplay encounter.
    const dying = this.add.image(708, 470, this.boss ? "bone-knight" : "skeleton")
      .setOrigin(.52, .95).setScale(this.baseFoeScale).setTint(0x91a6dc).setDepth(5);
    this.temporary(dying, { alpha: 0, y: visuals.reducedMotion ? 470 : 500, angle: visuals.reducedMotion ? 0 : 18, duration: 420 });
    if (visuals.effects) this.burst(708, 405, this.boss ? 0xcba4ff : 0xa3dfff, 12);
    // Victory = sword mana dissipates; visual only, no extra turn or delay.
    if (visuals.effects) {
      const light = this.add.ellipse(290, 392, 12, 82, 0xa6e6ff, .3).setAngle(-28).setDepth(6);
      this.temporary(light, { alpha: 0, scaleY: .1, duration: 450 });
    }
  }
  rareDrop(quality: number) {
    if (!visuals.effects || quality < 3) return;
    const color = quality === 4 ? 0xffd786 : 0xc6a1ff;
    const beam = this.add.rectangle(705, 355, 38, 210, color, .24).setDepth(7);
    this.temporary(beam, { alpha: 0, scaleX: 2, duration: 1000 });
    this.burst(705, 395, color, 18);
  }
  animateWorld(time: number) {
    const motion = !visuals.reducedMotion && !visuals.lowPower;
    this.motes.forEach((dot, i) => {
      dot.setVisible(visuals.effects && !visuals.lowPower && !visuals.reducedMotion);
      if (dot.visible) dot.setPosition((i * 131 + 17 + time * .003) % 960, (i * 73 + 540 - time * .006) % 540).setAlpha(.2 + .16 * Math.sin(time / 1200 + i));
    });
    if (motion) {
      this.sky.x = 480 + Math.sin(time / 12000) * 2;
      this.sky.y = 270 + Math.sin(time / 15000) * .7;
    }
    this.aura.setAlpha(visuals.effects ? .45 + (motion ? Math.sin(time / 1800) * .2 : 0) : 0);
    this.heroArt.scaleY = this.baseHeroScale * (1 + (motion ? Math.sin(time / 550) * .006 : 0));
    this.foeArt.scaleY = this.baseFoeScale * (1 + (motion ? Math.sin(time / 730) * .008 : 0));
  }
  protected temporary(object: Phaser.GameObjects.GameObject, properties: Record<string, unknown>) {
    // Finite lifetimes, hard cap and cleanup prevent FX growth over long idle sessions.
    if (this.fx.size >= 70) this.fx.values().next().value?.destroy();
    this.fx.add(object);
    object.once("destroy", () => { this.fx.delete(object); });
    this.tweens.add({ targets: object, ...properties, onComplete: () => object.destroy() });
  }
  protected burst(x: number, y: number, color: number, count: number) {
    if (visuals.lowPower || visuals.reducedMotion) count = 3;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dot = this.add.rectangle(x, y, i % 3 ? 3 : 5, i % 3 ? 3 : 11, color, .9).setRotation(angle).setDepth(8);
      this.temporary(dot, { x: x + Math.cos(angle) * 65, y: y + Math.sin(angle) * 45, alpha: 0, duration: 330 + i * 9 });
    }
  }
  protected slash(magic: boolean, variation = 0) {
    const trail = this.add.graphics().setDepth(6);
    trail.lineStyle(magic ? 8 : 4, magic ? 0xbca3ff : 0xd2fcff, .65);
    trail.beginPath(); trail.arc(425, 346, magic ? 155 : 110, -1.3 + variation*.25, 1.1 + variation*.25); trail.strokePath();
    trail.lineStyle(2, 0xf4ffff, .9); trail.beginPath(); trail.arc(425, 346, magic ? 145 : 103, -1.3 + variation*.25, 1.1 + variation*.25); trail.strokePath();
    this.temporary(trail, { x: 125, alpha: 0, duration: magic ? 470 : 290 });
    if (magic) {
      const circle = this.add.graphics().setPosition(290, 451).setScale(1, .28).setDepth(1);
      circle.lineStyle(2, 0x99e6ff, .8).strokeCircle(0, 0, 110).strokeCircle(0, 0, 96);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        circle.lineBetween(Math.cos(a) * 85, Math.sin(a) * 85, Math.cos(a + .7) * 85, Math.sin(a + .7) * 85);
      }
      this.temporary(circle, { alpha: 0, scaleX: 1.4, scaleY: .4, duration: 580 });
    }
  }
  private soundCue(kind: "boss" | "magic" | "sword") {
    const ctx = this.audioContext;
    if (!visuals.sound || !ctx || ctx.state !== "running") return;
    const oscillator = ctx.createOscillator(), gain = ctx.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(kind === "boss" ? 115 : kind === "magic" ? 740 : 420, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(kind === "boss" ? 75 : 160, ctx.currentTime + .19);
    gain.gain.setValueAtTime(.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.055, ctx.currentTime + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .32);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(); oscillator.stop(ctx.currentTime + .35);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
}
