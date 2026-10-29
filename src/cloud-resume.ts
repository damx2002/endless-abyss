import {fingerprint,type CloudRecord,type ResumePort} from './cloud-sync';
import {parseSave,type State} from './game';
export const RESUME_KEY='endless-abyss-v1-cloud-resume';
const SAVE_KEY='endless-abyss-v1';
interface Cursor {version:1;uid:string;revision:number;base:string;local:string}
type StoragePort=Pick<Storage,'getItem'|'setItem'>;
const digest=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
function decode(raw:string|null):Cursor|null {
 try {const c=JSON.parse(raw??'null');return c&&c.version===1&&typeof c.uid==='string'&&c.uid.length>0&&c.uid.length<=128&&Number.isSafeInteger(c.revision)&&c.revision>0&&[c.base,c.local].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x))&&Object.keys(c).length===5?c:null;}catch{return null;}
}
// Browser-only continuity evidence, outside the portable character save. A crash
// between the save and this small cursor fails closed at the next launch.
export class ResumeJournal implements ResumePort {
 private owner:State;private cursor:Cursor|null=null;private priorUid:string|undefined;
 private ready:Promise<void>;private queue:Promise<unknown>;
 constructor(initial:State,private storage:StoragePort,enabled=true){
  this.owner=initial;
  let prior:Cursor|null=null;
  try{if(enabled)prior=decode(storage.getItem(RESUME_KEY));}catch{}
  this.priorUid=prior?.uid;
  // Capture BEFORE offline rewards/gameplay can mutate the running State.
  let initialFingerprint:string|undefined;
  try{initialFingerprint=fingerprint(initial);}catch{/* Optional metadata cannot block a valid local save/UI. */}
  this.ready=(async()=>{try{if(prior&&initialFingerprint!==undefined&&await digest(initialFingerprint)===prior.local)this.cursor=prior;}catch{/* Unavailable crypto/metadata never authorizes upload. */}})();
  this.queue=this.ready;
 }
 async assess(uid:string,remote:CloudRecord|null,local:State){
  await this.queue;
  if(this.priorUid&&this.priorUid!==uid)return 'different-account' as const;
  const c=this.cursor;
  if(!c||this.owner!==local||c.uid!==uid)return 'unverified' as const;
  if(!remote||remote.revision!==c.revision)return 'changed' as const;
  return await digest(fingerprint(parseSave(remote.payload)))===c.base?'verified' as const:'changed' as const;
 }
 private enqueue<T>(task:()=>Promise<T>):Promise<T>{const next=this.queue.then(task);this.queue=next.catch(()=>{});return next;}
 private persist(c:Cursor,snapshot:string,owner:State){
  // Never stamp a cursor onto another tab's/imported character or an unsaved mutation.
  const raw=this.storage.getItem(SAVE_KEY);
  if(this.owner!==owner||!raw||fingerprint(parseSave(raw))!==snapshot)return false;
  this.storage.setItem(RESUME_KEY,JSON.stringify(c));return true;
 }
 confirm(uid:string,remote:CloudRecord,owner:State,valid:()=>boolean){
  let snapshot:string,base:string;
  try{snapshot=fingerprint(owner);base=fingerprint(parseSave(remote.payload));}catch{return Promise.resolve(false);}
  return this.enqueue(async()=>{
   try{
    const [baseHash,localHash]=await Promise.all([digest(base),digest(snapshot)]);
    if(!valid())return false;
    this.owner=owner;this.priorUid=uid;this.cursor={version:1,uid,revision:remote.revision,base:baseHash,local:localHash};
    return this.persist(this.cursor,snapshot,owner);
   }catch{return false;}
  });
 }
 track(owner:State){
  let snapshot:string;
  try{snapshot=fingerprint(owner);}catch{return Promise.resolve();}
  return this.enqueue(async()=>{
   try{if(this.owner!==owner||!this.cursor)return;
    const c={...this.cursor,local:await digest(snapshot)};
    if(this.persist(c,snapshot,owner))this.cursor=c;
   }catch{/* Local save remains intact; no valid proof means explicit choice next time. */}
  });
 }
 async settled(){await this.queue;}
}
