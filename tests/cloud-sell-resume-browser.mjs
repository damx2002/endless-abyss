import {parseSave} from '../src/game.ts';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {openTab,blockProduction} from './navigation.mjs';
import {fixture,item} from './inventory-fixture.mjs';
const KEY='endless-abyss-v1',CURSOR=KEY+'-cloud-resume',output='.local/issue13-validation';await fs.mkdir(output,{recursive:true});
const base=process.env.RESUME_TEST_URL||'http://127.0.0.1:4197/endless-abyss/';
const server=process.env.RESUME_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4197','--strictPort'],{stdio:'ignore'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const digest=s=>createHash('sha256').update(JSON.stringify(canonical({...s,savedAt:0}))).digest('hex');
const seed=parseSave(JSON.stringify(fixture));seed.floor=2;seed.battle=1;seed.bag=[item('single',0),item('batch-a',1),item('batch-b',2),item('quick',0),item('locked',0,'頭盔',{locked:true}),item('legendary',4),item('sidegrade',1,'武器',{stats:{hp:0,atk:999,def:0,crit:0,critDmg:0}})];
const user=uid=>({uid,email:uid+'@example.test',displayName:'續接測試騎士',emailVerified:true,isAnonymous:false,providerData:[{providerId:'google.com'}]});
const adapter=`import {RevisionConflict} from '/endless-abyss/src/cloud-sync.ts';
export const configured=true;
export function startFirebase(changed){let current=null;const make=uid=>({uid,email:uid+'@example.test',displayName:'續接測試騎士',emailVerified:true,isAnonymous:false,providerData:[{providerId:'google.com'}]});
 const login=async()=>{const uid=localStorage.getItem('qa-next-uid')||'alice';localStorage.setItem('qa-auth-uid',uid);current=make(uid);changed(current)};
 const request=async(method,uid,body)=>{const r=await fetch('/__resume_cloud?uid='+encodeURIComponent(uid),{method,body:body?JSON.stringify(body):undefined});const v=await r.json();if(r.status===409)throw new RevisionConflict(v);if(!r.ok)throw Object.assign(Error('offline'),{code:'unavailable'});return v;};
 return {ready:async()=>{},current:()=>current,observe:()=>{setTimeout(()=>{const uid=localStorage.getItem('qa-auth-uid');current=uid?make(uid):null;changed(current)},Number(localStorage.getItem('qa-auth-delay')||0));},redirectResult:async()=>{},login,logout:async()=>{localStorage.removeItem('qa-auth-uid');current=null;changed(null)},port:uid=>({read:()=>request('GET',uid),write:(payload,expected)=>request('POST',uid,{payload,expected})}),emailLogin:login,register:async()=>{},verifyEmail:async()=>{},refresh:async()=>changed(current),resetEmail:async()=>{},rename:async()=>{},linkPassword:async()=>{},linkGoogle:async()=>{},redirect:async()=>{}};}
`;
const report={date:new Date().toISOString(),productionWrites:0,sizes:[],scenarios:[]};
async function create(viewport,{cursor=true,remoteGold=seed.gold,uid='alice',offline=false,authDelay=0,auth=true,disabled=false,corrupt=false}={}){
 const c=await browser.newContext({viewport,isMobile:viewport.width<760,hasTouch:viewport.width<760});await blockProduction(c);
 let records=new Map([['alice',{revision:7,payload:JSON.stringify({...seed,gold:remoteGold,savedAt:Date.now()}),updatedAt:1}],['bob',{revision:1,payload:JSON.stringify({...seed,gold:88888,savedAt:Date.now()}),updatedAt:1}]]),writes=0,fail=offline;
 const initialCursor={version:1,uid:'alice',revision:7,base:digest(seed),local:digest(seed)};
 await c.addInitScript(({seed,cursor,initialCursor,uid,authDelay,auth,corrupt})=>{
  if(sessionStorage.getItem('resume-fixture'))return;sessionStorage.setItem('resume-fixture','1');localStorage.setItem('endless-abyss-v1',corrupt?'{damaged-save':JSON.stringify({...seed,savedAt:Date.now()}));
  if(cursor)localStorage.setItem('endless-abyss-v1-cloud-resume',JSON.stringify(initialCursor));
  if(auth)localStorage.setItem('qa-auth-uid',uid);localStorage.setItem('qa-auth-delay',String(authDelay));
 },{seed,cursor,initialCursor,uid,authDelay,auth,corrupt});
 await c.route('**/src/firebase.ts*',r=>r.fulfill({contentType:'application/javascript',body:disabled?`export const configured=false;export function startFirebase(){throw Error('disabled SDK must not start')}`:adapter}));
 await c.route('**/__resume_cloud?*',r=>{
  if(fail)return r.fulfill({status:503,json:{}});
  const uid=new URL(r.request().url()).searchParams.get('uid'),record=records.get(uid)??null;
  if(r.request().method()==='GET')return r.fulfill({json:record});
  const body=JSON.parse(r.request().postData());if((record?.revision??null)!==body.expected)return r.fulfill({status:409,json:record});
  writes++;const next={revision:(body.expected??0)+1,payload:body.payload,updatedAt:Date.now()};records.set(uid,next);return r.fulfill({json:next});
 });
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('#stage[data-ready=true]').waitFor();if(!corrupt)await p.locator('#pause').click();
 return {p,c,errors,get writes(){return writes},get remote(){return records.get(uid)},set remote(r){records.set(uid,r)},set fail(value){fail=value},records};
}
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
async function status(p,text){await p.waitForFunction(text=>document.querySelector('#cloud-status').textContent.includes(text),text);}
async function saleAndUndo(p,id){const before=await saved(p);await p.locator(`[data-sell="${id}"]`).click();assert.ok(!(await saved(p)).bag.some(i=>i.id===id));await p.locator('#undo-sale').click();const after=await saved(p);assert.equal(after.gold,before.gold);assert.deepEqual(after.bag,before.bag);}
try{
 let ready=false;for(let n=0;n<100;n++){try{if((await fetch(base)).ok){ready=true;break;}}catch{}await delay(100)}assert.ok(ready);
 for(const [name,viewport] of [['phone360',{width:360,height:800}],['phone390',{width:390,height:844}],['desktop',{width:1440,height:1000}]]){
  const f=await create(viewport),{p}=f;
  for(let n=0;n<5;n++){
   if(n){await p.reload();await p.locator('#stage[data-ready=true]').waitFor({state:'attached'});await openTab(p,'adventure');await p.locator('#pause').click();}
   await status(p,'安全續接');assert.equal(await p.locator('#cloud-choice').isHidden(),true);await openTab(p,'inventory');
   await saleAndUndo(p,'single');
   await p.locator('#batch-mode').click();await p.locator('[data-item="batch-a"]').click();await p.locator('[data-item="batch-b"]').click();const before=await saved(p);await p.locator('#sell-selected').click();assert.ok(!(await saved(p)).bag.some(i=>i.id==='batch-a'));await p.locator('#undo-sale').click();assert.equal((await saved(p)).gold,before.gold);await p.locator('#batch-mode').click();
   await p.locator('#quick-clean').click();assert.ok((await saved(p)).bag.some(i=>i.id==='legendary'));assert.ok((await saved(p)).bag.some(i=>i.id==='locked'));assert.ok((await saved(p)).bag.some(i=>i.id==='sidegrade'));await p.locator('#undo-sale').click();
   await p.waitForFunction(()=>localStorage.getItem('endless-abyss-v1-cloud-resume')?.includes('revision'));await p.waitForTimeout(100);
   assert.equal(f.writes,0,'five restarts never require/upload local selection');assert.equal(f.remote.revision,7);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(f.errors,[]);await p.screenshot({path:`${output}/${name}-resumed.png`});report.sizes.push({name,reopens:5,singleBatchQuickAndUndo:true,forcedUploads:0,noOverflow:true});await f.c.close();
 }
 // Unbound local/cloud divergence: authorization is local-only, not cloud choice.
 const f=await create({width:390,height:844},{cursor:false,remoteGold:123456}),{p}=f;await status(p,'請選擇');await openTab(p,'inventory');assert.equal(await p.locator('#inventory-sync-top').isVisible(),true);assert.equal(await p.locator('#inventory-sync-dock').isVisible(),true);
 const remote=JSON.stringify(f.remote),before=await saved(p);await p.locator('[data-sell="single"]').click();assert.ok((await p.locator('#confirm-sale').textContent()).includes('僅本機'));assert.deepEqual((await saved(p)).bag,before.bag);await p.locator('#confirm-sale').click();assert.equal(f.writes,0);assert.equal(JSON.stringify(f.remote),remote);assert.equal(await p.locator('#cloud-choice').isHidden(),true); // panel hidden by navigation, choice itself remains mounted
 assert.ok((await p.locator('#inventory-sync-top').textContent()).includes('本次僅存本機'));assert.equal((await p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1-before-local-sale')))).bag.length,before.bag.length);
 await p.locator('#undo-sale').click();assert.equal((await saved(p)).gold,before.gold);await p.screenshot({path:`${output}/phone390-local-only.png`});
 await p.locator('#quick-clean').click();await p.locator('#undo-sale').click();await p.locator('#batch-mode').click();await p.locator('[data-item="batch-a"]').click();await p.locator('#sell-selected').click();await p.locator('#undo-sale').click();await p.locator('#batch-mode').click();
 await p.locator('[data-sell="legendary"]').click();assert.ok((await p.locator('#modal-body').textContent()).includes('出售高品質'));await p.locator('#cancel-sale').click();assert.ok((await saved(p)).bag.some(i=>i.id==='legendary'));
 await p.locator('[data-sell="single"]').click();const latest=await saved(p);await openTab(p,'settings');await p.locator('#cloud-sync').click();assert.equal(f.writes,0);p.once('dialog',d=>d.accept());await p.locator('#keep-cloud').click();await status(p,'已載入');const backup=await p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1-before-cloud')));assert.equal(backup.gold,latest.gold);assert.deepEqual(backup.bag,latest.bag);await openTab(p,'inventory');assert.equal(await p.locator('#undo-sale').isVisible(),false);assert.equal(JSON.stringify(f.remote),remote);assert.deepEqual(f.errors,[]);await f.c.close();report.scenarios.push('first choice: explicit local-only single/batch/quick sale+undo; protected high confirmation; no remote writes; latest backup on cloud load');
 // Known newer revision is a conflict; it cannot be dismissed by selling locally.
 const conflict=await create({width:360,height:800},{remoteGold:888});conflict.remote={...conflict.remote,revision:8};await conflict.p.reload();await conflict.p.locator('#stage[data-ready=true]').waitFor({state:'attached'});await openTab(conflict.p,'adventure');await conflict.p.locator('#pause').click();await status(conflict.p,'其他裝置');await openTab(conflict.p,'inventory');await conflict.p.locator('[data-sell="single"]').click();await conflict.p.locator('#confirm-sale').click();await conflict.p.locator('#undo-sale').click();assert.equal(conflict.writes,0);assert.equal(conflict.remote.revision,8);await conflict.p.screenshot({path:`${output}/phone360-conflict.png`});await conflict.c.close();report.scenarios.push('newer remote: conflict retained while explicitly local-only sale/undo succeeds');
 // Auth late arrival permits guest sale, then invalidates old receipt on UID change.
 const late=await create({width:390,height:844},{authDelay:6000});await openTab(late.p,'inventory');await late.p.locator('[data-sell="single"]').click();await status(late.p,'安全續接');await late.p.waitForFunction(()=>document.querySelector('#undo-sale').closest('#sale-undo').hidden);assert.equal(late.writes,0);assert.ok((await late.p.locator('#inventory-message').textContent()).includes('憑證')||(await late.p.locator('#inventory-message').textContent()).includes('撤銷已失效'));await late.c.close();report.scenarios.push('late Auth: local guest sale persists; binding change invalidates old undo, no duplicate coins');
 for(const which of ['backup','save']){
  const q=await create({width:390,height:844});await status(q.p,'安全續接');await openTab(q.p,'inventory');const before=await saved(q.p);await q.p.evaluate(which=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===('endless-abyss-v1'+(which==='backup'?'-before-local-sale':'')))throw new DOMException('quota','QuotaExceededError');return original.call(this,k,v)};},which);await q.p.locator('[data-sell="single"]').click();assert.deepEqual((await saved(q.p)).bag,before.bag);assert.equal((await saved(q.p)).gold,before.gold);assert.equal(await q.p.locator('#inventory-action-message').isVisible(),true);assert.ok((await q.p.locator('#inventory-action-message').textContent()).includes('失敗'));assert.equal(q.writes,0);await q.p.screenshot({path:`${output}/phone390-${which}-error.png`});await q.c.close();
 }
 report.scenarios.push('backup and save quota errors: no item/gold loss, error visible in fixed dock');
 for(const scenario of ['offline','different-account']){
  const q=await create({width:390,height:844},{offline:scenario==='offline',uid:scenario==='different-account'?'bob':'alice'});await status(q.p,scenario==='offline'?'無法讀取':'帳號不同');await openTab(q.p,'inventory');await q.p.locator('[data-sell="single"]').click();if(scenario!=='offline')await q.p.locator('#confirm-sale').click();await q.p.locator('#undo-sale').click();assert.equal(q.writes,0);await q.c.close();
 }report.scenarios.push('initial network failure and different UID: local-only actions safe, zero blind writes');
 const reconnect=await create({width:390,height:844},{offline:true});await status(reconnect.p,'無法讀取');await openTab(reconnect.p,'inventory');await reconnect.p.locator('[data-sell="single"]').click();const reconnectGold=(await saved(reconnect.p)).gold;reconnect.fail=false;await reconnect.p.evaluate(()=>dispatchEvent(new Event('online')));await status(reconnect.p,'安全續接');assert.equal(await reconnect.p.locator('#undo-sale').isVisible(),true);await reconnect.p.locator('#undo-sale').click();assert.equal((await saved(reconnect.p)).gold,reconnectGold-10);assert.equal(reconnect.writes,0);assert.deepEqual(reconnect.errors,[]);await reconnect.c.close();report.scenarios.push('same UID online recovery preserves live undo receipt and rechecks revision without uploading');
 const disabled=await create({width:390,height:844},{disabled:true});await openTab(disabled.p,'inventory');await saleAndUndo(disabled.p,'single');assert.equal(disabled.writes,0);assert.equal(await disabled.p.locator('#cloud-login').isDisabled(),true);assert.deepEqual(disabled.errors,[]);await disabled.c.close();
 const damaged=await create({width:390,height:844},{corrupt:true});await status(damaged.p,'local-save-protected');await openTab(damaged.p,'inventory');assert.equal(await damaged.p.locator('#quick-clean').isDisabled(),true);await damaged.p.waitForTimeout(5200);assert.equal(await damaged.p.evaluate(()=>localStorage.getItem('endless-abyss-v1')),'{damaged-save');assert.equal(damaged.writes,0);await openTab(damaged.p,'settings');const download=damaged.p.waitForEvent('download');await damaged.p.locator('#export').click();assert.equal(await fs.readFile(await(await download).path(),'utf8'),'{damaged-save');assert.deepEqual(damaged.errors,[]);await damaged.c.close();report.scenarios.push('disabled Firebase: local sale/undo; corrupt original save stays blocked and exportable, no new-character overwrite');
 const swap=await create({width:390,height:844});await status(swap.p,'安全續接');await openTab(swap.p,'inventory');await swap.p.locator('[data-sell="single"]').click();const sold=await saved(swap.p);await openTab(swap.p,'settings');await swap.p.locator('#cloud-logout').click();await status(swap.p,'未登入');await swap.p.evaluate(()=>localStorage.setItem('qa-next-uid','bob'));await swap.p.locator('#cloud-login').click();await status(swap.p,'帳號不同');await openTab(swap.p,'inventory');assert.equal(await swap.p.locator('#undo-sale').isVisible(),false);assert.equal((await saved(swap.p)).gold,sold.gold);assert.equal(swap.writes,0);assert.equal(JSON.parse(swap.records.get('bob').payload).gold,88888);assert.deepEqual(swap.errors,[]);await swap.c.close();report.scenarios.push('logout + another UID invalidates old sale receipt/authorization, both cloud accounts remain untouched');
 await fs.writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server?.kill();}
