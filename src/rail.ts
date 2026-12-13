import type {State} from './game';
import {setCounts} from './rpg-effects';

// The log is the save. Reconstructing each move prevents stale HP, charge and
// branch flags from drifting apart. Keep these v1 combat rules stable.
export type Journey={version:1; log:string; endings:number; paid:number; hard:boolean; serial:number};
export const initial=():Journey=>({version:1,log:'',endings:0,paid:0,hard:false,serial:0});
export const stations=[
 ['星輝遺跡','失物招領處','月台的鐘停在零點十三分。失蹤了十三年的列車駛進站，車上只有一個沒長大的女孩。','「騎士先生，我叫小滿。媽媽說，在鐘響以前，不能讓車長把我們的名字剪掉。」','拉開上鎖的郵車','郵差阿岑抱著一袋信跑了出來。他認得小滿，卻想不起她的姓。','拓下車票的齒痕','每一道缺口都對應一個乘客。最後一道，恰好是你的名字。'],
 ['星輝遺跡','倒走的鐘','分針倒退了一格。窗外的剪票亭裡，有人用指節敲出三短一長。','「那是鐵路員求救的暗號。」小滿把耳朵貼上玻璃，「我媽媽也會。」','接回斷開的車廂','兩名扳道工攀上車頂。他們帶來一把能打開機房的黃銅鑰匙。','翻找十三年前的班表','那晚根本沒有末班車。發車單上只寫了四個字，『全城撤離』。'],
 ['星輝遺跡','剪票人','月台盡頭，一具黃銅人偶舉起巨鉗。它胸口的計數器從一百倒數到了三。','「無名者不得通行。」小滿攤開手，掌心的車票已被剪去一半。'],
 ['月影迴廊','水底的街燈','人偶落下的齒輪剛好嵌入車門。隧道外竟是沉在湖底的故鄉，家家戶戶都亮著燈。','「十三年前，水就是這樣漫過屋頂的。後來媽媽把車開進了鏡子。」','停靠水下診所','醫師背著最後一名病人上車。小滿第一次聽見自己的姓，沈。','打撈玻璃底片','照片裡的車長正用星核撐起一面水鏡。倒影中，一座城完整無缺。'],
 ['月影迴廊','沒有終點的票','車上的收音機傳來成年女子的聲音。她把同一句話說了十三年，卻一次比一次嘶啞。','「每繞一圈，水就退一寸。每退一寸，我就忘記一個人。」','循聲帶回報務員','報務員交出一捲帶子。裡面是車長唱給女兒聽的晚安曲。','校準循環的頻率','星核靠記憶維持水鏡。只要用相反的節拍敲鐘，就能讓名字回到主人身上。'],
 ['月影迴廊','鏡湖的渡鴉','千百隻渡鴉在水面拼出一張熟悉的臉。牠們偷走了車長的聲音，開始用她的嗓音下令。','「小滿，下車吧。這一次，換妳來開。」'],
 ['焰星王庭','第十三節車廂','穿過鏡湖，焰星王庭正在黎明前燃燒。十三節車廂排成一圈，最前面的車頭咬住自己的尾燈。','「你有沒有想過，為什麼每次打倒王，總是又回到第一層？」','護送最後一班乘客','人們接起手，用一條長長的人鏈把孩子送過斷橋。','拼回被撕掉的路線圖','軌道圍著深淵畫了一個結。每一次輪迴，都讓這個結更緊。'],
 ['焰星王庭','駕駛室','駕駛座上，白髮女人把手綁在煞車桿上。她認不出小滿，卻還記得每一個轉彎。','「車上的人可以走。可要是沒人記得水下那座城，我們究竟救了誰？」','召集乘客輪流掌舵','車長終於鬆開手。她在女兒肩上睡著了，掌心還壓著一枚生鏽的戒指。','抄錄最後一頁名冊','名冊最末寫著『守夜騎士』。那晚守橋的你，其實一直沒有趕上列車。'],
 ['焰星王庭','吞星機關','星核裂開，齒輪拼成戴冠的巨獸。它要吞掉整列火車，好讓那一夜永遠不會結束。','「車長，請報站。」這一次，小滿握住了母親的手。']
] as const;
export const finales=[
 ['回家的燈','打開城門','所有人一起推開沉重的城門。清晨，母女在山坡搭起一間小小的候車亭。每年水退，她們都會到岸邊放一盞燈，替想不起名字的人照路。'],
 ['記得你的人','敲響逆鐘','鐘聲逆著水流傳回十三年前。沉城的名字在每一扇窗上亮起，卻無法把所有人送回岸上。你留在月台，替每個經過的人讀一封家書。'],
 ['明天見','接通最後一段軌道','你按名冊點名，乘客們輪流掌舵。最後一個名字是你。小滿伸出手，把當年沒趕上車的人拉了上來。零點十四分，母親剪下兩張回程票。這次票上有日期，就在明天。'],
 ['守夜人','留下接班','你把小滿和母親送上救生艇，獨自坐進駕駛室。月台的燈一盞盞熄滅。遠處有人敲出三短一長。下一班車，你知道該在哪裡停了。']
] as const;
export const relics=['銅翼','月輪','星錨'] as const;
export const traits=['斬擊 +2','每戰起始蓄能 +2','車體耐久 +7'];
export function blessing(s:State){
 const counts=setCounts(s);
 return [counts.blade>=2,counts.storm>=2,counts.guardian>=2].map(Number).reduce((a,v,i)=>a+v*2**i,0);
}
export const patterns=[[2,0,8,3,0,10],[5,9,-1,4,11,0],[0,12,5,-1,14,6]];
export function journey(j:Journey){
 let step=0,people=0,notes=0,fuel=0,kit=-1,mask=0,hp=0,foe=0,power=0,turn=0,used=false,end=-1,report='';
 const max=()=>18+people*2+(kit===2?7:0)+(mask&4?3:0);
 const region=()=>Math.min(2,Math.floor(step/3));
 const boss=()=>[34,55,78][region()]+(j.hard?12:0);
 const incoming=()=>patterns[region()][turn%6]+(j.hard&&patterns[region()][turn%6]>0?2:0);
 const strike=()=>6+(kit===0?2:0)+(mask&1?1:0);
 const burst=()=>16+notes*2+(mask&2?3:0);
 const options=()=>[people>=3,notes>=3,people>=3&&notes>=3,true];
 const invalid=()=>{throw Error('星軌行動已變更，請重新查看');};
 for(const move of j.log){
  if(end!==-1)invalid();
  if(step===9){
   if(!/^[0-3]$/.test(move)||!options()[+move])invalid();
   end=+move;continue;
  }
  if(step%3!==2){
   if(move==='p'){people++;report=stations[step][5]!;}
   else if(move==='n'){notes++;report=stations[step][7]!;}
   else if(move==='f'){fuel++;report='你收起煤晶。列車繼續前進，身後的月台消失在霧中。';}
   else invalid();
   step++;continue;
  }
  if(kit===-1){
   if(!/^[A-X]$/.test(move))invalid();
   const code=move.charCodeAt(0)-65;kit=code%3;mask=Math.floor(code/3);
   hp=max();foe=boss();power=Math.min(5,fuel+(kit===1?2:0));turn=0;used=false;report='';continue;
  }
  const attack=incoming();
  let damage=0,hit=Math.max(0,attack);
  if(move==='s'){damage=strike();power++;}
  else if(move==='g'){damage=attack>=8?5:0;hit=Math.max(0,hit-12);power+=2;}
  else if(move==='b'&&power>=3){damage=burst();power-=3;}
  else if(move==='r'&&!used&&hp<max()){hp=Math.min(max(),hp+10+fuel*3);used=true;}
  else invalid();
  power=Math.min(5,power);
  foe-=damage;
  if(foe<=0){report=stations[step][1]+'已被擊退。';kit=-1;step++;continue;}
  if(attack<0)foe=Math.min(boss(),foe+6);
  hp-=hit;turn++;
  report='造成 '+damage+' 傷害 · 車體受損 '+hit+(attack<0?' · 敵方恢復 6':'');
  if(hp<=0||turn>=18){kit=-1;report='時鐘倒轉。'+(hp<=0?'車體失守':'超過十八回合')+'，可重新選擇車具再戰。';}
 }
 return {step,people,notes,fuel,kit,mask,hp,foe,power,turn,used,end,report,max:max(),boss:boss(),incoming:incoming(),strike:strike(),burst:burst(),options:options(),region:region()};
}
export function validateRail(j:Journey){
 if(!j||typeof j!=='object'||Object.keys(j).length!==6||j.version!==1||typeof j.log!=='string'||j.log.length>65||typeof j.hard!=='boolean'||
 ![j.endings,j.paid,j.serial].every(x=>Number.isSafeInteger(x)&&x>=0)||j.endings>15||j.paid>3||j.serial>1e9||j.hard&&!j.endings)throw Error('星軌紀錄異常');
 const v=journey(j);
 if(Math.floor(v.step/3)>j.paid||v.end>=0&&!(j.endings&(1<<v.end)))throw Error('星軌進度異常');
}
// Each new game keeps account-wide first clears. Failed battles return to
// their checkpoint without saving an unbounded history of retries.
export function act(s:State,serial:number,action:string){
 const j={...(s.rail??initial())};
 if(j.serial!==serial||serial>=1e9)throw Error('旅程已變更');
 const before=journey(j);
 if(action==='again'||action==='hard'){
  if(before.end<0)throw Error('請先完成旅程');
  j.log='';j.hard=action==='hard';
 }else{
  if(action.length!==1)throw Error('行動無效');
  if(before.kit<0&&before.step%3===2){
   if(!/^[0-2]$/.test(action))throw Error('車具無效');
   action=String.fromCharCode(65+blessing(s)*3+Number(action));
  }
  j.log+=action;
 }
 const after=journey(j);
 if(before.kit>=0&&after.kit<0&&after.step===before.step)j.log=j.log.replace(/[A-X][sgbr]*$/,'');
 const cleared=Math.floor(after.step/3);
 if(cleared>j.paid){
  const m=s.rpg!.materials;
  m.dust=Math.min(1000000,m.dust+20*cleared);m.iron=Math.min(1000000,m.iron+5*cleared);m.core=Math.min(100000,m.core+1);
  j.paid=cleared;
 }
 if(after.end>=0)j.endings|=1<<after.end;
 j.serial++;validateRail(j);s.rail=j;
 return after.report;
}
