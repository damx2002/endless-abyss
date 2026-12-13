import type {Item,Slot,State,Stats} from './game';
// Fixed prices; character level/cycle never reprices an already visible upgrade.
export const FORGE={maxLevel:10,bonusPerLevel:.02,baseCost:120,costGrowth:2.5} as const;
export const forgeLevel=(s:State,slot:Slot)=>s.forge?.[slot]??0;
export function forgeCost(level:number):number|null {
 if(!Number.isInteger(level)||level<0||level>FORGE.maxLevel)throw Error('星紋等級無效');
 return level===FORGE.maxLevel?null:Math.round(FORGE.baseCost*FORGE.costGrowth**level);
}
export function effectiveItemStats(item:Item|undefined,level:number):Stats {
 forgeCost(level);
 const v:Stats=item?{...item.stats}:{hp:0,atk:0,def:0,crit:0,critDmg:0};
 if(level===0)return v;
 for(const key of ['hp','atk','def'] as const)v[key]=+(v[key]*(1+FORGE.bonusPerLevel*level)).toFixed(4);
 return v;
}
export function forgeQuote(s:State,slot:Slot,steps=1) {
 const level=forgeLevel(s,slot),item=s.gear[slot];
 if(!Number.isInteger(steps)||steps<1||steps>10)throw Error('連續鍛造次數無效');
 const target=Math.min(FORGE.maxLevel,level+steps);
 let cost=forgeCost(level);
 if(cost!==null)for(let i=level+1;i<target;i++)cost+=forgeCost(i)!;
 const before=effectiveItemStats(item,level),after=effectiveItemStats(item,target);
 const delta={hp:+(after.hp-before.hp).toFixed(4),atk:+(after.atk-before.atk).toFixed(4),def:+(after.def-before.def).toFixed(4)};
 return {level,target,cost,before,after,delta,itemId:item?.id};
}
// Quote is an optimistic local purchase token. A repeated event with the same
// level/item cannot charge twice, even when the player can afford another level.
export function forgeSlot(s:State,slot:Slot,expected:{level:number;itemId:string|undefined;target?:number},blocked=false) {
 if(blocked)throw Error('請先處理雲端選檔／衝突或存檔保護，未扣款');
 if(!['武器','頭盔','盔甲','手套','鞋子','戒指'].includes(slot))throw Error('部位無效');
 const quote=forgeQuote(s,slot,expected.target===undefined?1:Math.max(1,expected.target-expected.level));
 if(expected.target!==undefined&&quote.target!==expected.target)throw Error('鍛造預覽已過期，未扣款');
 if(quote.level!==expected.level||quote.itemId!==expected.itemId)throw Error('裝備或星紋已變更，請重新查看費用；未扣款');
 if(!quote.itemId)throw Error('請先穿戴此部位的裝備，未扣款');
 if(quote.cost===null)throw Error('此部位星紋已達 +10');
 if(!Number.isSafeInteger(s.gold)||s.gold<quote.cost)throw Error('金幣不足或超過安全範圍，未扣款');
 const nextGold=s.gold-quote.cost;
 if(!Number.isSafeInteger(nextGold)||nextGold<0)throw Error('金幣無效，未扣款');
 s.forge={...s.forge,[slot]:quote.target};s.gold=nextGold;
 return quote;
}
