import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,loot,parseSave,type State} from '../src/game';
import {CloudSync,RevisionConflict,payloadFor,type CloudRecord,type CloudPort} from '../src/cloud-sync';
import {ResumeJournal,RESUME_KEY} from '../src/cloud-resume';
import {persistSale,persistUndo} from '../src/inventory-persistence';
const KEY='endless-abyss-v1';
function fixture(){
 const data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
 let remote:CloudRecord|null=null,writes=0,fail=false,clock=100000;
 const port:CloudPort={read:async()=>{if(fail)throw Error('offline');return remote?structuredClone(remote):null;},write:async(payload,expected)=>{if(fail)throw Error('offline');if((remote?.revision??null)!==expected)throw new RevisionConflict(remote);writes++;return remote={payload,revision:(expected??0)+1,updatedAt:clock};}};
 const seed=fresh();seed.gold=1000;seed.bag=[loot(10,()=>0)];seed.bag[0].locked=false;seed.lootPolicy='smart';seed.cleanup={mode:'safe',highQuality:false};storage.setItem(KEY,JSON.stringify(seed));
 function launch(){let state=parseSave(storage.getItem(KEY)!);const journal=new ResumeJournal(state,storage);
  const sync=new CloudSync(()=>state,s=>{storage.setItem(KEY+'-before-cloud',JSON.stringify(state));state=s;storage.setItem(KEY,JSON.stringify(s));},()=>{},()=>clock,journal);
  return {sync,journal,get state(){return state;},save(){storage.setItem(KEY,JSON.stringify(state));void journal.track(state);return true;},backup(){storage.setItem(KEY+'-before-local-sale',JSON.stringify(state));}};
 }
 return {data,storage,port,launch,get remote(){return remote;},set remote(r:CloudRecord|null){remote=r;},get writes(){return writes;},set fail(v:boolean){fail=v;},advance(){clock+=60000;}};
}
async function bound(f=fixture()){const l=f.launch();await l.sync.connect(f.port,'alice');assert.ok(l.sync.view.choice);await l.sync.choose('local');await l.journal.settled();return f;}
test('same UID: reopen five times, sale/undo and manual checks require no upload choice or duplicate revision',async()=>{
 const f=await bound(),original=JSON.parse(f.storage.getItem(KEY)!);
 for(let n=0;n<5;n++){
  const l=f.launch();await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice,undefined);assert.match(l.sync.view.phase,/安全續接/);
  const r=persistSale(l.state,[l.state.bag[0].id],l.save,l.backup);persistUndo(l.state,r,l.save,l.backup);await l.journal.settled();
  assert.deepEqual(l.state.bag,original.bag);assert.equal(l.state.gold,original.gold);await l.sync.sync(true);assert.equal(f.writes,1);assert.equal(f.remote!.revision,1);l.sync.disconnect();
 }
});
test('offline progression before late Auth resumes only after checking unchanged revision; next upload still uses CAS',async()=>{
 const f=await bound(),l=f.launch();l.state.gold+=77;l.state.kills++;l.save();await l.journal.settled();await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice,undefined);assert.equal(f.writes,1);
 f.advance();await l.sync.sync();assert.equal(f.writes,2);assert.equal(parseSave(f.remote!.payload).gold,1077);
 const b=f.launch();await b.sync.connect(f.port,'alice');f.remote={...f.remote!,revision:3,payload:payloadFor({...b.state,gold:9999})};b.state.gold++;b.save();await b.sync.sync();assert.equal(b.sync.view.choice?.reason,'conflict');assert.equal(parseSave(f.remote!.payload).gold,9999);
});
test('remote newer/deleted or same revision with different base never auto-uploads; local backup captures latest sale',async()=>{
 for(const change of ['newer','deleted','tampered'] as const){const f=await bound(),l=f.launch();
  f.remote=change==='deleted'?null:{...f.remote!,revision:change==='newer'?2:1,payload:payloadFor({...l.state,gold:2222})};
  await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice?.reason,'conflict');const remote=JSON.stringify(f.remote);
  const r=persistSale(l.state,[l.state.bag[0].id],l.save,l.backup);assert.equal(l.state.bag.length,0);assert.equal(JSON.parse(f.storage.getItem(KEY+'-before-local-sale')!).bag.length,1);await l.sync.sync(true);assert.equal(JSON.stringify(f.remote),remote);
  persistUndo(l.state,r,l.save,l.backup);assert.equal(l.state.gold,1000);await l.journal.settled();
 }
});
test('unbound/mismatched UID/invalid cursor/imported local content stays explicit; identical content may attach without writing',async()=>{
 const f=fixture();f.remote={revision:7,payload:payloadFor({...parseSave(f.storage.getItem(KEY)!),gold:1001}),updatedAt:1};
 let l=f.launch();await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice?.reason,'first');assert.equal(f.writes,0);
 f.remote={...f.remote,payload:f.storage.getItem(KEY)!};l=f.launch();await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice,undefined);assert.equal(f.writes,0);
 l.sync.disconnect();l=f.launch();await l.sync.connect(f.port,'bob');assert.equal(l.sync.view.choice?.reason,'account');await l.sync.sync(true);assert.equal(f.writes,0);
 const old=parseSave(f.storage.getItem(KEY)!);old.gold+=100;f.storage.setItem(KEY,JSON.stringify(old));l=f.launch();await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice?.reason,'first');
 for(const bad of ['{}','not-json',JSON.stringify({version:1,uid:'alice',revision:-1,base:'x',local:'x'})]){f.storage.setItem(RESUME_KEY,bad);l=f.launch();await l.sync.connect(f.port,'alice');assert.ok(l.sync.view.choice);}
});
test('failed initial read cannot upload; recovery verifies same UID baseline and does not replay offline rewards',async()=>{
 const f=await bound(),l=f.launch(),before=structuredClone(l.state);f.fail=true;await l.sync.connect(f.port,'alice');assert.equal(l.sync.view.choice,undefined);assert.match(l.sync.view.phase,/無法讀取/);l.state.gold+=10;l.save();await l.sync.sync();assert.equal(f.writes,1);
 f.fail=false;await l.sync.sync(true);assert.match(l.sync.view.phase,/安全續接/);assert.equal(l.state.gold,before.gold+10);assert.equal(l.state.xp,before.xp);assert.equal(l.state.kills,before.kills);assert.equal(f.writes,1);
});
test('cursor quota failure and crash between save/cursor fail closed without losing character',async()=>{
 const f=await bound(),l=f.launch();l.state.gold++;f.storage.setItem(KEY,JSON.stringify(l.state)); // crash: no track
 const b=f.launch();await b.sync.connect(f.port,'alice');assert.ok(b.sync.view.choice);assert.equal(b.state.gold,1001);assert.equal(f.writes,1);
 const store={getItem:f.storage.getItem,setItem:()=>{throw Error('quota');}},j=new ResumeJournal(b.state,store);assert.equal(await j.confirm('alice',f.remote!,b.state,()=>true),false);assert.equal(f.storage.getItem(KEY),JSON.stringify(b.state));
});
test('sale backup/persistence and undo failures are atomic, keep locks/rolls/policy and permit retry without duplicate gold',()=>{
 const f=fixture(),l=f.launch(),raw=JSON.stringify(l.state),id=l.state.bag[0].id;
 assert.throws(()=>persistSale(l.state,[id],l.save,()=>{throw Error('quota');}),/備份失敗/);assert.equal(JSON.stringify(l.state),raw);
 assert.throws(()=>persistSale(l.state,[id],()=>false,l.backup),/存檔失敗/);assert.equal(JSON.stringify(l.state),raw);
 const r=persistSale(l.state,[id],l.save,l.backup),sold=JSON.stringify(l.state);assert.throws(()=>persistSale(l.state,[id],l.save,l.backup));assert.equal(JSON.stringify(l.state),sold);
 assert.throws(()=>persistUndo(l.state,r,()=>false,l.backup),/存檔失敗/);assert.equal(r.used,false);assert.equal(JSON.stringify(l.state),sold);
 persistUndo(l.state,r,l.save,l.backup);assert.equal(JSON.stringify(l.state),raw);assert.throws(()=>persistUndo(l.state,r,l.save,l.backup));assert.equal(JSON.stringify(l.state),raw);
});
test('cloud download after local-only sale backs up latest character; old undo cannot target replacement',async()=>{
 const f=await bound(),l=f.launch(),cloud={...l.state,gold:7777};f.remote={revision:2,payload:payloadFor(cloud),updatedAt:1};await l.sync.connect(f.port,'alice');
 const old=l.state,r=persistSale(old,[old.bag[0].id],l.save,l.backup);old.xp+=3;l.save();await l.sync.choose('cloud');
 const backup=parseSave(f.storage.getItem(KEY+'-before-cloud')!);assert.equal(backup.gold,1010);assert.equal(backup.xp,3);assert.equal(backup.bag.length,0);assert.equal(l.state.gold,7777);assert.notEqual(old,l.state);assert.throws(()=>persistUndo(l.state,r,l.save,l.backup));assert.equal(f.remote!.revision,2);
});

