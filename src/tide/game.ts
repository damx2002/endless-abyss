// Tide v1 rules. Persist inputs, not mutable loot or derived statistics.
export const dock=2;
export const sites=['沉鐘月台','逆流花園','鯨落終站'];
export const cast=[
 ['阿岑','郵差','信袋泡爛了。他還背得出每一戶的門牌。'],
 ['夏央','報務員','她一直敲著求救訊號。你關掉發報機，海底仍有回音。'],
 ['莫醫師','巡診醫師','他的聽筒貼上船壁。「那不是引擎。牠在用心跳指路。」'],
 ['阿瀧','扳道工','老人交出一張票。「給最後一節車廂裡的小姑娘。」'],
 ['沈嵐','列車長','她為了等一個孩子，讓整條鐵路在海底繞了十三年。'],
 ['小滿','遺失的旅客','「我沒有迷路。我是在等媽媽把車開回來。」']
];
export const tapes=[
 '第一聲鐘響，列車沉進水裡。有人在錄音裡輕輕唱起搖籃曲。',
 '第二聲鐘響，鯨群學會了那首歌。牠們托住了最後一節車廂。',
 '第三聲鐘響，母親的聲音終於穿過十三年的海水。「小滿，我來接妳了。」'
];
export const calls=[
 '「海面，收得到嗎？末班車裡還有人。」',
 '「花園的水母每步都在漂移。跟著牠們的光走。」',
 '「最後兩個訊號隔著整座車站。別讓她們再等十三年。」'
];
export const perks=[
 ['氧氣艙','接下來每潛多 2 氧氣'],
 ['導流翼','每潛多 1 次跨格推進'],
 ['長纜','回聲可倒退 6 步，原為 4 步'],
 ['補強船殼','額外修復 2 點，耐久上限 +1']
];
export type Mode='pilot'|'jet';
export type Phase='sea'|'port'|'won'|'lost';
export type Voyage={
 seed:number; mode:Mode; phase:Phase; zone:number; at:number; air:number; hull:number;
 path:number[]; crew:number[]; records:number[]; turns:number; jets:number; echo:boolean;
 tanks:number[]; upgrades:number[]; note:string; steps:number; hits:number;
};
export type Run={seed:number;mode:Mode; moves:number[]};
export type Book={v:1; run:Run|null; trace?:Run; best:number; found:number; wins:number; sound:boolean};
export const empty=():Book=>({v:1,run:null,best:0,found:0,wins:0,sound:false});
export const xy=(n:number)=>[n%5,Math.floor(n/5)];
export function distance(a:number,b:number){
 const [x,y]=xy(a),[u,v]=xy(b);return Math.abs(x-u)+Math.abs(y-v);
}
export const capacity=(s:Voyage)=>s.upgrades.includes(3)?4:3;
export const range=(s:Voyage)=>s.upgrades.includes(2)?6:4;
export const rescued=(s:Voyage)=>s.crew.filter(i=>Math.floor(i/2)===s.zone).length;
export const score=(s:Voyage)=>s.crew.length*300+s.records.length*190+100*s.zone+(s.phase==='won'?200+s.hull*25+s.air*5:0);
export const start=(seed:number,mode:Mode):Voyage=>({
 seed,mode,phase:'sea',zone:0,at:dock,air:14,hull:3,path:[dock],crew:[],records:[],turns:0,
 jets:mode==='jet'?2:0,echo:true,tanks:[],upgrades:[],note:calls[0],steps:0,hits:0
});
const layouts=[
 // port, starboard, recorder, oxygen, reef cells
 [15,24,27,13,11,18,22],
 [20,19,26,8,6,13,17],
 [16,29,25,9,8,12,23],
 [25,18,28,16,7,14,21],
 [21,24,27,10,6,12,18],
 [15,28,26,19,8,16,22]
];
export function chart(s:Voyage){
 const r=(Math.imul(s.seed,1664525)+1013904223)>>>0;
 const index=(Math.floor(r/64)%6+s.zone*(1+((r>>4)&1)))%6;
 const flip=(r>>(s.zone+1))&1;
 const [a,b,disc,tank,...rocks]=layouts[index].map(n=>flip?n+4-(n%5)*2:n);
 const people=[a,b];
 const hazards=[1,2,3].slice(0,s.zone+1).map((i)=>{
  const row=[2,4,1][i-1],value=(s.turns+Math.floor(r/128)+i*3)%8;
  const cell=(t:number)=>row*5+4-Math.abs(t%8-4);
  return {from:cell(value),to:cell(value+1)};
 });
 return {people,disc,tank,rocks,hazards};
}
export function pickup(s:Voyage,n:number){
 const map=chart(s),id=s.zone*2+map.people.indexOf(n);
 if(n===dock)return '母船';
 if(map.people.includes(n)&&!s.crew.includes(id))return cast[id][0];
 if(n===map.disc&&!s.records.includes(s.zone))return '鯨歌';
 if(n===map.tank&&!s.tanks.includes(n))return '氧氣 +3';
 return '';
}
export function legal(s:Voyage,n:number,jet=false){
 if(s.phase!=='sea'||!Number.isInteger(n)||n<0||n>=30||chart(s).rocks.includes(n))return false;
 if(!jet)return distance(n,s.at)===1;
 return s.jets>0&&distance(n,s.at)===2&&(n%5===s.at%5||Math.floor(n/5)===Math.floor(s.at/5));
}
// Shortest unassisted escape on this actual chart. Does not discount refills,
// rewind, or jets, and never promises to avoid a jellyfish.
export function back(s:Voyage,from=s.at){
 const q=[from],seen=new Set(q),rocks=chart(s).rocks;
 for(let d=0;q.length;d++){
  const count=q.length;
  for(let i=0;i<count;i++){
   const n=q.shift()!;
   if(n===dock)return d;
   for(const m of [n+1,n-1,n+5,n-5])if(m>=0&&m<30&&!rocks.includes(m)&&distance(n,m)===1&&!seen.has(m)){q.push(m);seen.add(m);}
  }
 }
 throw Error('無路徑');
}
export const rewind=(s:Voyage)=>s.path[Math.max(0,s.path.length-1-range(s))];
export const offers=(s:Voyage)=>s.zone===0?[0,1]:[2,3];
// 0…29 swim, 30…59 jet, 60 recall, 61 dock, 62 drift, 70…73 refit
export function advance(s:Voyage,m:number){
 const bad=()=>{throw Error('無效的潛航指令');};
 if(!Number.isInteger(m))bad();
 if(s.phase==='port'){
  const p=m-70;if(!offers(s).includes(p))bad();
  s.upgrades.push(p);s.zone++;s.phase='sea';s.path=[dock];s.tanks=[];s.turns=0;s.echo=true;
  s.air=14-s.zone+(s.upgrades.includes(0)?2:0);
  s.hull=Math.min(capacity(s),s.hull+(p===3?3:1));
  s.jets=(s.mode==='jet'?2:0)+(s.upgrades.includes(1)?1:0);
  s.note=calls[s.zone];return;
 }
 if(s.phase!=='sea')bad();
 if(m===61){
  if(s.at!==dock||!rescued(s))bad();
  s.phase=s.zone===2?'won':'port';return;
 }
 const map=chart(s);
 if(m===60){
  if(!s.echo||s.path.length<2||rewind(s)===s.at)bad();
  s.echo=false;s.at=rewind(s);s.path=[s.at];
  s.note='回聲收纜。倒退不耗氧，也不會驚動水母。';
  if(!s.air&&s.at!==dock)s.phase='lost';
  return;
 }
 if(s.air<=0)bad();
 if(m!==62){
  const jet=m>=30,n=jet?m-30:m;
  if(!legal(s,n,jet))bad();
  if(jet)s.jets--;
  s.at=n;s.path.push(n);
 }
 s.air--;s.turns++;s.steps++;
 const id=map.people.indexOf(s.at)+2*s.zone;
 const messages:string[]=[];
 if(map.hazards.some(h=>h.to===s.at)){
  s.hull--;s.hits++;messages.push('遭電擊，耐久 −1');
 }
 if(s.hull&&map.people.includes(s.at)&&!s.crew.includes(id)){
  s.crew.push(id);
  if(s.mode==='pilot'){s.hull=Math.min(capacity(s),s.hull+1);s.air++;}
  messages.push(cast[id][0]+' 已上船'+(s.mode==='pilot'?' · 補氧 1、修復 1（有上限）':''));
 }
 if(s.hull&&s.at===map.disc&&!s.records.includes(s.zone)){s.records.push(s.zone);messages.push(tapes[s.zone]);}
 if(s.hull&&s.at===map.tank&&!s.tanks.includes(s.at)){s.tanks.push(s.at);s.air+=3;messages.push('補給完成 · 氧氣 +3');}
 const canRecall=s.echo&&rewind(s)===dock&&s.at!==dock&&rescued(s);
 if(!s.hull||(!s.air&&!(s.at===dock&&rescued(s))&&!canRecall))s.phase='lost';
 s.note=messages.join('。')||(s.at===dock&&rescued(s)?'可以靠港了。離開後無法返回這片海域。':
  !rescued(s)?'接到乘客，再回金色母船。':
  rescued(s)===2?(s.records.includes(s.zone)?'這裡已搜救完畢。帶大家回母船吧。':'兩人都已上船。回母船，或帶回鯨歌。'):'已救到 1 人。回母船，或尋找另一個訊號。');
}
export function replay(r:Run){
 if(!Number.isInteger(r.seed)||r.seed<0||r.seed>4294967295||!['pilot','jet'].includes(r.mode)||!Array.isArray(r.moves)||r.moves.length>90)throw Error('航程無效');
 const s=start(r.seed,r.mode);for(const m of r.moves)advance(s,m);return s;
}
export function readBook(raw:string):Book{
 if(raw.length>8192)throw Error('航海誌過大');
 const b=JSON.parse(raw);
 if(!b||b.v!==1||typeof b.sound!=='boolean'||![b.best,b.wins,b.found].every(v=>Number.isSafeInteger(v)&&v>=0)||b.found>63)throw Error('航海誌無效');
 if(b.run!==null)replay(b.run);
 if(b.trace!==undefined){
  const prev=replay(b.trace);
  if(!['won','lost'].includes(prev.phase)||prev.seed!==b.run?.seed)throw Error('舊航跡無效');
 }
 return b;
}
export function play(b:Book,m:number){
 if(!b.run)throw Error('沒有航程');
 const s=replay(b.run);advance(s,m);b.run.moves.push(m);
 if(m===61)for(const i of s.crew)b.found|=1<<i;
 if(s.phase==='won'){b.best=Math.max(b.best,score(s));b.wins++;}
 return s;
}
// Split at echo, which rewinds along the path instead of crossing reefs.
export function trail(r:Run,zone:number){
 const s=start(r.seed,r.mode),paths:number[][]=[];
 for(const m of r.moves){
  if(s.zone===zone&&m===60)paths.push(s.path);
  advance(s,m);
  if(s.zone===zone&&m===61){paths.push(s.path);return paths;}
 }
 if(s.zone===zone)paths.push(s.path);
 return paths;
}
export function ending(s:Voyage){
 if(s.phase==='lost')return !s.hull?['燈光熄滅','最後一次電擊穿透了船殼。留意紅色落點，必要時停一拍，讓水母游過去。']:['最後一口氣','你將求救浮標放上海面。下次可以把回聲留到折返，用剛走過的路換回幾口氧氣。'];
 if(s.crew.length===6&&s.records.length===3)return ['零點十四分','最後一聲鯨歌，補上失落的旋律。小滿和母親拉響汽笛，海底所有停在零點十三分的鐘，同時往前走了一分鐘。'];
 if(s.crew.includes(4)&&s.crew.includes(5))return ['同一張回程票','小滿牽著列車長的手，在車窗上畫了一頭鯨。「媽，明天還要早起嗎？」她們終於可以睡到天亮。'];
 if(s.records.length===3)return ['鯨群記得','三段錄音在海面接成一首完整的歌。留在深處的名字，從此被鯨群帶著繞行世界。'];
 return ['回聲未歇','母船駛離水面。無線電又傳來三短一長。你在海圖上圈起下一次要回去的地方。'];
}
