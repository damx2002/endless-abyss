export function updateBlockReason(v:{writer:boolean;protectedSave:boolean;saved:boolean;modal:boolean;undo:boolean;cloudChoice:boolean;cloudBusy:boolean}){
 return !v.writer||v.protectedSave||!v.saved?'本機存檔受保護，請先匯出備份。':v.modal?'請先完成或關閉目前確認視窗。':v.undo?'請先撤銷出售或等待30秒保護期結束，再更新。':v.cloudChoice||v.cloudBusy?'請先完成雲端選檔／同步，再更新。':undefined;
}
