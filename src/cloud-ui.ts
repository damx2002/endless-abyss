import { mountAccountUI } from "./account-ui";
import { canSyncAccount, accountMessage } from "./account-policy";
import { CloudSync, errorCode, type SyncView, type ResumePort } from "./cloud-sync";
import { configured, startFirebase } from "./firebase";
import { parseSave, type State } from "./game";
export function mountCloudUI(
  root: HTMLElement,
  local: () => State,
  replace: (s: State) => void,
  identity: (name: string) => void = () => {},
  resume?:ResumePort,
) {
  root.innerHTML = `<div class="cloud-heading"><strong>跨裝置雲端存檔</strong><span id="cloud-user">未登入</span></div><div class="cloud-actions"><button id="cloud-login">Google 登入</button><button id="cloud-redirect" hidden>改用整頁跳轉登入</button><button id="cloud-logout" hidden>登出</button><button id="cloud-sync" disabled>立即同步／重試</button></div><div id="account-root"></div><p id="cloud-status" role="status"></p><p id="cloud-time"></p><div id="cloud-choice" hidden><p id="cloud-compare"></p><p>選擇本機將嘗試取代雲端；選擇雲端將先備份本機，再載入雲端。不會自動合併角色。載入雲端不重複發放離線獎勵；本機已結算的獎勵也會被所選雲端進度取代。</p><button id="keep-local">保留本機並上傳</button><button id="keep-cloud">保留雲端並載入</button><button id="cloud-backup">下載目前本機備份</button></div><p class="tiny">未登入或離線仍可遊玩。自動同步每分鐘檢查一次，只上傳有變更的角色資料；首次登入與衝突需手動選擇。</p>`;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>("#" + id)!;
  const summary = (s: State) =>
    `Lv.${s.level}／第${s.clears + 1}輪／${s.floor}層 ${s.battle}/5／金幣${s.gold}／背包${s.bag.length}件／星紋總等級${Object.values(s.forge??{}).reduce((a,b)=>a+b,0)}`;
  const sync = new CloudSync(local, replace, (v: SyncView) => {
    $("cloud-status").textContent =
      v.phase + (v.error ? "（" + v.error + "）" : "");
    $("cloud-time").textContent = v.lastSync
      ? "最近同步：" + new Date(v.lastSync).toLocaleString("zh-TW")
      : "最近同步：尚未同步";
    $("cloud-choice").hidden = !v.choice;
    if (v.choice) {
      let remote = "雲端尚無存檔";
      if (v.choice.remote)
        remote =
          summary(parseSave(v.choice.remote.payload)) +
          `／revision ${v.choice.remote.revision}／雲端更新 ${new Date(v.choice.remote.updatedAt).toLocaleString("zh-TW")}`;
      $("cloud-compare").textContent =
        `目前本機：${summary(local())}；雲端：${remote}`;
      $<HTMLButtonElement>("keep-cloud").disabled = !v.choice.remote;
    }
  },Date.now,resume);
  $("cloud-backup").onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(local())], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "endless-abyss-before-cloud.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("keep-local").onclick = () => {
    if (
      confirm(
        "確定保留目前本機進度（" + summary(local()) + "）並嘗試覆蓋雲端？",
      )
    )
      void sync.choose("local");
  };
  $("keep-cloud").onclick = () => {
    if (confirm("確定備份本機並載入所顯示的雲端存檔？"))
      void sync.choose("cloud");
  };
  $("cloud-sync").onclick = () => void sync.sync(true);
  if (!configured) {
    $("cloud-status").textContent =
      "尚未設定 Firebase；本機遊玩與 JSON 備份照常使用。";
    $<HTMLButtonElement>("cloud-login").disabled = true;
    return sync;
  }
  try {
    let connectedUid: string | null = null;
    $<HTMLButtonElement>("cloud-login").disabled = true;
    const firebase = startFirebase((user) => {
      $("cloud-user").textContent =
        user?.displayName ?? (user ? "已登入" : "未登入");
      $("cloud-login").hidden = !!user;
      $("cloud-logout").hidden = !user;
      const eligible =
        !!user &&
        canSyncAccount({
          ...user,
          providerData: user.providerData ?? [],
          isAnonymous: !!user.isAnonymous,
        });
      $<HTMLButtonElement>("cloud-sync").disabled = !eligible;
      accounts.show(user);
      identity(user?.displayName || "流浪騎士");
      $("cloud-redirect").hidden = true;
      if (user && eligible) {
        if (connectedUid !== user.uid) {
          connectedUid = user.uid;
          void sync.connect(firebase.port(user.uid),user.uid);
        }
      } else {
        connectedUid = null;
        sync.disconnect();
        if (user)
          $("cloud-status").textContent =
            "電子郵件尚未驗證，本機角色保留；驗證後才會選擇綁定進度。";
      }
    });
    const accounts = mountAccountUI($("account-root"), firebase, (busy) => {
      for (const id of ["cloud-login", "cloud-redirect", "cloud-logout"])
        $<HTMLButtonElement>(id).disabled = busy;
    });
    const authError = (e: unknown) => {
      const code = errorCode(e);
      $("cloud-status").textContent =
        "登入／登出失敗（" + code + "）。本機進度保留。";
      if (
        [
          "auth/account-exists-with-different-credential",
          "auth/credential-already-in-use",
        ].includes(code)
      )
        $("cloud-status").textContent += " " + accountMessage(e);
      if (code === "auth/unauthorized-domain")
        $("cloud-status").textContent +=
          " 請在 Firebase Authentication 授權 damx2002.github.io（本機測試另需 localhost）。";
      if (
        code === "auth/network-request-failed" ||
        code === "auth/internal-error"
      )
        $("cloud-status").textContent +=
          " 請檢查網路是否可存取 Google 登入服務後再重試。";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment" ||
        code === "auth/internal-error"
      ) {
        $("cloud-redirect").hidden = false;
        $("cloud-status").textContent +=
          " 請允許此網站彈出視窗後重試，或使用下方電子郵件／密碼登入（已明確連結的同一帳號沿用相同 UID）。安裝版也可返回原瀏覽器完成登入後再開啟；不同瀏覽器不保證共享登入狀態。亦可自行選擇整頁跳轉；GitHub Pages 上若瀏覽器阻擋跨網站儲存，跳轉登入可能無法完成，請改用允許 popup 的瀏覽器。";
      }
    };
    $("cloud-login").onclick = () => {
      void accounts.run(async () => {
        await firebase.login().catch(authError);
      });
    };
    $("cloud-redirect").onclick = () => {
      if (
        confirm(
          "將離開遊戲進入 Google 登入。若跨網站儲存受限，請返回並改用 popup 登入。",
        )
      )
        void accounts.run(async () => {
          await firebase.redirect().catch(authError);
        });
    };
    $("cloud-logout").onclick = () => {
      void accounts.run(async () => {
        sync.disconnect();
        await firebase.logout().catch((e) => {
          authError(e);
          const user = firebase.current();
          if (user) void sync.connect(firebase.port(user.uid),user.uid);
        });
      });
    };
    void firebase
      .ready()
      .then(async () => {
        await accounts.enable();
        firebase.observe();
        $<HTMLButtonElement>("cloud-login").disabled = false;
        void firebase.redirectResult().catch(authError);
      })
      .catch(authError);
    setInterval(() => {
      if (navigator.onLine) void sync.sync();
    }, 60_000);
    window.addEventListener("online", () => void sync.sync(true));
    window.addEventListener("offline", () => sync.offline());
  } catch (e) {
    $("cloud-status").textContent =
      "Firebase 初始化失敗；本機進度保留（" + errorCode(e) + "）";
  }
  return sync;
}
