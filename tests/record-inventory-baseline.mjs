// Optional local evidence capture; not needed by CI. Uses actual archived V0.5.3 source.
import {execFileSync,spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fixture} from './inventory-fixture.mjs';
import {blockProduction,openTab} from './navigation.mjs';
const output=path.resolve('.local/v054-validation'),root=await fs.mkdtemp('/tmp/abyss-v053-baseline-');await fs.mkdir(output,{recursive:true});
const base=execFileSync('git',['rev-parse','7f171a5'],{encoding:'utf8'}).trim();
const tar=path.join(root,'source.tar');execFileSync('git',['archive',base,'-o',tar]);execFileSync('tar',['-xf',tar,'-C',root]);await fs.unlink(tar);
await fs.symlink(path.resolve('node_modules'),path.join(root,'node_modules'),'dir');
const config=path.join(root,'qa.vite.config.mjs');await fs.writeFile(config,'export default '+JSON.stringify({root,base:'/endless-abyss/',cacheDir:path.join(root,'.vite-qa')})+';\n');
const server=spawn(process.execPath,[path.resolve('node_modules/vite/bin/vite.js'),'--config',config,'--host','127.0.0.1','--port','4195','--strictPort'],{cwd:root,stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{
 let ready=false;for(let n=0;n<100;n++){try{if((await fetch('http://127.0.0.1:4195/endless-abyss/')).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready);
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,recordVideo:{dir:output+'/baseline-video',size:{width:390,height:844}}});await blockProduction(c);
 await c.addInitScript(s=>localStorage.setItem('endless-abyss-v1',JSON.stringify({...s,savedAt:Date.now()})),fixture);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4195/endless-abyss/');await p.locator('#stage[data-ready=true]').waitFor();await p.locator('#pause').click();await openTab(p,'inventory');
 assert.equal(await p.locator('#items .item').count(),106);const clicks=[];const tap=async id=>{await p.locator(id).click();clicks.push(id);await p.waitForTimeout(600);};
 await p.screenshot({path:output+'/v053-before.png'});await p.waitForTimeout(800);await tap('#batch-mode');await tap('#select-visible');assert.ok((await p.locator('#selection-summary').textContent()).includes('67 件'));await tap('#sell-selected');
 assert.equal(await p.locator('.sale-preview-list p').count(),67);await p.screenshot({path:output+'/v053-long-preview.png'});await p.waitForTimeout(1000);await p.mouse.move(200,600);await p.mouse.wheel(0,1400);await p.waitForTimeout(600);const modalScroll=await p.locator('#modal').evaluate(el=>el.scrollTop);assert.ok(modalScroll>0);await tap('#confirm-sale');
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));assert.equal(saved.bag.length,39);assert.equal(saved.gold,fixture.gold+1980);assert.deepEqual(errors,[]);await p.waitForTimeout(1000);await p.screenshot({path:output+'/v053-result.png'});
 const video=p.video();await c.close();const result={base,source:'actual archived main V0.5.3',initial:106,sold:67,gold:1980,clicks,clickCount:clicks.length,modalRequired:true,scrollRequired:true,modalScroll,video:await video.path(),productionWrites:0};await fs.writeFile(output+'/baseline-results.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{await browser.close();server.kill();await fs.rm(root,{recursive:true,force:true});}
