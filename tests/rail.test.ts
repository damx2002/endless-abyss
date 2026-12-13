import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,parseSave,loot} from '../src/game';
import {act,initial,journey} from '../src/rail';
import {forgeQuote,forgeSlot} from '../src/forge';
import {payloadFor,fingerprint} from '../src/cloud-sync';
import {swapReport} from '../src/outfit';

test('story replay, four endings, one-time rewards, old save and cloud roundtrip',()=>{
 let s=fresh();
 assert.ok(!parseSave(payloadFor(s)).rail);
 const original=fingerprint(s);
 for(const [i,path] of ['pp0ssgbpp0sgbsgbspp0sgbsgbsgb0','nn0ssgbnn0sgbsgbnn0sgbsgbs1','pp0ssgbnp0sgbsgbnn0sgbsgbss2','ff0sbgsff0bgbsgbff0bgbsgbrgb3'].entries()){
  if(i)act(s,s.rail!.serial,'again');
  for(const m of path){
   act(s,s.rail?.serial??0,m);
   s=parseSave(payloadFor(s));
  }
  assert.equal(journey(s.rail!).end,i);
  assert.deepEqual(s.rpg!.materials,{dust:120,iron:30,core:3});
 }
 assert.equal(s.rail!.endings,15);assert.notEqual(fingerprint(s),original);
 act(s,s.rail!.serial,'hard');assert.equal(s.rail!.hard,true);
});
test('corruption, invalid action, duplicate command, defeat checkpoint and locked ending',()=>{
 const s=fresh();act(s,0,'p');assert.throws(()=>act(s,0,'p'));
 act(s,1,'n');act(s,2,'1');assert.throws(()=>act(s,3,'b'));
 for(let i=0;i<18;i++)act(s,s.rail!.serial,'g');
 assert.equal(s.rail!.log,'pn');assert.equal(s.rail!.paid,0);
 for(const log of ['pnZ','pnA<','p'.repeat(70),'ffAsbgsffAbgbsgbffAbgbsgbrgb2']){
  assert.throws(()=>parseSave(JSON.stringify({...s,rail:{...s.rail,paid:3,endings:15,log}})));
 }
});
test('all 729 passenger, archive and fuel itineraries can reach the terminal on both difficulties without gear',()=>{
 // Verify by finding a winning sequence per distinct checkpoint resource pool.
 const wins=new Map<string,string>();
 for(const hard of [false,true])for(let k=0;k<729;k++){
  const path=k.toString(3).padStart(6,'0').replace(/[012]/g,n=>'pnf'[Number(n)]);
  const j={...initial(),hard,endings:hard?1:0};
  for(let i=0;i<3;i++){
   j.log+=path.slice(i*2,i*2+2);
   const {people,notes,fuel}=journey(j),key=[hard,i,people,notes,fuel].join();
   if(!wins.has(key)){
    search:for(const kit of 'ACB')for(const threshold of [7,10,14,4,0])for(const preempt of [false,true]){
     let actions=kit;
     for(let t=0;t<=18;t++){
      const v=journey({...j,log:j.log+actions});
      if(v.step===(i+1)*3){wins.set(key,actions);break search;}
      if(v.kit<0)break;
      actions+=v.power>=3&&(v.foe<=v.burst||v.incoming<8&&(!preempt||v.hp>threshold))?'b':
        v.foe<=v.strike?'s':v.incoming>=8?'g':v.hp<=threshold&&v.hp<v.max&&!v.used&&v.incoming<=5?'r':'s';
     }
    }
   }
   assert.ok(wins.has(key),key);j.log+=wins.get(key)!;
  }
  assert.equal(journey(j).step,9);
 }
});
test('multi-forge has the single-level cost curve, rejects stale previews, insufficient funds and changed gear',()=>{
 const s=fresh();s.gold=1170;s.gear.武器={...loot(1,()=>.5),slot:'武器'};
 const q=forgeQuote(s,'武器',3);assert.equal(q.cost,1170);
 const other=structuredClone(s);other.gear.武器!.id='changed';
 assert.throws(()=>forgeSlot(other,'武器',q));assert.equal(other.gold,1170);
 s.gold--;assert.throws(()=>forgeSlot(s,'武器',q));assert.equal(s.forge,undefined);s.gold++;
 forgeSlot(s,'武器',q);assert.equal(s.gold,0);assert.equal(Number(s.forge?.['武器']),3);
 assert.throws(()=>forgeSlot(s,'武器',q));assert.throws(()=>forgeQuote(s,'武器',-1));
});
test('changing a two-piece set warns about losing its effect',()=>{
 const s=fresh();const item=loot(10,()=>.5);
 s.gear.武器={...item,slot:'武器',setId:'guardian'};
 s.gear.頭盔={...item,slot:'頭盔',setId:'guardian'};
 assert.match(swapReport(s,{...item,slot:'武器'}),/失去 星光守望/);
});

import {claimReady} from '../src/rpg-goals';
test('collect ready goals once and reject replay',()=>{
 const s=fresh();s.level=80;s.rpg!.metrics.kills=40;
 assert.ok(claimReady(s,0)>1);
 const data=payloadFor(s);assert.throws(()=>claimReady(s,0));assert.equal(payloadFor(s),data);
});
