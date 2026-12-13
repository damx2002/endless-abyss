import {act,blessing,finales,initial,journey,relics,stations,traits} from './rail';
import type {RpgPort} from './rpg-ui';
import {panorama} from './rail-art';
import './rail.css';

function music(){
 let ctx:AudioContext|undefined, timer:number|undefined, index=0;
 function stop(){clearInterval(timer);timer=undefined;void ctx?.close().catch(()=>{});ctx=undefined;}
 function start(){
  if(!window.AudioContext)return;
  const audio=ctx=new AudioContext();
  function note(){
   const pitch=[0,7,14,15,19,14,7,3,-5,2,10,14,15,10,2,-2][index%16];
   const tone=audio.createOscillator(),amp=audio.createGain(),now=audio.currentTime;
   tone.frequency.value=220*2**(pitch/12);
   amp.gain.setValueAtTime(.0001,now);amp.gain.exponentialRampToValueAtTime(.045,now+.06);
   amp.gain.exponentialRampToValueAtTime(.0001,now+1.85);
   tone.connect(amp).connect(audio.destination);tone.start();tone.stop(now+1.9);index++;
  }
  note();timer=window.setInterval(note,480);
 }
 return {stop,toggle(){if(ctx)stop();else start();return !!ctx;}};
}

export function mountRail(api:RpgPort){
 const launch=document.createElement('button');launch.id='rail-launch';
 document.querySelector('#adventure .controls')!.before(launch);
 const panel=document.createElement('dialog');panel.id='rail';panel.setAttribute('aria-label','末班星軌');
 panel.innerHTML='<div class="rail-head"><strong>末班星軌</strong><button id="rail-sound" aria-pressed="false">♫ 配樂</button><button id="rail-close">返回探索</button></div><div id="rail-story"></div><div role="status" id="rail-error"></div>';
 document.body.append(panel);
 const score=music(),sound=panel.querySelector<HTMLButtonElement>('#rail-sound')!;
 const body=panel.querySelector<HTMLElement>('#rail-story')!,error=panel.querySelector<HTMLElement>('#rail-error')!;
 let owner=api.local(),last='',report='',lock=0;
 sound.onclick=()=>{sound.setAttribute('aria-pressed',String(score.toggle()));};
 function silence(){score.stop();sound.setAttribute('aria-pressed','false');}
 panel.onclose=silence;
 panel.onkeydown=e=>{
  if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-4]$/.test(e.key)){
   body.querySelectorAll<HTMLButtonElement>('[data-move]')[Number(e.key)-1]?.click();
  }
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
 panel.querySelector<HTMLButtonElement>('#rail-close')!.onclick=()=>panel.close();
 launch.onclick=()=>{report='';panel.showModal();render(true);panel.scrollTop=0;};
 function render(force=false){
  const s=api.local(),j=s.rail??initial();
  if(owner!==s){owner=s;report='';if(panel.open)panel.close();force=true;}
  const key=[j.serial,api.blocked(),blessing(s)].join('/');
  if(!force&&last===key)return;
  last=key;
  const v=journey(j),row=stations[v.step],battle=v.step%3===2,region=v.region;
  const scene=v.end>=0?3:region;
  launch.innerHTML=`<span>✧　末班星軌 <small>劇情戰役</small></span><b>${!s.rail?'登上列車':v.end>=0?'旅程終章':row?.[1]??'終點'}　›</b>`;
  if(!panel.open)return;
  const action=(id:string,name:string,hint:string,disabled=false)=>`<button data-move="${id}" ${disabled||api.blocked()?'disabled':''}><strong>${name}</strong><small>${hint}</small></button>`;
  const choices=(items:string)=>`<div class="rail-choices">${items}</div>`;
  const seen=finales.filter((_,i)=>j.endings&1<<i);
  const decisions=j.log.replace(/[A-Xsgbr0-3]/g,'');
  const echoes=[
   ['郵差阿岑從信袋裡翻出小滿寫給母親的第一封信。','票根的最後一道缺口，正對著你的心口。'],
   ['扳道工把黃銅鑰匙插進機房，十三年前的鐘聲又響了。','撤離班表的背面，還有一張沒送出的尋人啟事。'],
   ['「沈小滿！」醫師一喊，女孩就抬起頭。原來她還記得。','玻璃底片映出一扇藏在水裡的門。'],
   ['報務員把晚安曲放給她聽。小滿小聲跟著唱。','你敲了三次逆鐘，鏡中浮現被忘記的臉。'],
   ['乘客們把最後一塊橋板架在軌道上。','你把路線圖折成兩半，起點與終點終於分開。'],
   ['母親醒來時，手已經不再發抖。','你記起了守橋那一夜，和沒能上車的理由。']
  ];
  const echo=(i:number)=>decisions[i]==='f'?'爐火燒得很旺，少了一個聲音。':echoes[i][decisions[i]==='p'?0:1];
  const path=stations.map((station,i)=>`<span class="${i<v.step?'passed':i===v.step?'here':''}" title="${station[1]}">${i<v.step?'✓':i%3===2?'♛':i+1}</span>`).join('');
  let content='';
  if(v.end>=0){
   const ending=finales[v.end];
   content=`<h2>${ending[0]}</h2><p>${ending[2]}</p><blockquote>「終點到了。請帶好您的行李，和您還記得的名字。」</blockquote>
   <p>結局收藏　${seen.length} / 4 · ${seen.map(f=>f[0]).join('、')}</p>
   ${choices(action('again','另一條路','重新出發 · 保留收藏與首通紀錄')+action('hard','長夜班次','敵方耐久 +12，攻擊 +2'))}`;
  }else if(!row){
   content=`<h2>零點十四分</h2><blockquote>${echo(4)}${echo(5)}</blockquote><p>齒輪停止了。最後一座轉轍器前，小滿把扳手交給你。你們能帶什麼回到地面？</p>
    ${choices(finales.map((f,i)=>action(String(i),f[1],['同行 ≥ 3','線索 ≥ 3','同行和線索各 ≥ 3','獨自守住列車'][i],!v.options[i])).join(''))}`;
  }else if(v.kit<0){
   content=`<h2>${row[1]}</h2><p>${row[2]}</p><blockquote>${row[3]}</blockquote>`;
   if(v.step===3||v.step===6)content+='<p>'+echo(v.step===3?0:2)+echo(v.step===3?1:3)+'</p>';
   if(!battle){
    content+=choices(action('p',row[4]!,'同行 +1 · 耐久上限 +2')+action('n',row[6]!,'線索 +1 · 爆發傷害 +2')+action('f','收集煤晶','燃料 +1 · 起始蓄能 +1，修復量 +3'));
   }else{
    const bonuses=['劍舞 · 斬擊 +1','雷霆 · 爆發 +3','守望 · 耐久 +3'].filter((_,i)=>blessing(s)&1<<i);
    content+=`<p>${["巨鉗重擊前會停頓，別急著用掉格擋的機會。","渡鴉在第三回合回血，星爆可以搶先擊破。","機關先蓄勢再重擊，第二次重擊可以穿透格擋。"][region]}選一件車具，失敗可重試。</p><small>${bonuses.length?'套裝共鳴　'+bonuses.join('、'):'穿齊任一套裝兩件可獲共鳴，無套裝也能通關。'}</small>`+choices(relics.map((name,i)=>action(String(i),name,traits[i])).join(''));
   }
  }else{
   const gauge=(label:string,value:number,max:number)=>`<div>${label} <b>${value} / ${max}</b><i><em style="width:${value*100/max}%"></em></i></div>`;
   const threat=v.incoming<0?'敵方將恢復 6':v.incoming===0?'蓄勢中，這回合不攻擊':'敵方將造成 '+v.incoming+' 傷害';
   content=`<div class="rail-gauges">${gauge('車體',v.hp,v.max)}${gauge(row[1],v.foe,v.boss)}</div>
    <p class="rail-threat">第 ${v.turn+1} / 18 回合　·　${threat}</p>
    <div class="rail-charge">${relics[v.kit]}　蓄能 ${'◆'.repeat(v.power)}${'◇'.repeat(5-v.power)}</div>
    ${choices(action('s','斬擊',v.strike+' 傷害 · 蓄能 +1')+action('g','格擋','擋 12 · 蓄能 +2'+(v.incoming>=8?' · 反擊 5':''))+action('b','星爆',v.burst+' 傷害 · 耗能 3',v.power<3)+action('r','修復',v.used?'本場已使用':'恢復 '+(10+3*v.fuel)+' · 限一次',v.used||v.hp===v.max))}
    <small>我方先手。格擋 8 以上的攻擊可反擊。18 回合內擊破敵人。</small>`;
  }
  const feedback=report||v.report;
  const library=seen.map(f=>`<details><summary>${f[0]}</summary><p>${f[2]}</p></details>`).join('');
  body.innerHTML=`<div class="rail-art">${panorama(scene,battle)}</div>
   <div class="rail-paper"><div class="rail-route">${j.hard?'長夜':'星軌'}　/　${row?row[0]+'　'+(v.step+1)+' of 9':'終站　/　黎明'}</div>
   <div class="rail-line">${path}</div>
   <div class="rail-stats"><span>同行　${v.people}</span><span>線索　${v.notes}</span><span>燃料　${v.fuel}</span></div>
   ${feedback&&v.end<0?`<div class="rail-report" role="status">${feedback}</div>`:''}
   ${content}
   <details><summary>行車手冊 · 旅程紀錄</summary><p>鍵盤可按 1～4 選擇，Esc 返回。每站只能選一條路，同行和線索決定終點。煤晶每場都能用。首度通過三區分別取得星塵 20／40／60、符鐵 5／10／15 和各一顆星核，上限外不累積。探索戰鬥在讀故事時暫停。每步自動儲存，隨時可返回。</p>
   ${decisions.split('').map((m,i)=>{const station=stations[i+Math.floor(i/2)];return `<p>${station[1]}　·　${m==='p'?station[5]:m==='n'?station[7]:'收集煤晶'}</p>`;}).join('')}</details>${library?'<details><summary>結局回顧 · '+seen.length+' / 4</summary>'+library+'</details>':''}</div>`;
  error.textContent=api.blocked()?'存檔保護中，請先返回處理同步。':'';
  body.onclick=e=>{
   const button=(e.target as Element).closest<HTMLButtonElement>('[data-move]');
   if(!button||button.disabled||performance.now()<lock)return;
   lock=performance.now()+280;
   try{
    if(s!==api.local())throw Error('角色已切換');
    let next='';
    api.transact(d=>{next=act(d,j.serial,button.dataset.move!);
     if(d.rail!.paid>j.paid){
      const a=s.rpg!.materials,b=d.rpg!.materials;
      next+=' 首通 · 星塵 +'+(b.dust-a.dust)+'、符鐵 +'+(b.iron-a.iron)+'、星核 +'+(b.core-a.core);
     }});
    report=next;render(true);panel.scrollTop=0;
   }catch(err){error.textContent=(err as Error).message;error.scrollIntoView({block:'nearest'});}
  };
 }
 return {render,open:()=>panel.open};
}
