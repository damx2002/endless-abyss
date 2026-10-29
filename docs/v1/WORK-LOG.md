# V1進度保存

分支feat/v1-full-core-rpg；基線merge11e9dfa（parents acde13f、fd21f5d）。100項unit/build passed。
Gate0 browser initialpassed；cloud browser合併安全modal流程需取消再切forge，已修正，完整順序回歸在exec session62654。Gate0尚未宣稱全部完成。

rpg-content.ts目前只有內容registry（尚未接進正式遊戲，不算模組完成）。下一步在Gate0成功後實作RPG schema4遷移與狀態validator、domain世界／事件／試煉，以及Combat optional effects；以同一Combat，不另寫戰鬥引擎。規格原文在USER-REQUEST、ISSUE16、ISSUE14文件。原PR15/17與main未修改。

Gate0本機全回歸完成，100unit/build、全部8種browser suites及真實Auth/Firestore Emulator通過；開始B。
