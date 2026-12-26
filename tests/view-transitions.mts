import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1120,height:720}});
    page.setDefaultTimeout(5000);
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    const click=(selector:string)=>page.click(selector);
    const resize=async(width:number,height:number,phone:boolean)=>{
      await page.setViewportSize({width,height});
      await page.waitForFunction(expected=>document.querySelector('#workspace')!.classList.contains('phone')===expected,phone);
    };
    await page.goto(pathToFileURL(resolve('content/studio.html')).href);
    if(lang==='en')await click('#language');
    await click('[data-link=examples]');await click('#ok');

    await click('[data-view=split]');
    await click('#edit-code');
    const original=await page.inputValue('#code');
    assert.match(original,/X \* 2/);
    const draft=original.replace('X * 2','X * 3');
    await page.fill('#code',draft);
    assert(await page.isVisible('#canvas'));
    for(const mobile of [true,false]){
      await resize(mobile?360:1120,mobile?800:720,mobile);
      assert.equal(await page.inputValue('#code'),draft);
      assert(await page.isVisible('#code'));
      assert(await page.locator('nav').evaluate(el=>el.hasAttribute('inert')));
      assert.equal(await page.getAttribute('[data-view=source]','aria-pressed'),'true');
      assert(await page.isHidden('#canvas'));
    }

    await click('#apply-code');
    await click('#execute');
    const input=page.locator('#inputs input');
    await input.fill('7');
    await click('[data-view=split]');
    assert.equal(await input.inputValue(),'7');
    await input.press('Enter');
    await click('#step');
    assert.equal(await page.inputValue('#cursor'),'2');
    assert.equal(await page.innerText('#cells .changed .cell-label bdi'),'Y');
    assert.equal(await page.innerText('#cells .changed .cell-value bdi'),'21');
    await click('[data-view=diagram]');
    await click('[data-view=source]');
    await resize(360,800,true);
    await resize(1120,720,false);
    assert.equal(await page.inputValue('#cursor'),'2');
    assert.equal(await page.innerText('#cells .changed .cell-label bdi'),'Y');
    assert.equal(await page.innerText('#cells .changed .cell-value bdi'),'21');
    await click('#step');
    assert.equal(await page.innerText('#results'),'21');
    await page.keyboard.press('Escape');
    assert(await page.isHidden('#runtime'));
    assert(await page.isVisible('#edit-code'));
    assert(await page.isHidden('#code'));
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(lang,'Draft, pending input, execution and source view survived layout changes.');
  }
}finally{
  await browser.close();
}
