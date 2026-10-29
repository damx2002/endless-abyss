import { parseSave, type State } from "./game";
export const CLOUD_MAX_BYTES = 750_000; // Reserve >250 KiB below Firestore's 1 MiB document limit.
export interface CloudRecord {
  revision: number;
  payload: string;
  updatedAt: number;
}
export interface CloudPort {
  read(): Promise<CloudRecord | null>;
  write(payload: string, expected: number | null): Promise<CloudRecord>;
}
export interface ResumePort {
  assess(uid:string,remote:CloudRecord|null,local:State):Promise<'verified'|'unverified'|'changed'|'different-account'>;
  confirm(uid:string,remote:CloudRecord,local:State,valid:()=>boolean):Promise<boolean>;
}
export class RevisionConflict extends Error {
  constructor(public remote: CloudRecord | null) {
    super("revision-conflict");
  }
}
export function payloadFor(s: State) {
  const raw = JSON.stringify(s);
  parseSave(raw);
  if (new TextEncoder().encode(raw).byteLength > CLOUD_MAX_BYTES)
    throw Error("cloud/save-too-large");
  return raw;
}
export function decodeRecord(value: unknown): CloudRecord {
  const v = value as CloudRecord;
  if (
    !v ||
    !Number.isSafeInteger(v.revision) ||
    v.revision < 1 ||
    typeof v.payload !== "string" ||
    !Number.isFinite(v.updatedAt) ||
    v.updatedAt < 0
  )
    throw Error("cloud/invalid-document");
  payloadFor(parseSave(v.payload));
  if (new TextEncoder().encode(v.payload).byteLength > CLOUD_MAX_BYTES)
    throw Error("cloud/save-too-large");
  return v;
}
export function fingerprint(s: State) {
  const canonical = (v: any): any =>
    Array.isArray(v)
      ? v.map(canonical)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, canonical(v[k])]),
          )
        : v;
  return JSON.stringify(canonical({ ...s, savedAt: 0 }));
}
export interface SyncView {
  phase: string;
  lastSync: number | null;
  choice?: { remote: CloudRecord | null; reason?: "first"|"conflict"|"account" };
  error?: string;
}
export class CloudSync {
  private port: CloudPort | null = null;
  private uid:string|undefined;
  private identityEpoch=0;
  get scope(){return this.identityEpoch;}
  private session = 0;
  private busy = false;
  private expected: number | null = null;
  private baseline = "";
  private blocked = true;
  private nextAttempt = 0;
  private failures = 0;
  private lastWrite = -Infinity;
  view: SyncView = { phase: "未登入 · 本機遊玩", lastSync: null };
  constructor(
    private local: () => State,
    private replace: (s: State) => void,
    private notify: (view: SyncView) => void,
    private now = Date.now,
    private resume?:ResumePort,
  ) {}
  private emit(phase: string, choice?: SyncView["choice"], error?: string) {
    this.view = { phase, lastSync: this.view.lastSync, choice, error };
    this.notify(this.view);
  }
  private resetConnection() {
    this.session++;
    this.port = null;
    this.busy = false;
    this.blocked = true;
    this.lastWrite = -Infinity;
    this.nextAttempt = 0;
    this.failures = 0;
    this.view = { phase: "未登入 · 本機遊玩", lastSync: null };
    this.notify(this.view);
  }
  disconnect(){
    if(this.uid!==undefined)this.identityEpoch++;
    this.uid=undefined;this.resetConnection();
  }
  offline() {
    if (this.port)
      this.emit("目前離線；本機進度保留，恢復連線後再同步", this.view.choice);
  }
  async connect(port: CloudPort,uid?:string) {
    if(this.uid!==uid)this.identityEpoch++;
    this.resetConnection();
    this.port = port;
    this.uid=uid;
    const token = this.session;
    this.busy = true;
    this.emit("正在讀取雲端存檔");
    try {
      const remote = await port.read();
      if (token !== this.session) return;
      if (remote) decodeRecord(remote);
      const local=this.local();
      const verdict=uid&&this.resume?await this.resume.assess(uid,remote,local):"unverified";
      if(token!==this.session)return;
      if(this.local()!==local){this.emit("本機角色已變更，請選擇保留的存檔",{remote,reason:"first"});return;}
      const identical=!!uid&&!!remote&&verdict==="unverified"&&fingerprint(parseSave(remote.payload))===fingerprint(local);
      if(remote&&(verdict==="verified"||identical)){
        this.expected=remote.revision;this.baseline=fingerprint(parseSave(remote.payload));
        await this.remember(remote,local,token);
        if(token!==this.session)return;
        if(this.local()!==local){this.blocked=true;this.emit("本機角色已變更，請選擇保留的存檔",{remote,reason:"first"});return;}
        this.blocked=false;this.view.lastSync=this.now();this.emit("已安全續接雲端；本機進度保留");
      }else{
        const reason=verdict==="changed"?"conflict":verdict==="different-account"?"account":"first";
        this.emit(reason==="conflict"?"其他裝置已有變更，請選擇存檔":reason==="account"?"帳號不同，請選擇保留的存檔":"請選擇保留的存檔",{remote,reason});
      }
    } catch (e) {
      if (token === this.session){
        this.nextAttempt=this.now()+30000;
        this.emit("無法讀取雲端；本機進度保留", undefined, errorCode(e));
      }
    } finally {
      if (token === this.session) this.busy = false;
    }
  }
  async choose(which: "local" | "cloud") {
    if (this.busy || !this.port || !this.view.choice) return;
    const remote = this.view.choice.remote;
    if (which === "cloud") {
      if (!remote) return;
      const token = this.session;
      this.busy = true;
      try {
        const latest = await this.port.read();
        if (token !== this.session) return;
        if (latest) decodeRecord(latest);
        if (latest?.revision !== remote.revision) {
          this.emit("雲端又有變更，請重新選擇", { remote: latest,reason:"conflict" });
          return;
        }
        const s = parseSave(remote.payload);
        this.replace(s);
        const chosen=this.local();
        this.expected = remote.revision;
        this.baseline = fingerprint(chosen);
        this.blocked = false;
        this.view.lastSync = this.now();
        await this.remember(remote,chosen,token);
        if(token!==this.session)return;
        if(this.local()!==chosen){this.blocked=true;this.emit("本機角色已變更，請選擇保留的存檔",{remote,reason:"first"});return;}
        this.emit("已載入雲端存檔");
      } catch (e) {
        if (token === this.session)
          this.emit(
            "雲端讀檔失敗，本機進度保留",
            this.view.choice,
            errorCode(e),
          );
      } finally {
        if (token === this.session) this.busy = false;
      }
    } else {
      if (
        remote &&
        fingerprint(parseSave(remote.payload)) === fingerprint(this.local())
      ) {
        this.expected = remote.revision;
        this.baseline = fingerprint(this.local());
        this.blocked = false;
        this.emit("兩份進度相同，正在確認雲端版本");
        await this.sync(true);
        return;
      }
      this.expected = remote?.revision ?? null;
      this.blocked = false;
      this.baseline = "";
      await this.upload(true);
    }
  }
  async sync(manual = false) {
    if (!this.port || this.busy || this.view.choice) return;
    if (this.blocked) {
      if (manual||this.now()>=this.nextAttempt) await this.connect(this.port,this.uid);
      return;
    }
    if (!manual && this.now() < this.nextAttempt) return;
    let current: string,owner:State;
    try {
      owner=this.local();current = fingerprint(owner);
    } catch (e) {
      this.emit("本機存檔受保護，未同步", undefined, errorCode(e));
      return;
    }
    if (current === this.baseline) {
      if (!manual) return;
      this.busy = true;
      const token = this.session;
      try {
        const remote = await this.port.read();
        if (token !== this.session) return;
        if (remote) decodeRecord(remote);
        if(this.local()!==owner){this.blocked=true;this.emit("本機角色已變更，請選擇保留的存檔",{remote,reason:"first"});return;}
        if ((remote?.revision ?? null) !== this.expected) {
          this.blocked = true;
          this.emit("其他裝置已有變更，請選擇存檔", { remote,reason:"conflict" });
        } else {
          this.view.lastSync = this.now();
          if(remote)await this.remember(remote,this.local(),token);
          if(token!==this.session)return;
          if(this.local()!==owner){this.blocked=true;this.emit("本機角色已變更，請選擇保留的存檔",{remote,reason:"first"});return;}
          this.emit("已是最新，沒有需要上傳的變更");
        }
      } catch (e) {
        if (token === this.session)
          this.emit("無法檢查雲端，本機進度保留", undefined, errorCode(e));
      } finally {
        if (token === this.session) this.busy = false;
      }
      return;
    }
    await this.upload(manual);
  }
  private async remember(remote:CloudRecord,owner:State,token:number){
    if(this.resume&&this.uid)await this.resume.confirm(this.uid,remote,owner,()=>token===this.session&&this.local()===owner);
  }
  private async upload(manual: boolean) {
    if (!this.port || this.busy || this.blocked) return;
    if (this.now() - this.lastWrite < 15_000) {
      if (manual) this.emit("變更已保留，請稍候再同步");
      return;
    }
    const token = this.session,
      port = this.port,
      expected = this.expected;
    let payload: string, snapshot: string,owner:State;
    try {
      owner=this.local();payload = payloadFor(owner);
      snapshot = fingerprint(owner);
    } catch (e) {
      this.emit(
        "雲端存檔過大或無效；請匯出備份並整理背包",
        undefined,
        errorCode(e),
      );
      return;
    }
    this.busy = true;
    this.emit("正在同步");
    try {
      const result = await port.write(payload, expected);
      if (token !== this.session) return;
      decodeRecord(result);
      if(this.local()!==owner){this.blocked=true;this.emit("同步期間本機角色已切換，請選擇存檔",{remote:result,reason:"first"});return;}
      this.expected = result.revision;
      this.baseline = snapshot;
      this.lastWrite = this.now();
      this.nextAttempt = 0;
      this.failures = 0;
      this.view.lastSync = this.now();
      await this.remember(result,owner,token);
      if(token!==this.session)return;
      if(this.local()!==owner){this.blocked=true;this.emit("同步期間本機角色已切換，請選擇存檔",{remote:result,reason:"first"});return;}
      this.emit("同步完成");
    } catch (e) {
      if (token !== this.session) return;
      if (e instanceof RevisionConflict) {
        this.blocked = true;
        this.emit("版本衝突：自動上傳已停止，請選擇存檔", { remote: e.remote,reason:"conflict" });
      } else {
        this.failures++;
        this.nextAttempt =
          this.now() +
          Math.min(300_000, 30_000 * 2 ** Math.min(this.failures - 1, 4));
        this.emit("同步失敗；本機可繼續遊玩", undefined, errorCode(e));
      }
    } finally {
      if (token === this.session) this.busy = false;
    }
  }
}
export function errorCode(error: unknown) {
  const code = (error as { code?: string })?.code;
  return (
    code ?? (error instanceof Error ? error.message : "cloud/unknown-error")
  );
}
