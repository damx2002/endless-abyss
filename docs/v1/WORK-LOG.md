# V1進度保存

分支feat/v1-full-core-rpg；基線merge11e9dfa（parents acde13f、fd21f5d）。100項unit/build passed。
Gate0 browser initialpassed；cloud browser合併安全modal流程需取消再切forge，已修正，完整順序回歸在exec session62654。Gate0尚未宣稱全部完成。

rpg-content.ts目前只有內容registry（尚未接進正式遊戲，不算模組完成）。下一步在Gate0成功後實作RPG schema4遷移與狀態validator、domain世界／事件／試煉，以及Combat optional effects；以同一Combat，不另寫戰鬥引擎。規格原文在USER-REQUEST、ISSUE16、ISSUE14文件。原PR15/17與main未修改。

Gate0本機全回歸完成，100unit/build、全部8種browser suites及真實Auth/Firestore Emulator通過；開始B。

## Checkpoint B

Schema 4 strict migration and raw pre-V1 backup; old equipment/forge untouched. Three regions, twelve ordinary and six elite enemy identities, ten actual traits, three distinct Boss phases, twelve costed events with safe/bold expiry, three repeatable trials with first/replay core rewards, explicit failure/abandon return. World UI is secondary under Adventure, preserving five primary tabs. Existing original skeletal sprites are reused with region tint and skills; this is not a claim of eighteen new sprite sheets.

109 unit tests pass; production build passes; browser trial start/return/frontier/schema-backup/no-overflow passes at 360/390/412/1440. Legacy schema expectations intentionally now expect migration to 4. Inventory tests suppress unrelated event rewards when asserting exact sale gold; offline capacity fixtures have explicit adequate equipment, since new enemies carry actual threats. New skills and bounded RPG registries are foundations for C, not yet fully exposed as character growth UI. Gate A remote Actions passed run 40812754568.

## Checkpoint C

Completed three branches/twelve talent ranks, paid respec, three selectable new skills with real armor reduction/DoT/healing, three ordered slots and balanced/burst/survival strategies. Original Combat clock/RNG remains authoritative. Three 2/4-piece sets and six real equipment effects resolve independently from rendering; metadata only added to new drops/crafts. Eight recipes consume gold/materials atomically with nonce checks and retain outputs; batch/single disassembly previews and confirms, protecting locked/equipped/unknown-use items. Opt-in auto-disassembly shares receiveItem across online/offline, preserves Pareto candidates and high/special items, and falls back to storing loot at material cap. Old items/forge remain unchanged.

Same-origin tabs/PWA windows use one lifetime Web Lock. A second window is read-only and cannot claim offline rewards or mutate/save/upload. Closing the first then reloading the second safely acquires ownership.

116 unit tests, production build, four viewport growth/craft/dismantle/reload workflows and real same-context writer/takeover checks passed. 1,680 matrix rows / 5,040 fixed-seed simulations. Synthetic Lv170/C13 standard baseline final Boss mean 20.82s, sword-build18.47s, thunder20.59s, guardian24.21s; all won3/3, guardian incoming2141 vs baseline2608. Not player-save measurements. C/D/E/F further regression remains in progress.

## Checkpoint D

Six milestone claims (+one talent each), six repeatable accumulated-work contracts, eighteen achievements and36 discoverable entries now have actual progress, unique claims, resource grants and persisted records. Adventure next-goal guidance and an expedition goal/codex sub-menu are playable. Contracts count new V1 activity; old players may explicitly claim historical level/cycle achievements once, never auto-granted on login. Material/gold caps preflight entire claim. New resources and claims pass the original CAS conflict test.

Offline remains normal-only, conservative sustained capability,8h cap, no frontier/Boss/trial/event/goal advancement. Normal victories grant star dust; new offline loot uses the same opt-in dismantling/protection path. A persisted high-water timestamp prevents normal refresh and clock-rewind repeat settlement; save timestamps no longer move backwards. This is not a server anti-cheat claim against manually restoring an old JSON.

122 unit tests, build, four viewport goals/contracts/codex/reload workflows, fresh-character claim gates and the original mobile/desktop game-save browser suite passed. The initial B remote CI failed at an old multiline schema3 expectation; the legacy browser now explicitly removes RPG fields when constructing genuine pre-V1 fixtures and expects schema4 plus the V1 raw backup. Safety checks are retained.

