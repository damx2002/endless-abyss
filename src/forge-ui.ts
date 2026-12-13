import {slots,stats,type State,type Slot} from './game';
import {FORGE,forgeLevel,forgeQuote,forgeSlot} from './forge';
import {equipmentIcon} from './visual-ui';
import {visuals} from './visual-settings';
const flat=(n:number)=>Number(n.toFixed(2)).toLocaleString('zh-TW',{maximumFractionDigits:2});
export function mountForgeUI(root:HTMLElement,api:{local:()=>State;blocked:()=>boolean;save:()=>boolean;changed:()=>void}) {
 let steps=1,selected:Slot='武器',owner=api.local(),lastPurchase=-Infinity,timer:ReturnType<typeof setTimeout>|undefined;
 root.innerHTML=`<div class="section-eyebrow">ASTRAL FORGE · 星紋養成</div><div class="forge-heading"><h2>星紋鍛造</h2><strong id="forge-gold" class="gold"></strong></div><p class="forge-intro">永久養成部位，換裝仍保留。每級 +2% 裝備生命／攻擊／防禦；必定成功，只花金幣。</p><div id="forge-slots" class="forge-slots" role="group" aria-label="選擇鍛造部位"></div><div class="forge-count" role="group" aria-label="預覽強化次數"><button data-steps="1">單次</button><button data-steps="3">三次</button><button data-steps="10">升至 +10</button></div><div id="forge-preview" class="forge-preview"></div><button id="forge-upgrade" class="primary"></button><p id="forge-feedback" role="status" aria-live="polite"></p><p id="forge-goal" class="tiny"></p><details class="forge-help"><summary>星紋加成與費用說明</summary><p class="tiny">暴擊與角色基礎屬性不受倍率影響。+3／+6／+10 點亮星紋徽章。費用固定，不隨等級或輪迴漲價。</p></details><a href="#character" class="forge-back">查看角色與更換裝備 →</a>`;
 const $=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
 function render() {
  const s=api.local();
  if(s!==owner){owner=s;steps=1;lastPurchase=-Infinity;clearTimeout(timer);$('forge-feedback').textContent='';}
  $('forge-gold').textContent=`◈ ${s.gold.toLocaleString()} 金幣`;
  $('forge-slots').innerHTML=slots.map(slot=>{const n=forgeLevel(s,slot);return `<button data-forge-slot="${slot}" aria-pressed="${slot===selected}" class="${slot===selected?'selected':''}">${equipmentIcon(slot)}<span>${slot}<strong>+${n}</strong></span><small>${n>=10?'✦ 星耀':n>=6?'✧ 輝耀':n>=3?'✧ 覺醒':'初始星紋'}</small></button>`;}).join('');
  const q=forgeQuote(s,selected,steps),hero=stats(s),blocked=api.blocked();
  const projected=stats({...s,forge:{...s.forge,[selected]:q.target}});
  for(const el of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-steps]'))){
   el.setAttribute('aria-pressed',String(Number(el.dataset.steps)===steps));
   el.onclick=()=>{steps=+el.dataset.steps!;render();};
  }
  const rows=(['hp','atk','def'] as const).map(key=>`<div><span>${{hp:'生命',atk:'攻擊',def:'防禦'}[key]}</span><strong>${flat(hero[key])} → ${flat(projected[key])}</strong><b class="positive">+${flat(projected[key]-hero[key])}</b></div>`).join('');
  $('forge-preview').innerHTML=`<div class="forge-current"><strong>${selected} 星紋 +${q.level}${q.cost!==null?` → +${q.target}`:' · 已滿級'}</strong><span>裝備加成 ${q.level*2}%${q.cost!==null?` → ${(q.target)*2}%`:''}</span></div><p>${s.gear[selected]?`目前星紋額外：生命 +${flat(q.before.hp-s.gear[selected]!.stats.hp)}／攻擊 +${flat(q.before.atk-s.gear[selected]!.stats.atk)}／防禦 +${flat(q.before.def-s.gear[selected]!.stats.def)}`:'此部位尚未穿戴；先取得裝備再鍛造。'}</p><div class="forge-stat-preview">${rows}</div><p class="tiny">實際角色預覽。劍舞／雷霆隨攻擊成長，護盾隨生命成長；技能等級與冷卻不變。</p>`;
  const button=$<HTMLButtonElement>('forge-upgrade');
  const cooling=performance.now()-lastPurchase<800;
  button.disabled=blocked||cooling||!q.itemId||q.cost===null||s.gold<(q.cost??0)||!Number.isSafeInteger(s.gold);
  button.textContent=blocked?'先處理雲端選檔／存檔保護':q.cost===null?'此部位已達最高星紋 +10':!q.itemId?'請先穿戴此部位裝備':`${steps>1?`確認 +${q.target-q.level} 級 · `:""}花費 ${q.cost.toLocaleString()} 金幣鍛造${s.gold<q.cost?' · 金幣不足':''}`;
  const missing=q.cost===null?0:Math.max(0,q.cost-s.gold);
  $('forge-goal').textContent=q.cost===null?'已完成此部位，選擇其他星紋繼續養成。':missing?`下一個目標：再累積 ${missing.toLocaleString()} 金幣可提升${selected}。`:`可提升${selected}，或選擇其他部位查看實際成長。`;
  // Retain the exact preview token; render caused by new drops may refresh it,
  // but a single synchronous handler consumes it once and disables immediately.
  button.onclick=()=>{
   if(performance.now()-lastPurchase<800)return;
   try {
    if(s!==api.local())throw Error('角色已變更，請重新查看');
    const previous={gold:s.gold,forge:s.forge,savedAt:s.savedAt};
    const done=forgeSlot(s,selected,q,api.blocked());
    lastPurchase=performance.now();button.disabled=true;
    if(!api.save()){s.gold=previous.gold;if(previous.forge===undefined)delete s.forge;else s.forge=previous.forge;s.savedAt=previous.savedAt;lastPurchase=-Infinity;api.changed();throw Error("本機存檔失敗，鍛造已取消且未扣款；請匯出備份並檢查儲存空間");}
    steps=1;api.changed();
    $('forge-feedback').textContent=`${selected} 星紋 +${done.target}！生命 +${flat(projected.hp-hero.hp)} · 攻擊 +${flat(projected.atk-hero.atk)} · 防禦 +${flat(projected.def-hero.def)}。已花費 ${done.cost!.toLocaleString()} 金幣，換裝仍保留。`;
    $('forge-feedback').classList.toggle('forge-glow',visuals.effects&&!visuals.reducedMotion&&!visuals.lowPower);
    clearTimeout(timer);timer=setTimeout(()=>{root.querySelector('#forge-feedback')?.classList.remove('forge-glow');render();},850);
   }catch(e){$('forge-feedback').textContent=(e as Error).message;render();}
  };
 }
 $('forge-slots').onclick=e=>{
  const slot=(e.target as Element).closest<HTMLElement>('[data-forge-slot]')?.dataset.forgeSlot as Slot|undefined;
  if(slot&&slots.includes(slot)){selected=slot;steps=1;render();}
 };
 render();
 return {render};
}
