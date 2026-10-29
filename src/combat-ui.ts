import {RPG_SKILLS} from './rpg-content';
import {rankFor,type Combat,type CombatEvent} from "./combat";
const labels={dance:'三連劍舞',thunder:'雷霆魔劍',ward:'星光護盾',pierce:'破甲突刺',ember:'烈焰印記',renew:'回復劍印'};
export const combatMarkup=`<div class="combat-mechanic"><span id="enemy-kind"></span><span id="combat-warning" role="status"></span></div><div id="ward-info" class="ward-info" hidden></div><div id="skill-hud" class="skill-hud">${Object.entries(labels).map(([id,label])=>`<div class="skill" id="skill-${id}"><strong>${label}<span id="rank-${id}"></span></strong><small id="cd-${id}"></small></div>`).join('')}</div><div id="skill-notice" class="skill-notice" role="status">技能隨等級解鎖，自動施放</div>`;
export function paintCombat(combat:Combat,root:ParentNode=document){
 const get=(id:string)=>root.querySelector<HTMLElement>('#'+id)!;
 const text=(id:string,value:string)=>{const node=get(id);if(node.textContent!==value)node.textContent=value;};
 text('enemy-kind',({normal:'一般敵人',shield:'精英 · 護盾',mage:'精英 · 詠唱',boss:`Boss · 第 ${combat.phase} 階段`}[combat.enemy.kind])+(combat.enemy.echo?' · 秘法回響':combat.enemy.wardRegen?' · 護盾再構':''));
 const ward=get('ward-info');ward.hidden=!(combat.heroShield||combat.enemyShield);
 ward.textContent=`${combat.heroShield?'星光護盾 '+combat.heroShield:''}${combat.heroShield&&combat.enemyShield?' ／ ':''}${combat.enemyShield?'敵方護盾 '+combat.enemyShield:''}`;
 for(const {id,unlock} of RPG_SKILLS){
  const rank=rankFor(combat.level,id);get('skill-'+id).hidden=!(combat.effects?.loadout??['dance','thunder','ward']).includes(id);get('skill-'+id).style.order=String(combat.effects?.loadout.indexOf(id)??0);text('rank-'+id,rank?' Lv.'+rank:'');
  text('cd-'+id,rank?(combat.cooldown(id)>0?`冷卻 ${(combat.cooldown(id)/1000).toFixed(1)} 秒`:'自動待命'):`Lv.${unlock} 解鎖`);
  get('skill-'+id).dataset.locked=String(!rank);
 }
}
export function reportCombat(event:CombatEvent,root:ParentNode=document){
 const warning=root.querySelector<HTMLElement>('#combat-warning')!;
 if(event.type==='warn')warning.textContent=(event.attack==='nova'?'⚠ 星骸崩解':'⚠ 秘法貫刺')+(event.echo?' · 二重回響':' · 詠唱中');
 if(event.type==='hit'&&event.target==='hero')warning.textContent=event.index===1&&event.attack!=='strike'&&warning.textContent?.includes('二重回響')?'⚠ 回響 · 即將二次命中':'';
 if(event.type==='victory'||event.type==='defeat')warning.textContent='';
 if(event.type==='cast')root.querySelector<HTMLElement>('#skill-notice')!.textContent=`${labels[event.skill]} Lv.${event.rank} · 自動施放`;
}
