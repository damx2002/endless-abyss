import type {State} from './game';
import {REGIONS,TRIALS,EXPLORATION_EVENTS,BUFF_NAMES} from './rpg-content';
import {regionFor,frontier,beginTrial,abandonTrial,chooseEvent} from './rpg-world';
export interface RpgPort {local:()=>State;transact:(change:(draft:State)=>unknown,combatReset?:boolean)=>void;blocked:()=>boolean;log:(message:string)=>void}
export function mountWorldUI(root:HTMLElement,api:RpgPort){
 root.innerHTML=`<details class="expedition" id="expedition"><summary>異界遠征 · 世界／事件／試煉</summary><div class="rpg-resources" id="world-materials"></div><div id="world-regions" class="rpg-grid"></div><label>事件自動決策<select id="event-policy"><option value="safe">安全探索</option><option value="bold">大膽探索（不足時改安全選項）</option></select></label><p class="tiny">事件不會卡住放置；再完成兩場戰鬥即自動決策。臨時祝福以勝場計時。</p><div id="world-event"></div><h3>深淵試煉</h3><p class="tiny">關閉遊戲會中斷試煉並返回原探索進度，需重新挑戰三波。</p><div id="world-trials" class="rpg-grid"></div><p id="world-feedback" role="status"></p></details>`;
 const $=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
 let key='';function render(){const s=api.local(),r=s.rpg;if(!r)return;const next=JSON.stringify([s.floor,s.clears,s.progress,r.pendingEvent,r.trial,r.materials,r.trials,r.buff,r.eventPolicy,api.blocked()]);if(next===key)return;key=next;
 $('world-materials').textContent=`星塵 ${r.materials.dust}　符鐵 ${r.materials.iron}　星核 ${r.materials.core}${r.buff?` · ${BUFF_NAMES[r.buff.id]} +${Math.round(r.buff.power*100)}%：剩 ${r.buff.remaining} 勝`:''}`;
 $('world-regions').innerHTML=REGIONS.map((g,n)=>`<article class="rpg-card ${regionFor(s.floor)===n?'selected':''}"><strong>${g.name} · ${g.from}–${g.to} 層</strong><p>${g.description}</p><small>${frontier(s)>=g.from?'已解鎖':'通過前區域 Boss 解鎖'}</small></article>`).join('');
 $<HTMLSelectElement>('event-policy').value=r.eventPolicy;
 const e=EXPLORATION_EVENTS.find(e=>e.id===r.pendingEvent?.id);
 $('world-event').innerHTML=e?`<article class="rpg-card event-card"><h3>${e.name}</h3><p>${e.description}</p>${e.choices.map((c,i)=>`<button data-event-choice="${i}" data-event-serial="${r.pendingEvent!.serial}">${c.label} · ${Object.entries(c).filter(([k])=>k!=='label').map(([k,v])=>`${({gold:'金幣',xp:'經驗',dust:'星塵',iron:'符鐵',core:'星核',buff:'祝福',power:'強度',duration:'勝場'} as Record<string,string>)[k]} ${k==='buff'?BUFF_NAMES[v as keyof typeof BUFF_NAMES]:k==='power'?Math.round(Number(v)*100)+'%':v}`).join(' / ')}</button>`).join('')}<small>再 ${Math.max(0,r.pendingEvent!.untilKill-s.kills)} 勝後自動選擇</small></article>`:'<p class="tiny">持續探索即可發現遺跡事件。</p>';
 $('world-trials').innerHTML=TRIALS.map(t=>`<article class="rpg-card"><strong>${t.name}</strong><p>${t.rule}</p><small>首次 ${t.firstCore} 星核／重複 ${t.replayCore} 星核 · 完成 ${r.trials[t.id]} 次</small><button data-trial="${t.id}" ${frontier(s)<t.unlock||r.trial||api.blocked()?'disabled':''}>${frontier(s)<t.unlock?`${t.unlock} 層解鎖`:'挑戰三波試煉'}</button></article>`).join('')+(r.trial?`<p class="trial-state">${TRIALS.find(t=>t.id===r.trial!.id)!.name} · 第 ${r.trial.wave+1}/3 波 <button id="abandon-trial">退出試煉，返回探索</button></p>`:'');
 }
 root.addEventListener('click',event=>{const b=(event.target as Element).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;try{
  if(b.dataset.trial)api.transact(s=>beginTrial(s,b.dataset.trial as any),true);
  if(b.id==='abandon-trial')api.transact(s=>abandonTrial(s),true);
  if(b.dataset.eventChoice!==undefined)api.transact(s=>chooseEvent(s,Number(b.dataset.eventSerial),Number(b.dataset.eventChoice) as 0|1));
  $('world-feedback').textContent='已儲存遠征選擇。';render();
 }catch(e){$('world-feedback').textContent=(e as Error).message;}});
 $('event-policy').onchange=()=>{try{api.transact(s=>{s.rpg!.eventPolicy=$<HTMLSelectElement>('event-policy').value as 'safe'|'bold';});}catch(e){$('world-feedback').textContent=(e as Error).message;}};
 render();return {render};
}