test('changing character while resume proof/confirmation awaits never authorizes the replacement',async()=>{
 for(const phase of ['assess','confirm']){
  let local=fresh(),release!:()=>void;
  const original=local,remote={revision:1,payload:payloadFor(local),updatedAt:1};
  const pause=()=>new Promise<void>(r=>release=r);
  const proof={assess:async()=>{if(phase==='assess')await pause();return 'verified' as const;},confirm:async()=>{if(phase==='confirm')await pause();return true;}};
  let writes=0;const c=new CloudSync(()=>local,()=>{},()=>{},Date.now,proof),connecting=c.connect({read:async()=>remote,write:async()=>{writes++;return remote;}},'alice');
  while(!release)await new Promise(r=>setTimeout(r,0));local={...original,gold:999};release();await connecting;await c.sync(true);assert.ok(c.view.choice);assert.equal(writes,0);assert.equal(local.gold,999);
 }
});
test('logout invalidates an awaiting journal confirmation instead of stamping another UID',async()=>{
 const f=fixture(),l=f.launch(),old=f.storage.getItem(RESUME_KEY);assert.equal(await l.journal.confirm('alice',{revision:1,payload:payloadFor(l.state),updatedAt:1},l.state,()=>false),false);assert.equal(f.storage.getItem(RESUME_KEY),old);
});