## Checkpoint E

Official Node22-compatible PWA tooling, original icons and manifest, static-only SW, real offline cold app launch, safe prompt updates, same-schema rollback and failed-download retention completed.126 units passed. Real headed standalone window Firebase SDK + Auth/Firestore emulators passed first binding, reload continuity, cross-device reading, CAS conflict and offline recovery. Popup prevention returned exact auth/internal-error in this SDK/Emulator, now also offering safe Email fallback. Production Firebase/Rules/data untouched. Five-restart sale/undo resume regression passed after test cursor fixtures were explicitly migrated to schema4 rather than hashing obsolete schema3 payloads.

OS installation is administratively disabled in this environment. No policy changed; --app standalone is an actual separate window, not proof of physical S25 installation/Google OAuth. Those remain explicit manual gates. PWA metadata/size/cache paths, privacy scope, update safeguards and evidence are inPWA.md andcheckpoint-e.json. Final full regression/recording/CI remain F.

## Checkpoint F

Completed129 unit tests (including20,000 actual-engine endurance encounters and render-batch determinism), strict Node22 clean install, production PWA build, original game/save, five-restart sale/undo resume, mock cloud/provider/conflict/paused-RPG-control gate, art, mobile five-page, combat,67-item inventory and forge browser regressions; new world/growth/goals pass360/390/412/1440. Isolated Auth/Firestore emulators pass five SDK/rules suites, desktop/Android account registration/verification/password reset, plus real standalone-window SDK transactions/conflicts/recovery. No production network or player data writes.

Added129th protection test: unknown future stat metadata cannot be dismantled even with manual consent. Web Lock lifetime covers pagehide and historical-page restore; restoring a previously active page must reload/reacquire and is read-only while another window owns the character. New RPG buttons now react immediately to cloud-choice resolution while paused. Source fixes verified by unit/build, targeted cloud, resume, growth/bfcache and full PWA cold-launch/update/rollback checks.

Old visual expectation now explicitly expects schema4 while comparing every old character field unchanged. Forge boundary fixtures stand at a Boss so a fast ordinary victory cannot race the119-gold assertion. Account action tests wait for the actual mounted action UI before asserting OOB-code removal; URL stripping and secret-storage assertions remain intact. These are verification corrections, not removal of safety checks.

Saved67.24-second actual mobile recording: real cycle13 Boss→loot/materials→sale/undo→four-item disassembly→forge→recipe→talent/skill configuration→three real trial waves→unique milestone→continue. Screenshots and MP4 committed underdocs/v1/media. Fixed-seed full domain journeys cover a freshLv1 character toLv25/secondcycle and aLv170/C13 character retaining all old equipped IDs/stats.24 sustained economy scenarios show the value of29F farming or guardian allocation instead of pretending an unconfigured build can farm Bosses indefinitely. SeeBALANCE.md andeconomy.json.

Original base/head refs rechecked:main bd735ea,forge acde13f,cloud-resume fd21f5d unchanged. Only the V1 branch is pushed. Final GitHub Actions verification and Draft PR submission are the delivery step; no main merge, Pages deployment or Firebase Console/Rules/player-data changes.

## Final event and CI verification

Full remote Actions for9730e2f passed in11m51s:40879585022, including the real mobile loop recording, all old/new browser suites, PWA standalone/offline/update/rollback and Auth/Firestore Emulator. The earlier full-loop failure did not reproduce when validated early; rich diagnostics/screenshots are retained without dropping assertions. A separate2,000-seed check confirmed the recording fixture's Boss battle always wins, so no combat tuning was used to hide the failure.

Final review found fortune's saved buff lacked its resource application; it now grants bounded gold+12% on online victories and never multiplies offline rewards. Safe auto-events now skip a capped reward rather than silently switching to a risky option. Tests cover both behaviors;131 units/build/four-size world workflow passed. Storm's tooltip is corrected to its implemented thunder-specific bonus, no numerical coefficient changed. The Emulator UI test now waits16s against the unchanged15s CloudSync throttle. The final push reruns the same entire workflow; only its actual remote conclusion may be reported as the final commit's result.
