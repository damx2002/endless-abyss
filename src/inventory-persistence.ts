import type {State} from './game';
import {sellMany,undoSale,type SaleReceipt} from './inventory';
// Synchronous localStorage commits: preserve only fields these operations own.
// Neither a failed write nor undo can roll back XP, gear, clears or new rewards.
function commit<T>(s:State,action:()=>T,persist:()=>boolean,backup:()=>void):T {
 const prior={bag:s.bag.slice(),stash:s.stash?.slice(),pending:s.pendingLoot,gold:s.gold,savedAt:s.savedAt};
 try{backup();}catch{throw Error('出售前備份失敗，未更動裝備或金幣；請匯出備份並檢查儲存空間');}
 try{
  const result=action();
  if(!persist())throw Error('本機存檔失敗，操作已取消，裝備與金幣未更動');
  return result;
 }catch(e){
  s.bag=prior.bag;s.gold=prior.gold;s.savedAt=prior.savedAt;
  if(prior.stash===undefined)delete s.stash;else s.stash=prior.stash;
  if(prior.pending===undefined)delete s.pendingLoot;else s.pendingLoot=prior.pending;
  throw e;
 }
}
export function persistSale(s:State,ids:string[],persist:()=>boolean,backup:()=>void,now=Date.now()){
 return commit(s,()=>sellMany(s,ids,now),persist,backup);
}
export function persistUndo(s:State,r:SaleReceipt,persist:()=>boolean,backup:()=>void,now=Date.now()){
 const used=r.used;
 try{return commit(s,()=>undoSale(s,r,false,now),persist,backup);}catch(e){r.used=used;throw e;}
}
