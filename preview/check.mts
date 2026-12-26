import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const out=resolve(import.meta.dirname,'../build/preview');
const url=pathToFileURL(resolve(out,'index.html')).href;
const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
    const errors:string[]=[];
    page.setDefaultTimeout(4000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))errors.push(r.url());});
    await page.goto(url+'#'+lang);
    await page.waitForSelector('#tree .node');
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const click=(s:string)=>page.click(s);
    const shot=async(state:string)=>{
      await page.mouse.move(0,0);
      await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      await page.screenshot({path:resolve(out,`${lang}-${state}.png`)});
    };
    const step=async(n:number)=>{
      assert.equal(await page.inputValue('#cursor'),String(n));
      assert.equal(await page.innerText('#tree .current'),['START','READ(X)','Y ← X * 2','END'][n]);
      assert.deepEqual(await page.locator('#cells .cell-value bdi').allTextContents(),[n?'7':'—',n>=2?'14':'—']);
      assert.equal(await page.innerText('#results'),n===3?'14':'');
    };
    assert.equal(await page.getAttribute('html','lang'),lang);
    assert.equal(await page.getAttribute('#canvas','dir'),'ltr');
    await shot('edit');
    const panel=await page.locator('aside').boundingBox();
    assert(panel&&((lang==='ar')===(panel.x>560)));
    assert.equal(await page.locator('#tree .wires .head').count(),4);
    assert.equal(await page.locator('#tree .gap button').count(),4);
    const box=await page.locator('#tree .node').first().boundingBox();
    await click('[data-preview-action=original]');
    await shot('before');
    await click('[data-preview-action=preview]');
    await click('#execute');
    await step(0);
    await shot('input');
    await page.fill('#inputs input','7');await page.press('#inputs input','Enter');
    await step(1);await click('#step');await step(2);
    await shot('run');
    const after=await page.locator('#tree .node').first().boundingBox();
    assert(after&&box);
    console.log(lang,'First node moved on Run:',after.x-box.x,after.y-box.y);
    assert(Math.abs(after.x-box.x)<1&&Math.abs(after.y-box.y)<1);
    for(const style of ['original','preview']){
      await click(`[data-preview-action=${style}]`);
      await step(2);
    }
    await click('#step');await step(3);await shot('output');
    await click('#back');await step(2);
    await click('#execute');
    await page.locator('#tree .gap button').first().click();
    assert.equal(await page.locator('[data-insert]').count(),6);
    await page.keyboard.press('Escape');
    await click('[data-view=split]');
    assert(await page.isVisible('#source'));
    await click('[data-view=diagram]');
    await click('#language');
    assert.equal(await page.getAttribute('html','lang'),lang==='ar'?'en':'ar');
    assert.equal(await page.locator('#compare').count(),1);
    await page.goto(url+'#'+lang+'-run');
    await page.reload();
    await step(2);
    await click('#execute');
    for(const [width,height] of [[1366,768],[1024,768],[640,420],[360,800]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>document.querySelector('#workspace')!.classList.contains('phone')===
        matchMedia('(max-width:600px), (max-width:940px) and (max-height:500px)').matches);
      assert(await page.isVisible('#execute'));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${lang} ${width}`);
      if(width===360)await shot('compact');
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(lang,'Edit, Run, comparison, output, rewind, insert, split, locale and width checks passed.');
  }
}finally{await browser.close();}
