import {back,capacity,cast,chart,dock,empty,ending,legal,offers,perks,pickup,play,range,readBook,replay,rescued,rewind,score,sites,tapes,trail,type Book,type Voyage} from './game';
import {icon} from './glyphs';
import {audio,chime} from './audio';
import {mountPwaUI} from '../pwa-ui';
import {acquireLocalWriter} from '../local-writer';
import './sea.css';

const KEY='abyss-tide-1',app=document.getElementById('app')!;
let locked=!(await acquireLocalWriter(()=>{locked=true;}));
let ghost=false;
let b=empty(),raw:string|null=null,problem='',screen='title',jet=false,updating=false;
try{raw=localStorage.getItem(KEY);if(raw!==null)b=readBook(raw);}
catch{problem='無法讀取航海誌。保留原檔，未覆寫。';locked=true;}
if(locked&&!problem)problem='此航程唯讀。請關閉其他遊戲分頁後重新開啟。';
if(b.run)screen='sea';
const dialog=document.createElement('dialog');dialog.id='logbook';
const pwa=document.createElement('section');
document.body.append(dialog);
mountPwaUI(pwa,{blocked:()=>locked?'目前為唯讀狀態。':undefined,flush:async()=>!locked,freeze:()=>{updating=true;},unfreeze:()=>{updating=false;}});
document.getElementById('pwa-update-reason')!.textContent='每一步已自動儲存，更新後可繼續潛航。';
pwa.querySelector('a')?.remove();
pwa.querySelectorAll('.tiny').forEach(t=>t.remove());
pwa.querySelector('h2')!.textContent='安裝與離線';
function commit(change:(copy:Book)=>void){
 if(locked||updating)return false;
 try{
  const copy=structuredClone(b);change(copy);
  const next=JSON.stringify(copy);readBook(next);
  if(localStorage.getItem(KEY)!==raw)throw Error('stale');
  localStorage.setItem(KEY,next);raw=next;b=copy;return true;
 }catch{
  problem='未能儲存，這一步已取消。請確認空間或重新開啟。';
  locked=true;render();return false;
 }
}
function soundButton(){return `<button class="round" data-do="sound" aria-label="${b.sound?'靜音':'開啟音效'}">${icon(b.sound?'sound':'mute')}</button>`;}
const menu=()=>`<div class="toolbar">${soundButton()}<button data-do="menu" aria-label="選單" class="round">${icon('menu')}</button></div>`;
const btn=(action:string,title:string,sub='',cls='gold')=>`<button data-do="${action}" class="${cls}">${title}${sub?`<small>${sub}</small>`:''}</button>`;
function show(html:string){
 dialog.innerHTML=`<button class="x" aria-label="關閉" data-do="close">×</button>${html}`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function openMenu(){
 const voyage=b.run&&replay(b.run);
 const found=cast.filter((_,i)=>b.found&1<<i);
 show(`<div class="kicker">ABYSS　/　03</div><h2>航海誌</h2>
 <p>完成 ${b.wins} 趟　·　最佳 ${b.best}　·　尋回 ${found.length} / 6 人</p>
 ${found.map(c=>`<p><strong>${c[0]}</strong>　${c[2]}</p>`).join('')}
 ${voyage?.records.map(i=>`<p><strong>鯨歌 0${i+1}</strong>　${tapes[i]}</p>`).join('')||''}
 ${btn('help','查看操作')}
 ${screen!=='title'?btn('title','回標題','保留目前進度','plain'):''}
 ${b.run?btn('confirm','另開新局','放棄本趟，保留航海誌','plain'):''}
 <p>鯨落救援只存於此瀏覽器。舊旅程的角色、末班星軌與雲端進度獨立保留。</p>
 ${btn('classic','開啟舊旅程','從舊版設定可回到這裡','plain')}
 <p>V3.0　·　每一步自動儲存</p>`);
 dialog.append(pwa);
}
function help(){
 show(`<div class="kicker">FIELD NOTES</div><h2>把人帶回海面</h2>
 <p>三次下潛，每次救到至少 1 人再回母船。離開後就不能回頭。6 人全救出、帶回 3 段鯨歌會發生什麼？</p>
 ${([['boat','你的位置。點亮圈移動一格，或按方向鍵，每步耗 1 氧氣。普通返航步數不計特殊能力及電擊。'],['human','接上乘客。點遠處的圖案查看資訊。'],['home','金色母船。回到這一格再按靠港。'],['disc','鯨歌。收齊三段就能拼回失落的錄音。'],['tank','氧氣 +3，直接補入。'],['rock','礁石擋路。推進器能越過中間一格。'],['jelly','水母每回合移動。紅色三角是下一步的電擊位置，命中扣 1 耐久。'],['echo','每潛一次，沿航跡退回最多 4 步，免費保留乘客和物資。'],['wait','原地等水母游過，耗 1 氧氣。']] as const).map(([k,t])=>`<div class="legend">${icon(k)}<span>${t}</span></div>`).join('')}
 <p>耐久歸零或缺氧失敗。每位乘客 300 分、鯨歌 190 分，抵達終站再計入餘氧與耐久。</p>${btn('close','知道了')}`);
}
function home(){
 const s=b.run&&replay(b.run),resume=s&&(s.phase==='sea'||s.phase==='port');
 return `<div class="cover"><div class="mast"><div class="kicker">THE ENDLESS ABYSS</div>${menu()}</div>
 <div class="logo"><h1>無盡深淵</h1><div class="sub">鯨 落 救 援</div></div>
 <div class="lower"><p>十三年前沉沒的列車，<br>今晚又發出了求救訊號。</p>
 ${btn(resume?'resume':'start',resume?'繼續潛航':'開始潛航',resume?sites[s.zone]+'　·　已接到 '+s.crew.length+' 人':'')}
 <div class="links"><button data-do="help">行前手冊</button><span>✧</span><button data-do="menu">航海誌</button></div>
 </div></div>`;
}
function briefing(){
 return `<div class="card"><div class="kicker">01　/　出航前</div><h2>只剩一個艙位</h2>
 <p>機師還在斷裂的棧橋上。想接她同行，就得卸掉備用推進器。</p>
 ${btn('pilot','拉機師上船','每接到 1 人，補氧 1、修復 1（有上限）','choice')}
 ${btn('jet','保留推進器，讓她隨母船撤離','每潛可直衝 2 次，跨兩格只耗 1 氧氣','choice')}
 <div class="fine">三片海域，每片至少救一人，再回到母船。</div>${btn('title','返回','','text')}</div>`;
}
function board(s:Voyage){
 const map=chart(s),target=rewind(s),canEcho=s.echo&&s.path.length>1&&target!==s.at;
 const draw=(n:number)=>[(n%5)*60+30,Math.floor(n/5)*60+30].join(',');
 const path=s.path.map(draw).join(' ');
 const dots=Array.from({length:30},(_,n)=>{
  const name=pickup(s,n),here=n===s.at,rock=map.rocks.includes(n);
  const jelly=map.hazards.find(h=>h.from===n),warn=map.hazards.some(h=>h.to===n);
  const go=legal(s,n,jet)&&s.air>0;
  const kind=n===dock?'home':rock?'rock':name==='鯨歌'?'disc':name==='氧氣 +3'?'tank':name?'human':null;
  return `<button class="cell ${go?'go':''} ${here?'here':''} ${warn?'warning':''} ${kind?'special':''}" data-cell="${n}" aria-label="${n%5+1} 欄 ${Math.floor(n/5)+1} 列 ${here?'我方':name|| (rock?'礁石':'海域')}${warn?' 電擊':''}${go?' 可移動':''}">
   <span class="node">${here?icon('boat'):kind?icon(kind):''}</span>
   ${jelly?`<span class="enemy ${kind||here?'along':''}">${icon('jelly')}</span>`:''}
   ${warn?icon('warn'):''}
   ${kind==='human'&&!here?`<span class="name">${name}</span>`:''}
   ${canEcho&&target===n?`<span class="return">${icon('echo')}</span>`:''}
  </button>`;
 }).join('');
 const homeward=back(s),aboard=rescued(s);
 const ready=s.at===dock&&aboard>0;
 const urgent=s.air<=homeward&&s.at!==dock;
 const action=(id:string,k:'jet'|'wait'|'echo',label:string,sub:string,enabled:boolean)=>`<button class="ctrl ${id==='jump'&&jet?'active':''}" data-do="${id}" ${enabled?'':'disabled'}>${icon(k)}<span>${label}<small>${sub}</small></span></button>`;
 return `<div class="helm">
 <header><div><div class="kicker">DIVE 0${s.zone+1}　/　03</div><h2>${sites[s.zone]}</h2></div>${menu()}</header>
 <div class="meters"><div><span>氧氣</span><b class="${urgent?'low':''}">${s.air}</b></div>
 <div><span>耐久</span><b class="hearts">${Array.from({length:capacity(s)},(_,i)=>i<s.hull?icon('heart'):'<i>♡</i>').join('')}</b></div>
 <div><span>接應</span><b>${aboard}<small>/2</small></b></div><div><span>鯨歌</span><b>${s.records.length}<small>/3</small></b></div></div>
 <div class="task">${ready?'已返回母船':aboard?'返回母船，或繼續搜救':'救到至少 1 人，返回母船'}<span class="${urgent?'low':''}">普通返航 ${homeward} 步</span></div>
 <div class="water"><div class="map">
 <svg viewBox="0 0 300 360" aria-hidden="true" class="track">
 ${Array.from({length:6},(_,i)=>`<path d="M30 ${30+i*60}h240"/>`).join('')}
 ${Array.from({length:5},(_,i)=>`<path d="M${30+i*60} 30v300"/>`).join('')}
 ${ghost&&b.trace?trail(b.trace,s.zone).map(t=>`<polyline class="past" points="${t.map(draw).join(' ')}"/>`).join(''):''}
 <polyline points="${path}" class="trail"/>
 ${canEcho?`<polyline points="${s.path.slice(-range(s)-1).map(draw).join(' ')}" class="rewind"/>`:''}
 ${map.hazards.map(h=>`<polyline points="${draw(h.from)} ${draw(h.to)}" class="sting"/>`).join('')}
 </svg>${dots}</div></div>
 <section class="console"><div class="hints"><span>${icon('warn')}下步電擊</span><span>${icon('tank')}氧氣 +3</span><span>${icon('disc')}鯨歌</span></div>
 <div class="radio" role="status">${jet?'點亮圈跨兩格，跳過中途的障礙與物資。':!s.air&&!ready?'氧氣用盡！立刻用回聲返回母船。':s.steps===0?'點亮圈移動，每步耗 1 氧氣。紅色三角是下一步的電擊位置。':s.note}</div>
 ${ready?btn('dock',aboard===2?'全員靠港':'帶 1 人靠港 · 留下另 1 人','','gold dock'):''}
 <div class="controls">${action('recall','echo','回聲',s.echo?(canEcho?'退'+Math.min(range(s),s.path.length-1)+'步免費':'可退'+range(s)+'步'):'已使用',canEcho&&(!ready||s.air>0))}
 ${action('jump','jet',jet?'取消':'推進',s.jets?'跨格 ×'+s.jets:'無次數',s.jets>0&&s.air>0)}
 ${action('wait','wait','等待','耗氧 1',s.air>0&&!ready)}</div>
 <div class="guide"><button data-do="help">？ 操作</button>${b.trace?btn('ghost',ghost?'隱藏舊航跡':'顯示舊航跡','','trace'):''}<span>${s.mode==='pilot'?'機師隨行':'推進型'}　·　${s.steps} 步</span></div></section></div>`;
}
function report(s:Voyage){
 const port=s.phase==='port',won=s.phase==='won';
 const [title,story]=port?['成功靠港',s.crew.filter(i=>Math.floor(i/2)===s.zone).map(i=>cast[i][2]).join('')]:ending(s);
 return `<div class="card"><div class="kicker">${port?'中繼站　/　'+sites[s.zone]:won?'抵達海面　/　航程結束':'失去聯繫　/　'+sites[s.zone]}</div>
 <h2>${title}</h2><p>${story}</p>
 <div class="manifest">${s.crew.map(i=>cast[i][0]).join(' · ')||'尚未接到乘客'}<br>接應 ${s.crew.length}/6　鯨歌 ${s.records.length}/3　${s.steps} 步${won?'　'+score(s)+' 分':''}</div>
 ${port?`<p>靠港自動修復 1 點。下一潛，選一項改裝。</p>${offers(s).map(i=>btn('fit'+i,perks[i][0],perks[i][1],'choice')).join('')}`:
 `<p class="fine">${won?(s.crew.length===6&&s.records.length===3?'已找齊所有人與鯨歌。還能剩下更多氧氣嗎？':'還差 '+(6-s.crew.length)+' 人、'+(3-s.records.length)+' 段鯨歌。同圖重返可以對照剛才的航跡。'):'保留原船和海圖，對照剛才的航跡再試一次。'}</p>
 ${btn('retry',won?'同圖再挑戰':'同海圖重來')}${btn('start','換海圖，重選船員','','plain')}${btn('title','返回標題','','text')}`}</div>`;
}
function render(){
 const s=b.run&&replay(b.run),active=screen==='sea'&&s?.phase==='sea';
 app.className=screen==='title'?'title':active?'dive z'+s.zone:'scene';
 app.innerHTML=(screen==='title'?home():screen==='brief'?briefing():!s?home():active?board(s):report(s))+
  (problem?`<div class="bad" role="alert">${problem}</div>`:'');
 if(locked)app.querySelectorAll<HTMLButtonElement>('button:not([data-do="help"],[data-do="menu"],[data-do="title"])').forEach(e=>e.disabled=true);
}
function move(m:number){
 const old=b.run&&replay(b.run);if(!old)return;
 if(!commit(copy=>play(copy,m)))return;
 const s=replay(b.run!);jet=false;
 chime(s.phase==='won'?'surface':s.hits>old.hits?'hurt':s.phase!=='sea'||s.crew.length>old.crew.length||s.records.length>old.records.length?'found':m===60?'echo':'step');
 render();
 if(s.phase!=='sea'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const boat=app.querySelector<HTMLElement>('.here .node')!;
 const cell=boat.parentElement!.getBoundingClientRect().width;
 const delta=(n:number)=>({translate:((n%5-s.at%5)*cell)+'px '+((Math.floor(n/5)-Math.floor(s.at/5))*cell)+'px'});
 if(old.at!==s.at)boat.animate(m===60?old.path.slice(-range(old)-1).reverse().map(delta):[delta(old.at),delta(s.at)],{duration:m===60?370:145,easing:'ease-out'});
 if(s.hits>old.hits)app.animate([{boxShadow:'inset 0 0 80px #ff4728ad'},{boxShadow:'inset 0 0 0 transparent'}],450);
}
function step(n:number){
 if(!b.run||locked)return;
 const s=replay(b.run);if(s.phase!=='sea')return;
 if(legal(s,n,jet)&&s.air>0)return move(n+(jet?30:0));
 const zone=chart(s),name=pickup(s,n);
 const info=name==='母船'?'金色母船 · 先接應乘客，回到這裡才能靠港。':name==='鯨歌'?'拾起錄音，拼回列車消失前的最後訊息。':name==='氧氣 +3'?'經過補給瓶立刻補 3 氧氣。':name?name+' · 等待你的救援。':zone.rocks.includes(n)?'礁石擋路。繞過去，或開推進器跨越。':'點相鄰亮圈移動，不能斜走。';
 document.querySelector('.radio')!.textContent=jet?'選擇相隔兩格的亮圈，或再按推進取消。':info;
}
let lastMove=-Infinity;
document.addEventListener('click',e=>{
 const el=(e.target as HTMLElement).closest<HTMLButtonElement>('button');
 if(!el||el.disabled)return;
 if(b.sound)audio(true);
 const id=el.dataset.do,n=el.dataset.cell;
 if(n!==undefined){if(performance.now()-lastMove<155)return;lastMove=performance.now();step(Number(n));return;}
 if(!id)return;
 if(['retry','start','fit0','fit1','fit2','fit3'].includes(id)&&performance.now()-lastMove<220)return;
 const s=b.run&&replay(b.run);
 if(id==='classic'){location.replace(location.pathname+'#classic');location.reload();return;}
 if(id==='menu')return openMenu();
 if(id==='help')return help();
 if(id==='confirm')return show('<h2>放棄這一趟？</h2><p>本趟將在選好新船員後替換。已靠港的名冊與最佳紀錄保留。</p>'+btn('start','重新選擇')+btn('close','取消','','plain'));
 if(id==='close')return dialog.close();
 if(id==='sound'){if(commit(c=>{c.sound=!c.sound;})){audio(b.sound);chime('step');render();}return;}
 dialog.close();
 if(id==='title')screen='title';
 else if(id==='start')screen='brief';
 else if(id==='resume')screen='sea';
 else if(id==='pilot'||id==='jet'||id==='retry'){
  if(!commit(c=>{if(id==='retry')c.trace=c.run!;else delete c.trace;c.run={seed:id==='retry'?s!.seed:crypto.getRandomValues(new Uint32Array(1))[0],mode:id==='retry'?s!.mode:id,moves:[]};}))return;
  screen='sea';ghost=id==='retry';chime('found');
 }else if(s){
  if(id==='ghost'){ghost=!ghost;return render();}
  if(id==='jump'){jet=!jet;return render();}
  if(id==='recall')return move(60);
  if(id==='dock'){lastMove=performance.now();return move(61);}
  if(id==='wait')return move(62);
  if(id.startsWith('fit'))return move(70+Number(id.slice(3)));
 }
 jet=false;render();
});
document.addEventListener('keydown',e=>{
 if(dialog.open||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.key==='Escape'){openMenu();return;}
 if(screen!=='sea'||!b.run)return;
 const s=replay(b.run);if(s.phase!=='sea')return;
 const d:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5};
 if(Object.hasOwn(d,e.key)){
  e.preventDefault();const n=s.at+d[e.key]*(jet?2:1);if(n>=0&&n<30)step(n);
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio(false);});
render();
