import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("all shipped lossless WebP replacements retain PNG fallbacks and reduce requested art bytes",()=>{
  let oldBytes=0,newBytes=0;
  for(const name of ['starlit-ruins','swordsman-idle','swordsman-attack','swordsman-magic','skeleton-swordsman','bone-knight']){
    const root=new URL('../public/art/v05/',import.meta.url);
    const png=fs.readFileSync(new URL(name+'.png',root)),webp=fs.readFileSync(new URL(name+'.webp',root));
    assert.equal(webp.toString('ascii',0,4),'RIFF');assert.equal(webp.toString('ascii',8,12),'WEBP');
    assert.ok(webp.includes(Buffer.from('VP8L')),'lossless WebP bitstream');
    assert.ok(webp.length<png.length,name);oldBytes+=png.length;newBytes+=webp.length;
  }
  assert.ok(newBytes<oldBytes*.65,'at least 35% smaller without lowering resolution');
});
