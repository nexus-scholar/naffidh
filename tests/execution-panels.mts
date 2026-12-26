import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const file=pathToFileURL(resolve(import.meta.dirname,'../build/web/index.html')).href;
const preview=process.argv.includes('--preview');
const shots=resolve(import.meta.dirname,'../build/qa/phase6');
const browser=await launchChromium(chromium);
const errors:string[]=[];
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1120,height:720}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!/^(file:|data:)/.test(r.url()))errors.push(r.url());});
    page.setDefaultTimeout(4000);
    const click=(s:string)=>page.click(s);
    const settle=()=>page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const shot=async(name:string)=>{
      if(!preview)return;
      await settle();
      await page.screenshot({path:resolve(shots,`${lang}-${name}.png`),animations:'disabled'});
    };
    await page.goto(file);
    if(lang==='en')await click('#language');
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await page.getAttribute('html','lang'),lang);
    await click('#new');await click('#ok');
    await click('[data-view=source]');await click('#edit-code');
    const vars=Array.from({length:12},(_,i)=>`V${i+1}`).join(',');
    const code=`ALGORITHM Panels VAR ${vars}: INTEGER; BEGIN
      V1 := 1; WRITE(V1); V2 := 2; WRITE(V2); V3 := 3; WRITE(V3);
      V4 := 4; WRITE(V4); V5 := 5; WRITE(V5); V12 := 6; WRITE(V12);
    END`;
    await page.fill('#code',code);await click('#apply-code');await click('[data-view=diagram]');
    await click('#execute');
    for(let i=0;i<10;i++)await click('#step');
    await click('#play');await click('.all-cells:visible');
    assert.equal(await page.innerText('#play'),lang==='ar'?'▶ تَشْغِيلٌ':'▶ Play');
    assert.equal(await page.locator('#memory-list .cell').count(),12);
    assert.equal(await page.innerText('#memory-list .changed .cell-value bdi'),'6');
    await shot('all');
    await page.keyboard.press('Escape');
    assert(await page.isVisible('#runtime'),'Escape left execution');
    assert.deepEqual(await page.locator('#cells .changed .cell-label bdi').allTextContents(),['V12']);
    assert(await page.locator('#cells').evaluate(el=>el.scrollTop>0),'Changed cell did not auto-scroll into view');
    assert.equal(await page.locator('#runtime tr').count(),0);
    await shot('changed');

    await click('#step');
    assert.equal(await page.innerText('#results'),'1\n2\n3\n4\n5\n6');
    const output=await page.locator('#results').evaluate(el=>{
      const style=getComputedStyle(el);
      return {
        lines:(el.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom))/parseFloat(style.lineHeight),
        scroll:el.scrollTop,
      };
    });
    assert.equal(output.lines,4);assert(output.scroll>0,'Output did not scroll');
    await shot('output');

    await page.setViewportSize({width:360,height:800});
    await page.waitForSelector('#workspace.phone');
    assert(await page.isVisible('#monitor'));
    await click('#back');
    await click('#pin-panel');
    assert(await page.isVisible('#cells'));
    await click('#step');
    assert(await page.isVisible('#cells')&&await page.isHidden('#monitor'),'Pinned memory switched to output');
    await click('#pin-panel');
    assert(await page.isVisible('#monitor')&&await page.isHidden('#cells'));
    await click('#sheet-handle');
    assert(await page.isVisible('#cells')&&await page.isVisible('#monitor'),'Expanded layout did not show both panels');
    await shot('expanded');
    await click('#tab-trace');
    assert.equal(await page.locator('#trace-scroll tbody tr').count(),12);
    await shot('trace');
    await page.locator('#trace-scroll button').nth(10).click();
    assert.equal(await page.inputValue('#cursor'),'11');
    assert.deepEqual(await page.locator('#cells .changed .cell-label bdi').allTextContents(),['V12']);
    assert.equal(await page.innerText('#results'),'1\n2\n3\n4\n5');
    await click('#tab-trace');
    assert.equal(await page.locator('#trace-scroll tbody tr').count(),11);
    await page.keyboard.press('Escape');
    assert(await page.isVisible('#runtime'),'Trace Escape left execution');
    assert.deepEqual(errors,[]);
    console.log(lang,'12 variables, six writes, auto-scroll, panels, output, trace and Escape passed.');
    await page.close();
  }
}finally{await browser.close();}
