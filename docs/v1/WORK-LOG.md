# V1進度保存

分支feat/v1-full-core-rpg；基線merge11e9dfa（parents acde13f、fd21f5d）。100項unit/build passed。
Gate0 browser initialpassed；cloud browser合併安全modal流程需取消再切forge，已修正，完整順序回歸在exec session62654。Gate0尚未宣稱全部完成。

rpg-content.ts目前只有內容registry（尚未接進正式遊戲，不算模組完成）。下一步在Gate0成功後實作RPG schema4遷移與狀態validator、domain世界／事件／試煉，以及Combat optional effects；以同一Combat，不另寫戰鬥引擎。規格原文在USER-REQUEST、ISSUE16、ISSUE14文件。原PR15/17與main未修改。

Gate0本機全回歸完成，100unit/build、全部8種browser suites及真實Auth/Firestore Emulator通過；開始B。

## Checkpoint B

Schema 4 strict migration and raw pre-V1 backup; old equipment/forge untouched. Three regions, twelve ordinary and six elite enemy identities, ten actual traits, three distinct Boss phases, twelve costed events with safe/bold expiry, three repeatable trials with first/replay core rewards, explicit failure/abandon return. World UI is secondary under Adventure, preserving five primary tabs. Existing original skeletal sprites are reused with region tint and skills; this is not a claim of eighteen new sprite sheets.

109 unit tests pass; production build passes; browser trial start/return/frontier/schema-backup/no-overflow passes at 360/390/412/1440. Legacy schema expectations intentionally now expect migration to 4. Inventory tests suppress unrelated event rewards when asserting exact sale gold; offline capacity fixtures have explicit adequate equipment, since new enemies carry actual threats. New skills and bounded RPG registries are foundations for C, not yet fully exposed as character growth UI. Gate A remote Actions passed run 40812754568.
