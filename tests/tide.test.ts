import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,back,chart,dock,empty,ending,legal,play,readBook,replay,rescued,start,trail} from '../src/tide/game';

test('Both crews can bring someone home on all charts, without a lucky roll',()=>{
 const variants=new Set<string>();
 for(let seed=0;seed<256;seed++)for(const mode of ['jet','pilot'] as const){
  const s=start(seed,mode);
  for(let z=0;z<3;z++){
   const map=chart(s);
   variants.add(map.people.join(','));
   for(const point of [...map.people,map.disc,map.tank])assert.ok(back(s,point)<12);
   // Take the closest passenger and retrace the shortest safe route.
   let n=map.people.slice().sort((a,b)=>back(s,a)-back(s,b))[0];
   const path=[n];
   while(n!==dock){
    const d=back(s,n);
    n=[n-1,n+1,n-5,n+5].find(i=>legal({...s,at:n},i)&&back(s,i)<d)!;
    path.unshift(n);
   }
   for(const i of path.slice(1)){
    if(chart(s).hazards.some(h=>h.to===i))advance(s,62);
    advance(s,i);
   }
   assert.ok(rescued(s));advance(s,60);
   for(let j=path.indexOf(s.at)-1;j>=0;j--){
    if(chart(s).hazards.some(h=>h.to===path[j]))advance(s,62);
    advance(s,path[j]);
   }
   advance(s,61);
   if(z!==2)advance(s,z===0?70:73);
  }
  assert.equal(s.phase,'won');
 }
 assert.equal(variants.size,12);
});
test('Echo keeps the passenger and spent bottle, freezes hazards, works only once',()=>{
 const s=start(1790993683,'pilot');
 for(const m of [1,0,5,10,15,20,25,26,27])advance(s,m);
 const air=s.air,h=chart(s).hazards;
 advance(s,60);assert.equal(s.at,15);assert.deepEqual(s.crew,[1]);assert.deepEqual(chart(s).hazards,h);
 advance(s,62);assert.equal(s.air,air-1);assert.throws(()=>advance(s,60));
});
test('Save replays and rejects invalid routes, side jumps, phantom upgrades and oversized logs',()=>{
 const b=empty();b.run={mode:'jet',seed:1790993683,moves:[]};
 for(const bad of [6,36,61,70,-1,2.5,99])assert.throws(()=>play(b,bad));
 assert.deepEqual(b.run.moves,[]);
 for(const cmd of [3,8,9,14])play(b,cmd);
 assert.deepEqual(readBook(JSON.stringify(b)),b);
 for(const change of [{v:2},{run:{...b.run,moves:[33.5]}},{trace:b.run},{found:64}])
  assert.throws(()=>readBook(JSON.stringify({...b,...change})));
 assert.throws(()=>readBook(' '.repeat(8193)));
});
test('Last oxygen at port, optional song and accurate echo trace',()=>{
 const r={mode:'jet' as const,seed:1790993683,moves:[3,8,9,14,19,24,29,28,56,46,15,10,5,0,1,2,61,70,1,6,5,10,15,60,33,4,44,19,24,23,28,23,18,13,12,7,2]};
 const s=replay(r);assert.equal(s.air,0);assert.equal(s.phase,'sea');
 r.moves.push(61,72,3,8,13,18,58,27,55,60,2,61);
 assert.equal(ending(replay(r))[0],'零點十四分');
 assert.deepEqual(trail(r,2),[[2,3,8,13,18,28,27,25],[3,2]]);
 const b={...empty(),run:{...r,moves:r.moves.slice(0,-1)}};
 play(b,61);assert.throws(()=>play(b,61));assert.equal(b.wins,1);assert.equal(b.found,63);
});
test('Oxygen exhaustion and hull failure both terminate play',()=>{
 const s=start(12,'jet');for(let i=0;i<14;i++)advance(s,62);
 assert.equal(ending(s)[0],'最後一口氣');assert.throws(()=>advance(s,62));
 const a=start(50,'pilot');a.hull=1;a.at=chart(a).hazards[0].to;advance(a,62);
 assert.equal(a.phase,'lost');assert.equal(ending(a)[0],'燈光熄滅');
});
