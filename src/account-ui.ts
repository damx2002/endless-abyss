import type { User } from "firebase/auth";
import type { startFirebase } from "./firebase";
import { nickname, passwordPair, accountMessage } from "./account-policy";
type Service = ReturnType<typeof startFirebase>;
export function mountAccountUI(
  root: HTMLElement,
  service: Service,
  authBusy: (busy: boolean) => void = () => {},
) {
  root.innerHTML = `<p class="tiny">訪客可直接遊玩。帳號只使用 Firebase UID 綁定存檔；首次登入仍需選擇本機或雲端。</p><div id="account-guest"><form id="email-login"><fieldset disabled><legend>電子郵件登入</legend><label>電子郵件<input name="email" type="email" autocomplete="username" required maxlength="254"></label><label>密碼<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label><button>電子郵件登入</button></fieldset></form><details><summary>建立玩家帳號</summary><form id="email-register"><fieldset disabled><legend>註冊</legend><label>遊戲暱稱<input name="nickname" autocomplete="nickname" maxlength="40" required></label><label>電子郵件<input name="email" type="email" autocomplete="username" required maxlength="254"></label><label>自訂密碼<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label>再次輸入密碼<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><p class="tiny">密碼至少 8 字元；由 Firebase Authentication 管理。註冊後需驗證信箱才可同步角色。</p><button>註冊帳號</button></fieldset></form></details><form id="email-forgot"><fieldset disabled><legend>忘記密碼</legend><label>電子郵件<input name="email" type="email" autocomplete="email" required maxlength="254"></label><button>寄送重設密碼信</button></fieldset></form></div><div id="account-member" hidden><p id="account-uid" class="tiny"></p><p id="account-verification"></p><button type="button" id="send-verification">寄送驗證信</button><button type="button" id="check-verification">我已驗證，重新確認</button><form id="account-rename"><fieldset disabled><legend>遊戲暱稱</legend><label>暱稱<input name="nickname" autocomplete="nickname" required maxlength="40"></label><button>更新暱稱</button></fieldset></form><p id="account-providers"></p><button type="button" id="link-google">連結 Google 至目前帳號</button><details id="password-link"><summary>為目前帳號連結密碼登入</summary><form id="link-password"><fieldset disabled><label>目前帳號的同一信箱<input name="email" type="email" readonly autocomplete="username" required></label><label>新增登入密碼<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label>確認密碼<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><p class="tiny">只連結至目前 UID，不會合併兩個已存在的帳號或角色。</p><button>確認連結密碼登入</button></fieldset></form></details></div><section id="account-action" hidden><h3>電子郵件操作</h3><p id="account-action-info"></p><form id="action-reset" hidden><fieldset disabled><label>新密碼<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label>確認新密碼<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><button>設定新密碼</button></fieldset></form><button type="button" id="action-verify" hidden>確認驗證此電子郵件</button></section><p id="account-message" role="status" aria-live="polite"></p>`;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>("#" + id)!;
  let ready = false,
    busy = false,
    user: User | null = null;
  const message = (s: string) => {
    $("account-message").textContent = s;
  };
  const lock = () => {
    authBusy(!ready || busy);
    root
      .querySelectorAll<HTMLFieldSetElement>("fieldset")
      .forEach((f) => (f.disabled = !ready || busy));
    for (const id of [
      "send-verification",
      "check-verification",
      "link-google",
      "action-verify",
    ])
      $<HTMLButtonElement>(id).disabled = !ready || busy;
  };
  const task = async (fn: () => Promise<void>) => {
    if (busy || !ready) return;
    busy = true;
    lock();
    try {
      await fn();
    } catch (e) {
      message(accountMessage(e));
    } finally {
      busy = false;
      lock();
    }
  };
  const form = (
    id: string,
    fn: (values: Record<string, string>) => Promise<void>,
  ) => {
    $<HTMLFormElement>(id).onsubmit = (e) => {
      e.preventDefault();
      if (busy || !ready) return;
      const f = e.currentTarget as HTMLFormElement;
      const values: Record<string, string> = {};
      new FormData(f).forEach((v, k) => {
        if (typeof v === "string") values[k] = v;
      });
      f.querySelectorAll<HTMLInputElement>("input[type=password]").forEach(
        (i) => (i.value = ""),
      );
      void task(() => fn(values));
    };
  };
  form("email-login", async (v) => {
    await service.emailLogin(v.email, v.password);
    message("登入成功。請確認電子郵件狀態並選擇要綁定的角色。");
  });
  form("email-register", async (v) => {
    const name = nickname(v.nickname);
    passwordPair(v.password, v.confirm);
    await service.register(v.email, v.password, name);
    message("帳號已建立。請寄送驗證信並完成驗證，再選擇角色進度。");
    try {
      await service.verifyEmail();
      message(
        "帳號已建立，驗證信已寄出。請檢查收件匣／垃圾郵件並點擊驗證連結。",
      );
    } catch {
      message("帳號已建立，但驗證信尚未寄出；請稍後按「寄送驗證信」重試。");
    }
  });
  form("email-forgot", async (v) => {
    try {
      await service.resetEmail(v.email);
    } catch (e) {
      if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
    }
    message(
      "若此信箱可用於密碼登入，將收到重設密碼信；請檢查收件匣／垃圾郵件。",
    );
  });
  form("account-rename", async (v) => {
    await service.rename(v.nickname);
    message("暱稱已更新。");
  });
  $("send-verification").onclick = () =>
    void task(async () => {
      await service.verifyEmail();
      message("驗證信已寄出，請檢查收件匣／垃圾郵件。");
    });
  $("check-verification").onclick = () =>
    void task(async () => {
      await service.refresh();
      message(
        service.current()?.emailVerified
          ? "電子郵件已驗證，請選擇存檔。"
          : "尚未確認驗證完成，請先點擊信件連結後再試。",
      );
    });
  $("link-google").onclick = () => {
    if (
      !user ||
      !confirm(
        "確定將 Google 登入連結至目前帳號？UID 與角色不變；若 Google 已屬於另一個 UID，會拒絕連結，不合併角色。",
      )
    )
      return;
    void task(async () => {
      await service.linkGoogle();
      message("Google 已連結，之後兩種登入方式使用同一 UID。");
    });
  };
  form("link-password", async (v) => {
    passwordPair(v.password, v.confirm);
    if (
      !confirm("確定為目前帳號新增電子郵件密碼登入？此操作不會建立另一個 UID。")
    )
      return;
    await service.linkPassword(v.email, v.password);
    message("密碼登入已連結；兩種登入方式共用同一 UID 與雲端角色。");
  });
  // Codes only live in this closure: remove them from the visible URL, never store them.
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode"),
    code = params.get("oobCode");
  if (code) {
    params.delete("oobCode");
    params.delete("apiKey");
    params.delete("mode");
    history.replaceState(
      null,
      "",
      location.pathname + (params.size ? "?" + params : "") + location.hash,
    );
    $("account-action").hidden = false;
    if (!["resetPassword", "verifyEmail"].includes(mode ?? ""))
      $("account-action-info").textContent =
        "此類型連結尚不支援，請使用 Firebase 信件中的預設操作頁。";
    form("action-reset", async (v) => {
      passwordPair(v.password, v.confirm);
      await service.resetPassword(code, v.password);
      $("action-reset").hidden = true;
      $("account-action-info").textContent = "密碼已重設，請重新登入。";
      message("密碼重設成功。");
    });
    $("action-verify").onclick = () =>
      void task(async () => {
        await service.applyVerification(code);
        $("action-verify").hidden = true;
        $("account-action-info").textContent =
          "驗證成功，請登入或重新確認狀態。";
        message("電子郵件驗證完成。");
      });
  }
  return {
    run: task,
    show(next: User | null) {
      user = next;
      $("account-guest").hidden = !!user;
      $("account-member").hidden = !user;
      if (user) {
        $("account-uid").textContent = "帳號 UID：" + user.uid;
        const providers = (user.providerData ?? []).map((p) => p.providerId);
        $("account-providers").textContent =
          "已連結登入方式：" + providers.join("、");
        $("account-verification").textContent = user.emailVerified
          ? "電子郵件已驗證"
          : "請先完成電子郵件驗證，暫不綁定或上傳角色。";
        $("send-verification").hidden = user.emailVerified;
        $("check-verification").hidden = user.emailVerified;
        $("link-google").hidden = providers.includes("google.com");
        $("password-link").hidden = providers.includes("password");
        (
          $<HTMLFormElement>("link-password").elements.namedItem(
            "email",
          ) as HTMLInputElement
        ).value = user.email ?? "";
        (
          $<HTMLFormElement>("account-rename").elements.namedItem(
            "nickname",
          ) as HTMLInputElement
        ).value = user.displayName ?? "";
      } else {
        root
          .querySelectorAll<HTMLFormElement>("form")
          .forEach((f) => f.reset());
      }
      root
        .querySelectorAll<HTMLInputElement>("input[type=password]")
        .forEach((i) => (i.value = ""));
    },
    async enable() {
      ready = true;
      lock();
      if (code && ["resetPassword", "verifyEmail"].includes(mode ?? ""))
        await task(async () => {
          const email = await service.inspectAction(mode!, code);
          $("account-action-info").textContent =
            (email ?? "此信箱") + "：請確認以下操作。";
          $("action-reset").hidden = mode !== "resetPassword";
          $("action-verify").hidden = mode !== "verifyEmail";
        });
    },
  };
}
