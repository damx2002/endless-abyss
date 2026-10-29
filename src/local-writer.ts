// A Web Lock serializes the entire local character lifetime across same-origin
// tabs/PWA windows. Storage events alone are not a compare-and-swap primitive.
export async function acquireLocalWriter():Promise<boolean>{
 if(!navigator.locks)return false; // fail closed, never pretend localStorage has an atomic lock
 return new Promise(resolve=>{
  void navigator.locks.request('endless-abyss-character-writer',{ifAvailable:true},async lock=>{
   if(!lock){resolve(false);return;}
   let release!:()=>void;const held=new Promise<void>(done=>{release=done;});
   window.addEventListener('pagehide',release,{once:true});resolve(true);await held;
  }).catch(()=>resolve(false));
 });
}