test('protected local getter during explicit upload is caught; never writes damaged data',async()=>{
 let protectedSave=false,writes=0;const state=fresh();const c=new CloudSync(()=>{if(protectedSave)throw Error('cloud/local-save-protected');return state;},()=>{},()=>{});
 await c.connect({read:async()=>null,write:async()=>{writes++;return {revision:1,payload:payloadFor(state),updatedAt:1}}});protectedSave=true;await c.choose('local');assert.equal(writes,0);assert.match(c.view.phase,/無效/);
});

test('same UID network retry preserves sale identity/undo; automatic recovery verifies before any upload',async()=>{
 const f=await bound(),l=f.launch();f.fail=true;await l.sync.connect(f.port,'alice');const identity=l.sync.scope;
 const r=persistSale(l.state,[l.state.bag[0].id],l.save,l.backup);await l.journal.settled();
 f.fail=false;await l.sync.sync();assert.equal(l.sync.scope,identity);assert.match(l.sync.view.phase,/無法讀取/);f.advance();await l.sync.sync();assert.equal(l.sync.scope,identity);assert.equal(l.sync.view.choice,undefined);assert.equal(f.writes,1);
 persistUndo(l.state,r,l.save,l.backup);assert.equal(l.state.gold,1000);assert.equal(l.state.bag.length,1);l.sync.disconnect();assert.notEqual(l.sync.scope,identity);
});

test('optional fingerprint failures do not turn a persisted local character into a failed sale',async()=>{
 const s=fresh() as State&{future?:unknown};let nested:unknown='future';for(let n=0;n<2500;n++)nested={next:nested};s.future=nested;
 const raw=JSON.stringify(s),storage={getItem:()=>raw,setItem:()=>{throw Error('no metadata writes expected')}};
 let journal!:ResumeJournal;assert.doesNotThrow(()=>{journal=new ResumeJournal(s,storage)});await journal.track(s);await journal.settled();assert.equal(storage.getItem(),raw);assert.equal(await journal.assess('alice',null,s),'unverified');
});
