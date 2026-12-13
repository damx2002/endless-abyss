import {stats,type State,type Item} from './game';
import {SETS,EQUIPMENT_EFFECTS} from './rpg-content';
import {setCounts} from './rpg-effects';
export function badges(s:State,item:Item){
 const set=SETS.find(x=>x.id===item.setId),fx=EQUIPMENT_EFFECTS.find(x=>x.id===item.effectId);
 if(!set&&!fx)return '';
 const count=set?(setCounts(s)[set.id]??0)+(s.gear[item.slot]?.setId===set.id?0:1):0;
 return '<small class="outfit-tag">'+[set?'◇ '+set.name+' '+count+' 件':'',fx?'✦ '+fx.name:''].filter(Boolean).join(' · ')+'</small>';
}
export function outfit(s:State){
 const counts=setCounts(s);
 return SETS.filter(x=>counts[x.id]).map(set=>{
  const n=counts[set.id];
  return `<p>◇ ${set.name} × ${n}　<span class="${n>=2?'positive':''}">${n>=2?'已啟用':'差 1 件'} · ${set.two}</span><br>四件 ${n>=4?'✓':'尚缺 '+(4-n)+' 件'} · ${set.four}</p>`;
 }).join('')||'擊敗各區首領取得套裝，穿兩件可開啟星軌共鳴。';
}
export function swapReport(s:State,item:Item){
 const next={...s,gear:{...s.gear,[item.slot]:item}},a=setCounts(s),b=setCounts(next);
 const before=stats(s),after=stats(next);
 const msg:string[]=[];
 for(const set of SETS)for(const n of [2,4]){
  const had=a[set.id]>=n,has=b[set.id]>=n;
  if(had!==has)msg.push((has?'啟用':'失去')+' '+set.name+' '+n+'件 · '+(n===2?set.two:set.four));
 }
 const prior=s.gear[item.slot]?.effectId;
 if(prior&&prior!==item.effectId)msg.push('卸下特效 · '+EQUIPMENT_EFFECTS.find(e=>e.id===prior)?.name);
 const labels={hp:'生命',atk:'攻擊',def:'防禦',crit:'暴擊',critDmg:'暴傷'};
 const changes=(Object.keys(labels) as (keyof typeof labels)[]).map(k=>{
  const pct=k==='crit'||k==='critDmg',d=+((after[k]-before[k])*(pct?100:1)).toFixed(2);
  return d?labels[k]+(d>0?' +':' ')+d+(pct?'%':''):'';
 }).filter(Boolean);
 return ['換裝後全身變化（含星紋與套裝）',changes.join('　')||'基礎屬性不變',...msg].join('\n');
}
