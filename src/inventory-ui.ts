import {badges} from './outfit';
import {persistSale,persistUndo} from "./inventory-persistence";
import { power, qualities, slots, claimLoot, type Item, type State, type Slot } from './game';
import { allStored, stash, protection, canManuallySell, defaultBulkSelection, sellMany, undoSale, moveStash, saleValue, storageBytes, type SaleReceipt } from './inventory';
import { cleanupRules, quickPlan, listItems, itemReason, type ItemGroup, type CleanupRules } from './quick-inventory';
import { LOOT } from './loot-balance';
import { equipmentIcon } from './visual-ui';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
interface Hooks {local:()=>State;save:()=>boolean;beforeSale:()=>void;scope:()=>unknown;choice:()=>unknown;inspect:(item:Item)=>void;conflict:()=>boolean;changed:()=>void}
export function mountInventoryUI(root:HTMLElement,hooks:Hooks){
 root.classList.add('fast-inventory');
 root.innerHTML=`<div class="panel-head"><span>深淵戰利品 <small id="bag-count"></small></span><button id="batch-mode" aria-pressed="false">批量管理</button></div>
 <div id="inventory-sync-top" class="inventory-sync-notice" hidden><strong></strong><button data-local-sales>僅本機出售，不上傳</button><a href="#cloud-account">前往雲端選檔</a></div><p id="inventory-message" role="status"></p>
 <div class="quick-clean-heading"><button id="quick-clean" class="primary">快速整理</button><button id="smart-clean">查看清單</button><p id="quick-rule-summary"></p></div>
 <div class="storage-switch"><button id="view-bag" aria-pressed="true">背包</button><button id="view-stash" aria-pressed="false">暫存箱</button></div>
 <div class="compact-filters"><label>分類<select id="item-group"><option value="all">全部</option><option value="review">建議查看</option><option value="cleanable">可清理</option><option value="protected">受保護</option></select></label><label>部位<select id="item-slot"><option value="">全部部位</option>${slots.map(s=>`<option>${s}</option>`).join('')}</select></label><label>品質<select id="quality"><option value="-1">全部品質</option>${qualities.map((q,i)=>`<option value="${i}">${q}</option>`).join('')}</select></label><label>排序<select id="sort"><option value="acquired">最新取得</option><option value="delta">同部位戰力差</option><option value="quality">品質高→低</option><option value="level">裝備等級</option></select></label></div>
 <button id="idle-rules" type="button">掛機減負 · 新掉落分解設定</button><details id="inventory-settings"><summary>整理規則與新掉落設定</summary><label>快速整理規則<select id="cleanup-mode"><option value="safe">安全：全面落後的稀有以下</option><option value="low">積極：清空未鎖定稀有以下</option></select></label><label class="high-quality-optin"><input id="cleanup-high" type="checkbox">進階：清理全面落後的高品質裝備</label><p>首次啟用需明確授權；仍保留每部位一件高品質候選，鎖定／特殊用途永不整理。不會自動執行，不改變新掉落規則。</p><label>新掉落自動處理<select id="auto-sell"><option value="0">關閉</option><option value="conservative">保守：普通＋優良</option><option value="smart">智能：再清理全面落後稀有</option><option value="1">沿用舊設定：普通</option><option value="2">沿用舊設定：普通＋優良</option></select></label><p>只處理新掉落；空部位保留升級與屬性取捨候選。</p><button id="sell">快捷出售未鎖定普通</button></details>
 <div id="storage-warning" role="status"></div><div id="pending-loot"></div><p id="list-count" class="tiny"></p><div class="items" id="items"></div><button id="load-more" hidden>再顯示 20 件</button>
 <div class="inventory-dock"><div id="inventory-sync-dock" class="inventory-sync-notice" hidden><strong></strong><button data-local-sales>僅本機出售，不上傳</button><a href="#cloud-account">雲端選檔</a></div><p id="inventory-action-message" role="alert" hidden></p><div id="batch-tools" hidden><div class="batch-select-actions"><button id="select-visible">全選篩選結果</button><button id="clear-selection">取消選取</button></div><span id="selection-summary" role="status"></span><button id="sell-selected" class="primary">出售已選</button><button id="view-selection">查看清單</button></div><div class="sale-undo" id="sale-undo" hidden role="status"><strong id="sale-result"></strong><button id="undo-sale">撤銷</button><small>30 秒內可撤銷；只恢復本次物品，不覆蓋新進度。</small></div></div>`;
 const $=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
 const modal=document.getElementById('modal') as HTMLDialogElement,body=document.getElementById('modal-body')!,actions=document.getElementById('modal-actions')!;
 let quality=-1,slot:Slot|''='',group:ItemGroup='all',sort:'acquired'|'quality'|'level'|'delta'='acquired',source:'bag'|'stash'='bag',limit=20,batch=false;
 const selected=new Set<string>();let receipt:SaleReceipt|undefined,owner=hooks.local(),busy=false,expiry:number|undefined,arm:number|undefined,lastSale=-Infinity,scope=hooks.scope();
 let allowance:{owner:State;scope:unknown;choice:unknown}|undefined;
 const list=()=>source==='bag'?hooks.local().bag:stash(hooks.local());
 const filtered=()=>listItems(hooks.local(),list(),{quality,slot:slot as Slot|'',group,sort});
 const say=(message:string,error=false)=>{$('inventory-message').textContent=message;$('inventory-message').dataset.error=String(error);$('inventory-action-message').textContent=message;$('inventory-action-message').hidden=!error;dockLayout();};
 function dockLayout(){const dock=root.querySelector<HTMLElement>('.inventory-dock')!,nav=document.querySelector('.rpg-nav')?.getBoundingClientRect();root.style.setProperty('--inventory-dock-space',`${dock.getBoundingClientRect().height}px`);root.style.setProperty('--inventory-dock-bottom',`${nav?Math.max(0,innerHeight-nav.top)+8:16}px`);}
 const observer=new ResizeObserver(dockLayout);observer.observe(root.querySelector('.inventory-dock')!);window.addEventListener('resize',dockLayout);
 function changed(){claimLoot(hooks.local());hooks.save();hooks.changed();}
 function localAllowed(){return !hooks.conflict()||!!allowance&&allowance.owner===hooks.local()&&allowance.scope===hooks.scope()&&allowance.choice===hooks.choice();}
 function assertOwner(snapshot:State,token=scope){
  if(hooks.local()!==snapshot||hooks.scope()!==token)throw Error('帳號／存檔已切換，本次操作已取消；安全備份保留');
  if(!localAllowed())throw Error('雲端待選擇：可先選「僅本機出售，不上傳」，或前往雲端選檔');
 }
 function permission(action:()=>void,snapshot=hooks.local(),token=hooks.scope()){
  if(localAllowed())return action();
  say('雲端待選擇：尚未出售。可明確選擇僅存本機，雲端版本不會被覆蓋。',true);
  dialog('<h2>僅在這台裝置整理？</h2><p>雲端待選擇／版本衝突仍保留，這次只出售本機裝備並存入瀏覽器，不會上傳或覆蓋雲端。出售前會建立安全備份，30 秒內可在同一角色撤銷。</p><p>之後載入雲端會取代這份本機角色，屆時仍會先備份最新本機進度。</p><a href="#cloud-account" id="sale-cloud-link">前往雲端選檔</a>','僅本機出售，不上傳',()=>{
   if(hooks.local()!==snapshot||hooks.scope()!==token){modal.close();say('帳號／存檔已切換，請重新操作；未出售',true);return;}
   allowance={owner:snapshot,scope:token,choice:hooks.choice()};modal.close();render();action();
  });
  document.getElementById('sale-cloud-link')!.onclick=()=>modal.close();
 }

 function dialog(html:string,label:string,confirm:()=>void){body.innerHTML=html;actions.innerHTML=`<button id="confirm-sale" class="primary">${label}</button><button id="cancel-sale">取消</button>`;document.getElementById('cancel-sale')!.onclick=()=>modal.close();document.getElementById('confirm-sale')!.onclick=confirm;if(!modal.open)modal.showModal();}
 function submit(ids:string[],snapshot=hooks.local(),token=hooks.scope()){
  if(!localAllowed()){permission(()=>submit(ids,snapshot,token),snapshot,token);return;}
  if(busy)return;busy=true;
  try{assertOwner(snapshot,token);if(!ids.length){say('沒有可出售的裝備。');return;}
   const next=persistSale(snapshot,ids,hooks.save,hooks.beforeSale);receipt=next;lastSale=Date.now();selected.clear();modal.close();
   // A fixed undo control can appear under the second tap of a sale double-tap.
   // Arm it after the existing sale guard window, rather than undoing by accident.
   $<HTMLButtonElement>('undo-sale').disabled=true;if(arm)clearTimeout(arm);
   arm=window.setTimeout(()=>{if(receipt===next&&hooks.local()===snapshot&&hooks.scope()===token)$<HTMLButtonElement>('undo-sale').disabled=false;},310);
   if(expiry)clearTimeout(expiry);expiry=window.setTimeout(()=>{$('sale-undo').hidden=true;dockLayout();},LOOT.undoMs+1);
   say(`已出售 ${next.items.length} 件，獲得 ${next.gold} 金幣。`);changed();
  }catch(e){say((e as Error).message,true);modal.close();}finally{busy=false;}
 }
 function requestSell(ids:string[]){
  const snapshot=hooks.local(),token=hooks.scope(),items=ids.map(id=>allStored(snapshot).find(i=>i.id===id));
  if(!ids.length)return say('請先選取裝備。');
  if(items.some(i=>!i||!canManuallySell(i)))return say('選取內容已變更或包含受保護物品，未出售。',true);
  if(!localAllowed()){permission(()=>requestSell(ids),snapshot,token);return;}
  const high=items.filter((i):i is Item=>!!i&&(i.quality>=3||!!i.setId||!!i.effectId));
  // A sold row moves the next item under the same touch position. Ignore the
  // second tap rather than unexpectedly selling a different item as well.
  if(ids.length===1&&!high.length&&Date.now()-lastSale<300)return;
  if(!high.length){submit([...ids],snapshot,token);return;}
  dialog(`<div class="high-quality-warning" role="alert"><strong>出售高品質／套裝／特殊裝備？</strong><p>史詩 ${high.filter(i=>i.quality===3).length} 件、傳說 ${high.filter(i=>i.quality===4).length} 件，套裝／特殊效果需要明確確認。連同其他手選物品共 ${items.length} 件。</p></div><p>取消會保留整份清單；確認後 30 秒內可嘗試安全撤銷。</p><details><summary>查看這次 ${items.length} 件物品</summary><div class="sale-preview-list">${items.map(i=>`<p>${escape(i!.name)} · ${qualities[i!.quality]}</p>`).join('')}</div></details>`,'確認出售高品質',()=>submit([...ids],snapshot,token));
 }
 function showList(ids:string[]){const s=hooks.local(),items=ids.map(id=>allStored(s).find(i=>i.id===id)).filter((i):i is Item=>!!i);body.innerHTML=`<h2>選配清單 · ${items.length} 件</h2><p>金幣 +${items.reduce((n,i)=>n+saleValue(i),0)}；這不是必要步驟，關閉後可直接出售。</p><div class="sale-preview-list">${items.map(i=>`<p class="q${i.quality}">${escape(i.name)} · ${i.slot} · ${qualities[i.quality]}</p>`).join('')}</div>`;actions.innerHTML='<button id="cancel-sale">關閉清單</button>';document.getElementById('cancel-sale')!.onclick=()=>modal.close();if(!modal.open)modal.showModal();}
 function authorize(rules:CleanupRules){
  const snapshot=hooks.local(),old=cleanupRules(snapshot);
  if(rules.mode===old.mode&&rules.highQuality===old.highQuality)return;
  if(rules.mode==='low'&&old.mode!=='low'||rules.highQuality&&!old.highQuality){
   const warning=rules.highQuality&&!old.highQuality?'您將允許快速整理出售全面落後的史詩／傳說。仍保留每部位一件高品質候選；空部位、鎖定與特殊用途保留。':'此模式會清空未鎖定的普通／優良／稀有，即使某些屬性比目前裝備高，也可能被出售。';
   render();dialog(`<div class="high-quality-warning" role="alert"><strong>明確啟用進階整理規則</strong><p>${warning}</p></div><p>不會現在出售任何物品；不會改動新掉落自動出售設定。之後每次點快速整理會依這個規則直接執行。</p>`,'我了解，啟用此規則',()=>{try{assertOwner(snapshot);snapshot.cleanup=rules;modal.close();hooks.save();render();}catch(e){say((e as Error).message);modal.close();}});
  }else{snapshot.cleanup=rules;hooks.save();render();}
 }
 function render(){
  const s=hooks.local();if(owner!==s||scope!==hooks.scope()){
   const hadReceipt=!!receipt&&!receipt.used;owner=s;scope=hooks.scope();receipt=undefined;allowance=undefined;selected.clear();if(expiry)clearTimeout(expiry);if(arm)clearTimeout(arm);limit=20;
   if(hadReceipt)say('帳號／存檔已切換，先前出售撤銷已失效；出售前備份仍保留。',true);
  }
  for(const id of ['inventory-sync-top','inventory-sync-dock']){
   const el=$(id);el.hidden=!hooks.conflict();
   const reason=(hooks.choice() as {reason?:string}|undefined)?.reason,label=reason==='conflict'?'雲端版本衝突':reason==='account'?'帳號不同，雲端待選擇':'雲端待選擇（尚無續接基準）';
   el.querySelector('strong')!.textContent=label+(localAllowed()?' · 本次僅存本機，不上傳':' · 尚未允許本機出售');
   el.querySelector<HTMLButtonElement>('[data-local-sales]')!.hidden=localAllowed();
  }
  const existing=new Set([...s.bag,...stash(s)].filter(canManuallySell).map(i=>i.id));for(const id of selected)if(!existing.has(id))selected.delete(id);
  const rules=cleanupRules(s),plan=quickPlan(s,list()),clean=new Set(plan.ids),rows=listItems(s,list(),{quality,slot,group,sort},plan),shown=rows.slice(0,limit),chosen=[...s.bag,...stash(s)].filter(i=>selected.has(i.id));
  $('bag-count').textContent=`${s.bag.length}/120 · 暫存 ${stash(s).length}/40`;
  $('quick-clean').textContent=`快速整理：可清理 ${plan.ids.length} 件`;$<HTMLButtonElement>('quick-clean').disabled=!plan.ids.length;
  $('quick-rule-summary').textContent=`${rules.mode==='safe'?'安全：同部位五屬性全面落後':'積極：稀有以下可能含屬性優勢'}${rules.highQuality?' · 已授權清理全面落後高品質':' · 保護史詩／傳說'}。範圍：${source==='bag'?'整個背包':'整個暫存箱'}，不受列表篩選影響。`;
  $<HTMLSelectElement>('cleanup-mode').value=rules.mode;$<HTMLInputElement>('cleanup-high').checked=rules.highQuality;
  $<HTMLSelectElement>('auto-sell').value=s.lootPolicy==='off'?'0':s.lootPolicy??String(s.autoSell);
  $('view-bag').setAttribute('aria-pressed',String(source==='bag'));$('view-stash').setAttribute('aria-pressed',String(source==='stash'));
  $('batch-mode').setAttribute('aria-pressed',String(batch));$('batch-mode').textContent=batch?'結束選取':'批量管理';$('batch-tools').hidden=!batch;
  $('selection-summary').textContent=`已選 ${chosen.length} 件 · +${chosen.reduce((n,i)=>n+saleValue(i),0)} 金幣`;
  $('sell-selected').textContent=`出售已選 ${chosen.length} 件`;$<HTMLButtonElement>('sell-selected').disabled=!chosen.length;
  const messages=[];if(s.bag.length>120)messages.push('舊版超量背包完整保留，沒有截斷。');if(s.pendingLoot)messages.push('背包與暫存箱已滿：1 件戰利品安全待領，探索與離線收益暫停，請整理後領取。');if(s.deferredLoot)messages.push(`另有 ${s.deferredLoot.count} 件離線掉落整理後領取。`);
  const bytes=storageBytes(s);if(bytes>750_000)messages.push('超過雲端 750 KB 安全上限，本機保留；請匯出備份並整理。');if(bytes>LOOT.localMaxBytes-LOOT.localReserveBytes)messages.push('已暫停新掉落以保護過大的舊存檔。');$('storage-warning').textContent=messages.join(' ');
  $('pending-loot').innerHTML=(s.pendingLoot?`<button id="inspect-pending" class="q${s.pendingLoot.quality}">待領：${escape(s.pendingLoot.name)} · 查看／裝備</button>`:'')+((s.pendingLoot||s.deferredLoot)?'<button id="claim-pending">整理後領取</button>':'');
  if(s.pendingLoot)$('inspect-pending').onclick=()=>hooks.inspect(s.pendingLoot!);if(s.pendingLoot||s.deferredLoot)$('claim-pending').onclick=changed;
  $('sale-undo').hidden=!receipt||receipt.used||Date.now()>receipt.expiresAt;if(receipt)$('sale-result').textContent=`已出售 ${receipt.items.length} 件 · +${receipt.gold} 金幣`;
  $('list-count').textContent=`顯示 ${shown.length} / ${rows.length} 件 · 全選包含尚未載入的篩選結果，略過保護品`;
  const focus=(document.activeElement as HTMLElement)?.closest<HTMLElement>('[data-item]')?.dataset.item;
  $('idle-rules').onclick=()=>{
    $<HTMLDetailsElement>('inventory-settings').open=true;
    const target=document.getElementById('auto-dismantle')!;
    target.focus();target.scrollIntoView({block:'center'});
  };
  $('items').innerHTML=shown.map(i=>{const delta=power(i)-power(s.gear[i.slot]);return `<div class="loot-row compact-loot"><button class="item q${i.quality}${selected.has(i.id)?' selected-item':''}" data-item="${escape(i.id)}" ${batch?`aria-pressed="${selected.has(i.id)}" ${!canManuallySell(i)?'disabled':''}`:''}>${batch?`<span class="selection-mark" aria-hidden="true">${selected.has(i.id)?'☑':'☐'}</span>`:equipmentIcon(i.slot)}<span class="item-copy"><strong class="item-name">${i.locked?'🔒 ':''}${escape(i.name)}</strong><small>${qualities[i.quality]} · ${i.slot} · ${i.cycle?`第${i.cycle}輪`:'舊版'}／${i.level}層</small>${badges(s,i)}<span class="power-delta ${delta>=0?'positive':'negative'}">同部位估值 ${delta>=0?'+':''}${delta} · ${itemReason(s,i,clean)}</span></span></button><button class="quick-sell" data-sell="${escape(i.id)}" ${!canManuallySell(i)?'disabled':''} aria-label="出售 ${escape(i.name)}">出售</button>${source==='stash'?`<button data-move="${escape(i.id)}" ${s.bag.length>=120?'disabled':''}>移入</button>`:''}</div>`;}).join('')||'<div class="empty">沒有符合條件的裝備。</div>';
  if(focus)Array.from(root.querySelectorAll<HTMLElement>('[data-item]')).find(el=>el.dataset.item===focus)?.focus({preventScroll:true});$('load-more').hidden=shown.length>=rows.length;dockLayout();
 }
 $('items').onclick=e=>{const t=e.target as HTMLElement,id=t.closest<HTMLElement>('[data-sell]')?.dataset.sell,move=t.closest<HTMLElement>('[data-move]')?.dataset.move;if(id){requestSell([id]);return;}if(move){if(moveStash(hooks.local(),move))changed();return;}const pick=t.closest<HTMLElement>('[data-item]')?.dataset.item,i=list().find(i=>i.id===pick);if(!i)return;if(batch){if(!canManuallySell(i))return;selected.has(i.id)?selected.delete(i.id):selected.add(i.id);render();}else hooks.inspect(i);};
 $('batch-mode').onclick=()=>{batch=!batch;if(!batch)selected.clear();render();};$('select-visible').onclick=()=>{for(const id of defaultBulkSelection(filtered()))selected.add(id);render();};$('clear-selection').onclick=()=>{selected.clear();render();};
 $('sell-selected').onclick=()=>requestSell([...selected]);$('view-selection').onclick=()=>showList([...selected]);$('smart-clean').onclick=()=>showList(quickPlan(hooks.local(),list()).ids);
 $('quick-clean').onclick=()=>{const s=hooks.local(),plan=quickPlan(s,list());submit(plan.ids,s);};$('sell').onclick=()=>requestSell(hooks.local().bag.filter(i=>i.quality===0&&canManuallySell(i)).map(i=>i.id));
 $('undo-sale').onclick=()=>{
  if(scope!==hooks.scope()){render();say('帳號已切換，先前撤銷憑證已失效；未更動裝備與金幣',true);return;}
  if(!receipt||Date.now()-lastSale<300)return;const prior=receipt,snapshot=hooks.local(),token=hooks.scope();
  const undo=()=>{try{assertOwner(snapshot,token);if(receipt!==prior)throw Error('撤銷憑證已失效');persistUndo(snapshot,prior,hooks.save,hooks.beforeSale);lastSale=-Infinity;if(expiry)clearTimeout(expiry);if(arm)clearTimeout(arm);say('已撤銷本次出售；新掉落、經驗與進度保留。');changed();}catch(e){say((e as Error).message,true);}};
  if(!localAllowed()){say('雲端待選擇：撤銷也只存本機，請明確確認。',true);permission(undo,snapshot,token);}else undo();
 };
 root.querySelectorAll<HTMLButtonElement>('[data-local-sales]').forEach(button=>button.onclick=()=>permission(()=>{say('已允許本機出售／撤銷，雲端上傳仍停止。');render();}));
 $('view-bag').onclick=()=>{source='bag';selected.clear();limit=20;render();};$('view-stash').onclick=()=>{source='stash';selected.clear();limit=20;render();};$('load-more').onclick=()=>{limit+=20;render();};
 $('quality').onchange=()=>{quality=Number($<HTMLSelectElement>('quality').value);limit=20;render();};$('sort').onchange=()=>{sort=$<HTMLSelectElement>('sort').value as typeof sort;limit=20;render();};$('item-slot').onchange=()=>{slot=$<HTMLSelectElement>('item-slot').value as Slot;limit=20;render();};$('item-group').onchange=()=>{group=$<HTMLSelectElement>('item-group').value as ItemGroup;limit=20;render();};
 $('cleanup-mode').onchange=()=>authorize({...cleanupRules(hooks.local()),mode:$<HTMLSelectElement>('cleanup-mode').value as CleanupRules['mode']});$('cleanup-high').onchange=()=>authorize({...cleanupRules(hooks.local()),highQuality:$<HTMLInputElement>('cleanup-high').checked});
 $('auto-sell').onchange=()=>{const s=hooks.local(),value=$<HTMLSelectElement>('auto-sell').value;if(value==='1'||value==='2'){delete s.lootPolicy;s.autoSell=Number(value) as 1|2;}else{s.lootPolicy=value==='0'?'off':value as 'conservative'|'smart';s.autoSell=value==='0'?0:2;}hooks.save();render();};
 return {render,sell:requestSell,selectedIds:()=>[...selected],hasPendingUndo:()=>!!receipt&&!receipt.used&&Date.now()<=receipt.expiresAt,invalidate(){selected.clear();receipt=undefined;allowance=undefined;if(expiry)clearTimeout(expiry);if(arm)clearTimeout(arm);}};
}
