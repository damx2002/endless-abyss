import {MILESTONES,CONTRACTS,ACHIEVEMENTS,CODEX} from './rpg-content';import {readyGoals,claimReady,claimGoal,goalView,nextGoal,type GoalKind} from './rpg-goals';import type {RpgPort} from './rpg-ui';
export function mountGoalsUI(root:HTMLElement,api:RpgPort){
 root.innerHTML='<p id="next-goal" class="next-goal"></p><button id="reward-all" hidden></button><div id="reward-log" role="status"></div><details id="goals-menu" class="expedition"><summary>遠征目標 · 里程碑／委託／成就</summary><p class="tiny">里程碑額外提供天賦點。委託依實際遊玩累積，沒有可改日期重置的每日獎勵。</p><div class="rpg-subnav" role="group" aria-label="目標分類"><button data-goal-tab="milestone" aria-pressed="true">里程碑</button><button data-goal-tab="contract">重複委託</button><button data-goal-tab="achievement">成就</button><button data-goal-tab="codex">圖鑑</button></div><p id="goal-feedback" role="status"></p><div id="goals-list" class="rpg-grid"></div></details>';
 const $=(id:string)=>root.querySelector<HTMLElement>('#'+id)!;let tab:GoalKind|'codex'='milestone',key='',last=-Infinity;
 function render(){const s=api.local(),r=s.rpg;if(!r)return;$('next-goal').textContent=nextGoal(s);const next=JSON.stringify([tab,s.level,s.kills,s.clears,s.progress,s.forge,r.metrics,r.milestones,r.achievements,r.contracts,r.codex,r.nonce,api.blocked()]);if(next===key)return;key=next;for(const b of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-goal-tab]')))b.setAttribute('aria-pressed',String(b.dataset.goalTab===tab));
 const all=$('reward-all') as HTMLButtonElement,total=readyGoals(s).length;
 all.hidden=!total;all.disabled=api.blocked();all.textContent='一次領取 '+total+' 項獎勵 · 每項委託領一輪';
 const nonce=r.nonce;
 all.onclick=()=>{
  if(performance.now()-last<550)return;
  try{
   let n=0;
   if(s!==api.local())throw Error('角色已切換');
   api.transact(d=>{n=claimReady(d,nonce);});last=performance.now();
   $('reward-log').textContent='已領取 '+n+' 項獎勵，進度已儲存。';
  }catch(e){$('reward-log').textContent=(e as Error).message;}
 };
 if(tab==='codex'){$('goals-list').innerHTML=`<p>已發現 ${r.codex.length}／${CODEX.length}</p>`+CODEX.map(c=>`<article class="rpg-card"><strong>${r.codex.includes(c.id)?c.name:'未發現 · '+c.kind}</strong><p>${r.codex.includes(c.id)?'已記錄於異界手札':c.hint}</p></article>`).join('');return;}
 const kind=tab,table=kind==='milestone'?MILESTONES:kind==='contract'?CONTRACTS:ACHIEVEMENTS;
 $('goals-list').innerHTML=table.map(g=>{const v=goalView(s,kind,g.id);return `<article class="rpg-card"><strong>${g.name}${v.count?` · 已領 ${v.count} 次`:''}</strong><p>${Math.min(v.value,v.target)}／${v.target} · ${v.claimed?'已領取':v.ready?'條件完成':'進行中'}</p><small>金幣 ${g.gold}${'dust'in g&&g.dust?`／星塵 ${g.dust}`:''}${'iron'in g&&g.iron?`／符鐵 ${g.iron}`:''}${'core'in g&&g.core?`／星核 ${g.core}`:''}${kind==='milestone'?'／天賦 +1':''}</small><button data-claim="${g.id}" data-goal-kind="${kind}" data-nonce="${r.nonce}" ${api.blocked()||!v.ready?'disabled':''}>${v.claimed?'已領取':'領取獎勵'}</button></article>`;}).join('');}
 root.addEventListener('click',event=>{const b=(event.target as Element).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;if(b.dataset.goalTab){tab=b.dataset.goalTab as any;key='';render();return;}if(!b.dataset.claim||performance.now()-last<500)return;try{api.transact(s=>claimGoal(s,b.dataset.goalKind as GoalKind,b.dataset.claim!,Number(b.dataset.nonce)));last=performance.now();$('goal-feedback').textContent='獎勵已領取並儲存。重複點擊不會重複發放。';}catch(e){$('goal-feedback').textContent=(e as Error).message;}render();});render();return {render};
}
