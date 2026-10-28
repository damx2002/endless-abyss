import { inventory, power, qualities, claimLoot, type Item, type State, type Stats, type SortOrder } from './game';
import { allStored, stash, protection, dominated, defaultBulkSelection, cleanPreview, sellMany, undoSale, moveStash, saleValue, storageBytes, type SaleReceipt } from './inventory';
import { LOOT } from './loot-balance';
import { equipmentIcon } from './visual-ui';
const escape = (s:string) => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const labels:Record<keyof Stats,string> = {hp:'生命',atk:'攻擊',def:'防禦',crit:'暴擊率',critDmg:'暴擊傷害'};
const fmt = (k:keyof Stats,n:number) => k==='crit'||k==='critDmg'?`${+(n*100).toFixed(2)}%`:String(Math.round(n));
interface Hooks { local:()=>State; save:()=>void; inspect:(item:Item)=>void; conflict:()=>boolean; changed:()=>void; }
export function mountInventoryUI(root:HTMLElement,hooks:Hooks) {
  root.innerHTML=`<div class="panel-head"><span>深淵戰利品 <span class="tiny" id="bag-count"></span></span><button id="batch-mode" aria-pressed="false">批量管理</button></div>
  <div class="inventory-actions"><button id="smart-clean">智能清理預覽</button><button id="sell">出售普通裝備</button></div>
  <div class="bag-tools"><label>品質<select id="quality"><option value="-1">全部</option>${qualities.map((q,i)=>`<option value="${i}">${q}</option>`).join('')}</select></label><label>排序<select id="sort"><option value="acquired">取得順序（新→舊）</option><option value="quality">品質（高→低）</option><option value="level">裝備等級（高→低）</option></select></label><label>新掉落自動處理<select id="auto-sell"><option value="0">關閉</option><option value="conservative">保守：普通＋優良</option><option value="smart">智能：再清理全面落後稀有</option><option value="1">沿用舊設定：普通</option><option value="2">沿用舊設定：普通＋優良</option></select></label></div>
  <p class="tiny bag-note">只處理新掉落，不會自動清理舊背包。空缺部位會保留升級與屬性取捨候選；只有被現存同部位候選全面壓過才依設定出售。史詩、傳說、鎖定與特殊用途永不自動出售。</p>
  <div class="storage-switch"><button id="view-bag" aria-pressed="true">背包</button><button id="view-stash" aria-pressed="false">暫存箱</button></div>
  <div id="storage-warning" role="status"></div><div id="pending-loot"></div>
  <div id="batch-tools" hidden><div class="inventory-actions"><button id="select-visible">全選目前結果</button><button id="clear-selection">取消選取</button></div><p class="tiny">全選略過史詩、傳說、鎖定及特殊用途；未鎖定高品質裝備須逐件選取並再次確認。</p><p id="selection-summary" role="status"></p><button id="sell-selected" class="primary">預覽批量出售</button></div>
  <div class="sale-undo" id="sale-undo" hidden><span id="sale-result"></span><button id="undo-sale">撤銷本次出售</button><small>30 秒內；容量、金幣或同步衝突時會安全拒絕，不回復整份存檔。</small></div><p id="inventory-message" role="status"></p><div class="items" id="items"></div>`;
  const $=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
  let filter=-1,sort:SortOrder='acquired',source:'bag'|'stash'='bag',batch=false;
  const selected=new Set<string>();let receipt:SaleReceipt|undefined;let owner=hooks.local();
  const list=()=>source==='bag'?hooks.local().bag:stash(hooks.local());
  const visible=()=>inventory(list(),filter,sort);
  const say=(message:string)=>{$('inventory-message').textContent=message;};
  function changed() { claimLoot(hooks.local()); hooks.save(); hooks.changed(); }
  function showSale(ids:string[],smart=false) {
    const s=hooks.local(),snapshot=s;
    const items=ids.map(id=>allStored(s).find(i=>i.id===id)).filter((i):i is Item=>!!i);
    if(!items.length){say('沒有可出售的裝備。');return;}
    const counts=qualities.map((q,i)=>`${q} ${items.filter(v=>v.quality===i).length} 件`).join(' · ');
    const dialog=document.getElementById('modal') as HTMLDialogElement;
    const body=document.getElementById('modal-body')!,actions=document.getElementById('modal-actions')!;
    const plan=smart?cleanPreview(s,visible()):undefined;
    const highQuality=items.filter(i=>i.quality>=3);
    body.innerHTML=`<p class="label">${smart?'智能清理預覽':'批量出售預覽'}</p><h2>出售 ${items.length} 件 · +${items.reduce((n,i)=>n+saleValue(i),0)} 金幣</h2><p>${counts}</p><p>${smart?'只標記同部位五項屬性皆不優於已裝備、至少一項更差的稀有以下裝備；不依戰力分數刪除。':'僅出售本次明確選取的裝備。'}</p>${plan?`<p>保留：${Object.entries(plan.retained).map(([k,n])=>`${k} ${n} 件`).join(' · ')||'無'}</p>`:''}<p class="tiny">預覽不改動角色。鎖定與已穿戴裝備不可出售；期間新掉落不會加入本次清單。</p><div class="sale-preview-list">${items.map(i=>`<p class="q${i.quality}">${escape(i.name)} · ${i.slot} · ${qualities[i.quality]}</p>`).join('')}</div>`;
    actions.innerHTML='<button id="confirm-sale" class="primary">確認出售本次清單</button><button id="cancel-sale">取消</button>';
    if(highQuality.length)body.insertAdjacentHTML('afterbegin',`<div class="high-quality-warning" role="alert"><strong>警告：即將出售史詩／傳說裝備</strong><p>史詩 ${highQuality.filter(i=>i.quality===3).length} 件、傳說 ${highQuality.filter(i=>i.quality===4).length} 件。這些是您逐件選取的高品質物品；確認出售時還需再次確認。</p></div>`);
    document.getElementById('cancel-sale')!.onclick=()=>dialog.close();
    document.getElementById('confirm-sale')!.onclick=()=>{
      try {
        if(hooks.local()!==snapshot || hooks.conflict())throw Error('存檔已切換或雲端待選擇，請重新預覽');
        if(smart){const eligible=new Set(cleanPreview(s,visible()).ids);if(ids.some(id=>!eligible.has(id)))throw Error('裝備或比較基準已改變，請重新預覽');}
        if(highQuality.length&&!confirm(`再次確認：確定出售這份清單中的史詩 ${highQuality.filter(i=>i.quality===3).length} 件、傳說 ${highQuality.filter(i=>i.quality===4).length} 件及其他選取裝備？取消將保留整份清單。`))return;
        receipt=sellMany(s,ids);selected.clear();dialog.close();
        say(`已出售 ${receipt.items.length} 件，獲得 ${receipt.gold} 金幣。`);changed();
      }catch(e){say((e as Error).message);dialog.close();}
    };
    if(!dialog.open)dialog.showModal();
  }
  function render() {
    const s=hooks.local();
    if(owner!==s){owner=s;receipt=undefined;selected.clear();}
    const current=new Set([...s.bag,...stash(s)].filter(i=>!i.locked).map(i=>i.id));
    for(const id of selected)if(!current.has(id))selected.delete(id);
    $('bag-count').textContent=`背包 ${s.bag.length}/${LOOT.bagCapacity} · 暫存 ${stash(s).length}/${LOOT.stashCapacity}`;
    $('view-bag').setAttribute('aria-pressed',String(source==='bag'));$('view-stash').setAttribute('aria-pressed',String(source==='stash'));
    $('batch-mode').setAttribute('aria-pressed',String(batch));$('batch-mode').textContent=batch?'結束批量管理':'批量管理';$('batch-tools').hidden=!batch;
    $<HTMLSelectElement>('auto-sell').value=s.lootPolicy==='off'?'0':s.lootPolicy??String(s.autoSell);
    const chosen=[...s.bag,...stash(s)].filter(i=>selected.has(i.id));
    $('selection-summary').textContent=`已選 ${chosen.length} 件 · 預計 +${chosen.reduce((n,i)=>n+saleValue(i),0)} 金幣`;
    $<HTMLButtonElement>('sell-selected').disabled=!chosen.length;
    const messages=[];
    if(s.bag.length>LOOT.bagCapacity)messages.push('舊版超量背包已完整保留，不截斷；整理至容量內後才接收新物品。');
    if(s.pendingLoot)messages.push('背包與暫存箱已滿：1 件戰利品安全待領，新戰鬥與離線收益已暫停，請整理後領取。');
    if(s.deferredLoot)messages.push(`另有 ${s.deferredLoot.count} 件離線掉落待生成，保留原樓層／輪迴，不會重複發獎。`);
    const bytes=storageBytes(s);if(bytes>750_000)messages.push('超過雲端 750 KB 安全上限：本機保留，請匯出備份並整理後再同步。');
    else if(bytes>650_000)messages.push('存檔接近雲端安全上限，建議先匯出備份。');
    if(bytes>LOOT.localMaxBytes-LOOT.localReserveBytes)messages.push('舊存檔接近本機接收上限，已暫停新戰利品；原資料完整保留，請先匯出備份並整理。');
    $('storage-warning').textContent=messages.join(' ');
    $('pending-loot').innerHTML=(s.pendingLoot?`<button id="inspect-pending" class="q${s.pendingLoot.quality}">待領：${escape(s.pendingLoot.name)} · ${qualities[s.pendingLoot.quality]} · 查看／裝備</button>`:'')+((s.pendingLoot||s.deferredLoot)?'<button id="claim-pending">整理後領取</button>':'');
    if(s.pendingLoot)$('inspect-pending').onclick=()=>hooks.inspect(s.pendingLoot!);
    if(s.pendingLoot||s.deferredLoot)$('claim-pending').onclick=()=>{claimLoot(s);changed();};
    $('sale-undo').hidden=!receipt||receipt.used||Date.now()>receipt.expiresAt;
    if(receipt)$('sale-result').textContent=`本次出售 ${receipt.items.length} 件 · +${receipt.gold} 金幣`;
    const focus=(document.activeElement as HTMLElement)?.closest<HTMLElement>('[data-item]')?.dataset.item;
    $('items').innerHTML=visible().map(i=>{
      const delta=power(i)-power(s.gear[i.slot]),behind=dominated(i,s.gear[i.slot]);
      return `<div class="loot-row"><button class="item q${i.quality}${selected.has(i.id)?' selected-item':''}" data-item="${escape(i.id)}" ${batch?`aria-pressed="${selected.has(i.id)}" ${i.locked?'disabled':''}`:''}>${batch?`<span class="selection-mark" aria-hidden="true">${i.locked?'🔒':selected.has(i.id)?'☑':'☐'}</span>`:equipmentIcon(i.slot)}<span class="item-copy"><strong class="item-name">${i.locked?'<span class="lock-label">🔒 已鎖定</span> ':''}${escape(i.name)}</strong><small>${qualities[i.quality]} · ${i.slot} · 地下 ${i.level} 層${i.cycle?` · 第 ${i.cycle} 輪`:' · 舊版裝備'}</small><span class="item-summary">${Object.entries(i.stats).filter(([,n])=>n>0).map(([k,n])=>`${labels[k as keyof Stats]} +${fmt(k as keyof Stats,n)}`).join(' · ')}</span><span class="power-delta ${delta>=0?'positive':'negative'}">${behind?'屬性全面落後':delta>0?'戰力參考較高':'屬性取捨／有潛力'} · 估值 ${delta>=0?'+':''}${delta}</span>${protection(i)?`<small class="protected-label">自動保留：${protection(i)}</small>`:''}</span><span class="item-open">${batch?'選取':'比較 ›'}</span></button>${source==='stash'?`<button class="move-stash" data-move="${escape(i.id)}" ${s.bag.length>=LOOT.bagCapacity?'disabled':''}>移入背包</button>`:''}</div>`;
    }).join('')||'<div class="empty">沒有符合條件的裝備。可切換背包／暫存箱或調整品質。</div>';
    if(focus)Array.from(root.querySelectorAll<HTMLElement>('[data-item]')).find(el=>el.dataset.item===focus)?.focus({preventScroll:true});
  }
  $('items').onclick=e=>{
    const target=e.target as HTMLElement,move=target.closest<HTMLElement>('[data-move]')?.dataset.move;
    if(move){if(moveStash(hooks.local(),move))changed();return;}
    const id=target.closest<HTMLElement>('[data-item]')?.dataset.item,item=list().find(i=>i.id===id);if(!item)return;
    if(batch){if(item.locked)return;selected.has(item.id)?selected.delete(item.id):selected.add(item.id);render();}else hooks.inspect(item);
  };
  $('batch-mode').onclick=()=>{batch=!batch;if(!batch)selected.clear();render();};
  $('select-visible').onclick=()=>{for(const id of defaultBulkSelection(visible()))selected.add(id);render();};
  $('clear-selection').onclick=()=>{selected.clear();render();};
  $('sell-selected').onclick=()=>showSale([...selected]);
  $('smart-clean').onclick=()=>{
    const plan=cleanPreview(hooks.local(),visible());
    if(!plan.ids.length){say(`沒有全面落後且可清理的裝備。保留：${Object.entries(plan.retained).map(([k,n])=>`${k} ${n} 件`).join(' · ')}`);return;}
    showSale(plan.ids,true);
  };
  // Preserve the original quick common-sale action with one native confirmation.
  $('sell').onclick=()=>{
    const ids=hooks.local().bag.filter(i=>i.quality===0&&!i.locked&&!protection(i)).map(i=>i.id);
    if(!ids.length||!confirm(`出售 ${ids.length} 件未鎖定普通裝備？可於 30 秒內嘗試安全撤銷。`))return;
    try{if(hooks.conflict())throw Error('請先處理雲端存檔選擇');receipt=sellMany(hooks.local(),ids);changed();}catch(e){say((e as Error).message);}
  };
  $('undo-sale').onclick=()=>{if(!receipt)return;try{undoSale(hooks.local(),receipt,hooks.conflict());say('已撤銷本次出售；期間新經驗、掉落及進度保留。');changed();}catch(e){say((e as Error).message);}};
  $('view-bag').onclick=()=>{source='bag';selected.clear();render();};$('view-stash').onclick=()=>{source='stash';selected.clear();render();};
  $('quality').onchange=()=>{filter=Number($<HTMLSelectElement>('quality').value);render();};
  $('sort').onchange=()=>{sort=$<HTMLSelectElement>('sort').value as SortOrder;render();};
  $('auto-sell').onchange=()=>{
    const s=hooks.local(),value=$<HTMLSelectElement>('auto-sell').value;
    if(value==='1'||value==='2'){delete s.lootPolicy;s.autoSell=Number(value) as 1|2;}
    else{s.lootPolicy=value==='0'?'off':value as 'conservative'|'smart';s.autoSell=value==='0'?0:2;}
    hooks.save();render();say('設定已儲存；只影響之後新掉落。');
  };
  return {render, invalidate(){selected.clear();receipt=undefined;}};
}
