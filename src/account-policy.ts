export function nickname(value: string) {
  const name = value.trim();
  if ([...name].length < 1 || [...name].length > 20 || /[<>\p{C}]/u.test(name))
    throw Error("account/invalid-nickname");
  return name;
}
export function passwordPair(password: string, confirm: string) {
  if (password.length < 8 || password.length > 128)
    throw Error("account/password-length");
  if (password !== confirm) throw Error("account/password-mismatch");
}
export function accountMessage(error: unknown) {
  const code =
    (error as { code?: string })?.code ??
    (error instanceof Error ? error.message : "");
  return (
    (
      {
        "account/profile-update-failed":
          "帳號已建立，但暱稱尚未更新；請使用暱稱表單及驗證信功能繼續。",
        "account/invalid-nickname": "暱稱需為 1～20 字，不含控制字元或角括號。",
        "account/password-length":
          "密碼需為 8～128 字元，並符合 Firebase 專案的密碼政策。",
        "account/password-mismatch": "兩次輸入的密碼不一致。",
        "auth/invalid-email": "請輸入有效的電子郵件。",
        "auth/invalid-credential": "登入資料不正確，請重試或重設密碼。",
        "auth/wrong-password": "登入資料不正確，請重試或重設密碼。",
        "auth/user-not-found": "登入資料不正確，請重試或重設密碼。",
        "auth/email-already-in-use":
          "此信箱無法註冊，請先試電子郵件或 Google 登入，必要時重設密碼。",
        "auth/weak-password": "密碼不符合專案的安全政策，請使用更強的密碼。",
        "auth/operation-not-allowed":
          "Firebase 尚未啟用此登入方式，請專案管理者啟用 Email/Password。",
        "auth/account-exists-with-different-credential":
          "請先用既有登入方式登入，再明確選擇連結 Google；不會自動建立或合併另一份角色。",
        "auth/credential-already-in-use":
          "這個登入方式已屬於另一個帳號，不能直接連結。兩個 UID 的存檔不會自動合併。",
        "auth/popup-blocked":
          "請允許本站彈出視窗後，再按連結登入方式；不會自動切換帳號。",
        "auth/provider-already-linked": "這個登入方式已連結。",
        "auth/requires-recent-login":
          "請先登出並重新登入，再執行此敏感操作；角色不會被清除。",
        "auth/too-many-requests": "請求過於頻繁，請稍後再試。",
        "auth/network-request-failed": "目前無法連線，請檢查網路後重試。",
        "auth/expired-action-code": "此連結已過期，請重新寄送。",
        "auth/invalid-action-code": "此連結無效或已使用，請重新寄送。",
        "account/not-verified": "請先完成電子郵件驗證，再重新確認驗證狀態。",
        "account/wrong-email": "請使用目前帳號的同一個電子郵件連結密碼登入。",
      } as Record<string, string>
    )[code] ?? `操作未完成（${code || "未知錯誤"}），本機角色保留。`
  );
}
export function canSyncAccount(user: {
  emailVerified: boolean;
  isAnonymous: boolean;
  providerData: { providerId: string }[];
}) {
  return (
    !user.isAnonymous &&
    (!user.providerData.some((p) => p.providerId === "password") ||
      user.emailVerified)
  );
}
