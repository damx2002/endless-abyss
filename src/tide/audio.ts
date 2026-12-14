let ctx:AudioContext|undefined, cycle:number|undefined, tick=0;
function tone(hz:number,length:number,vol:number,offset=0,tail=hz){
 if(!ctx||document.hidden)return;
 const t=ctx.currentTime+offset,source=ctx.createOscillator(),gain=ctx.createGain();
 source.frequency.value=hz;source.frequency.exponentialRampToValueAtTime(tail,t+length);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.035);
 gain.gain.exponentialRampToValueAtTime(.0001,t+length);
 source.connect(gain).connect(ctx.destination);source.start(t);source.stop(t+length);
}
export function audio(on:boolean){
 if(!on){clearInterval(cycle);void ctx?.close().catch(()=>{});ctx=undefined;return;}
 if(!window.AudioContext||ctx)return;
 ctx=new AudioContext();
 cycle=window.setInterval(()=>{
  const root=[55,41.2,49,36.71][Math.floor(tick/8)%4];
  if(tick%8===0){tone(root,7,.055);tone(root*3,6,.018);}
  if(tick%4===1)tone(root*8,3,.012,0,root*7.95);
  if(tick%16===7)tone(200,4,.025,0,78);
  tick++;
 },720);
}
export function chime(kind:string){
 if(kind==='surface'){[293.66,392,440,587.33,493.88,392,293.66,220,293.66].forEach((n,i)=>{tone(n,2.3,.062,i*.35);tone(n/2,2.8,.04,i*.35);});tone(85,4,.06,0,195);}
 else if(kind==='hurt'){tone(130,.65,.13,0,39);tone(98,.6,.1,.08,41);}
 else if(kind==='echo')tone(160,1.3,.09,0,780);
 else if(kind==='found') [392,493.88,587.33,784].forEach((n,i)=>tone(n,1.6,.06,i*.13));
 else {tone(440,.32,.035,0,392);tone(880,.51,.012,.12);}
}
