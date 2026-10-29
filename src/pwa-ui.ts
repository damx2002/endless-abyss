declare const __BUILD_ID__:string;
interface InstallPrompt extends Event{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
export interface PwaPort {blocked:()=>string|undefined;flush:()=>Promise<boolean>;freeze:()=>void;unfreeze:()=>void}
export function mountPwaUI(root:HTMLElement,api:PwaPort){
 root.innerHTML=`<h2>安裝與離線遊玩</h2><p id="pwa-mode"></p><p class="tiny">版本 ${__BUILD_ID__} · 安裝前請先匯出 JSON 備份。同一瀏覽器的網頁與 PWA 通常共用本機資料；Chrome 與 Samsung Internet 等不同瀏覽器不保證共用，請透過雲端或 JSON 轉移。</p><button id="pwa-install" hidden>安裝無盡深淵</button><button id="pwa-check-update">檢查更新</button><a href="#save-backup">前往匯出備份</a><p id="pwa-status" role="status">準備離線資源…</p><p class="tiny">Android Chrome：選單 → 安裝應用程式／加到主畫面。離線只在本機遊玩，重新上線再依原有版本檢查同步。關閉後不會持續執行戰鬥。</p>`;
 const $=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
 const banner=document.createElement('aside');banner.id='pwa-update-banner';banner.className='pwa-update-banner';banner.hidden=true;banner.innerHTML='<strong>遊戲新版本已準備好</strong><p id="pwa-update-reason">更新前會安全儲存。請先完成出售撤銷與雲端選檔。</p><button id="pwa-update-now">現在更新</button><button id="pwa-update-later">稍後更新</button>';document.body.append(banner);
 let prompt:InstallPrompt|undefined,registration:ServiceWorkerRegistration|undefined,updating=false;
 const mode=()=>{$('pwa-mode').textContent=matchMedia('(display-mode: standalone)').matches?'獨立視窗模式 · 沿用既有角色':'瀏覽器模式 · 可安裝到主畫面';};mode();matchMedia('(display-mode: standalone)').addEventListener('change',mode);
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event as InstallPrompt;$('pwa-install').hidden=false;});
 window.addEventListener('appinstalled',()=>{$('pwa-install').hidden=true;$('pwa-status').textContent='已安裝；角色與裝備保留。建議再次匯出備份。';});
 $('pwa-install').onclick=async()=>{if(!prompt)return;try{await prompt.prompt();const choice=await prompt.userChoice;$('pwa-status').textContent=choice.outcome==='accepted'?'已接受安裝，請由桌面開啟遊戲。':'已取消安裝，可繼續在瀏覽器遊玩。';prompt=undefined;$('pwa-install').hidden=true;}catch{$('pwa-status').textContent='此瀏覽器未完成安裝；可從瀏覽器選單加到主畫面。';}};
 const show=()=>{if(registration?.waiting)banner.hidden=false;};
 document.getElementById('pwa-update-later')!.onclick=()=>{banner.hidden=true;$('pwa-status').textContent='已延後更新；目前版本繼續遊玩，可稍後按「檢查更新」。';};
 document.getElementById('pwa-update-now')!.onclick=async()=>{
  if(updating||!registration?.waiting)return;const reason=api.blocked();if(reason){document.getElementById('pwa-update-reason')!.textContent=reason;return;}
  updating=true;api.freeze();
  try{if(!await api.flush())throw Error('本機存檔未能安全完成，已取消更新。');const blocked=api.blocked();if(blocked)throw Error(blocked);registration.waiting.postMessage({type:'SKIP_WAITING'});}catch(e){updating=false;api.unfreeze();document.getElementById('pwa-update-reason')!.textContent=(e as Error).message;}
 };
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{if(updating)location.reload();});
 $('pwa-check-update').onclick=async()=>{if(!registration){$('pwa-status').textContent='目前無已註冊的離線版本。請使用 HTTPS 正式建置。';return;}try{await registration.update();show();if(!registration.waiting)$('pwa-status').textContent='已檢查更新；下載中的新版完成後會通知。';}catch{$('pwa-status').textContent='目前離線或檢查失敗；原版本與本機進度繼續可用。';}};
 if(import.meta.env.PROD&&'serviceWorker'in navigator){void navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL}).then(async reg=>{
  registration=reg;show();const changed=()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'){if(navigator.serviceWorker.controller)show();else $('pwa-status').textContent='離線資源已準備完成；可斷網重新開啟。';}if(worker.state==='redundant')$('pwa-status').textContent='新版下載未完成；保留原版，連線後可重試。';});};reg.addEventListener('updatefound',changed);if(reg.installing)changed();await navigator.serviceWorker.ready;$('pwa-status').textContent='離線資源已準備完成；可斷網重新開啟。';
 }).catch(()=>{$('pwa-status').textContent='離線安裝未完成；遊戲仍可遊玩。請檢查網路、HTTPS 與瀏覽器儲存空間。';});}
 else $('pwa-status').textContent='開發預覽未啟用離線快取；正式建置會啟用 PWA。';
 return {isUpdating:()=>updating};
}
