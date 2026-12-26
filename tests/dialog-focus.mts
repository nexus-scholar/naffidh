import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
const errors:string[]=[];
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
    page.setDefaultTimeout(4000);
    page.on('pageerror',e=>errors.push(e.message));
    const click=(s:string)=>page.click(s);
    await page.goto(pathToFileURL(resolve('content/studio.html')).href);
    if(lang==='en')await click('#language');

    await page.click('[data-link=new]');
    const name=page.locator('#fields input');
    await name.fill('1Bad');
    await name.press('Enter');
    assert(await page.isVisible('#error'));
    assert(await name.evaluate(el=>document.activeElement===el));
    await name.fill('FocusProject');
    await name.press('Enter');
    assert.equal(await page.innerText('#name'),'FocusProject');

    const declare=page.locator('#declare');
    await declare.click();
    await page.fill('#symbol','Cancelled');
    await page.keyboard.press('Escape');
    assert(await page.isHidden('dialog'));
    assert(await declare.evaluate(el=>document.activeElement===el));
    assert.equal(await page.locator('#vars button').count(),0);

    await click('#constant');
    assert(await page.isHidden('#fields .keys'));
    await click('.types input[value=BOOLEAN]');
    assert(await page.isVisible('#fields .keys'));
    await click('.types input[value=REAL]');
    assert(await page.isHidden('#fields .keys'));
    await click('#cancel');
    assert(await page.isVisible('#constant:focus'));

    await click('.first-step');
    await click('[data-insert=read]');
    await page.fill('#new-target','READ(X)');
    await page.keyboard.press('Enter');
    assert(await page.isVisible('#error'));
    assert(await page.isVisible('#new-target:focus'));
    assert.equal(await page.inputValue('#new-target'),'READ(X)');
    await page.fill('#new-target','X');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#vars button').count(),1);

    await click('[data-kind=assign]');
    assert.equal(await page.locator('.key-groups button').first().innerText(),lang==='en'?'Math':'حِسَابٌ');
    assert.equal(await page.getAttribute('#fields output','dir'),'ltr');
    await page.fill('#new-target','X');
    const expr=page.locator('#expression');
    await expr.fill('A+B');
    await expr.evaluate(el=>(el as HTMLInputElement).setSelectionRange(0,1));
    await page.locator('.key-groups button').first().click();
    await page.locator('.keys button').getByText('()',{exact:true}).click();
    assert.equal(await expr.inputValue(),'(A)+B');
    const selection=()=>expr.evaluate(el=>{
      const input=el as HTMLInputElement;
      return [input.selectionStart,input.selectionEnd];
    });
    assert.deepEqual(await selection(),[1,2]);
    const heading=await page.innerText('#heading');
    for(const [width,height] of [[360,800],[1120,720]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(phone=>document.querySelector('#workspace')!.classList.contains('phone')===phone,width===360);
      assert.equal(await page.innerText('#heading')===heading,width!==360);
      assert(await page.isVisible('#expression:focus'));
      assert.equal(await expr.inputValue(),'(A)+B');
      assert.deepEqual(await selection(),[1,2]);
    }
    await page.keyboard.press('Escape');
    assert(await page.isHidden('dialog'));
    assert(await page.locator('[data-kind=assign]').evaluate(el=>document.activeElement===el));

    await click('#declare');
    assert(await page.isVisible('dialog'));
    assert.equal(await page.inputValue('#symbol'),'');
    await page.keyboard.press('Escape');
    assert(await page.locator('#declare').evaluate(el=>document.activeElement===el));
    await click('[data-view=split]');
    for(const host of ['#tree','#source']){
      const node=page.locator(`${host} [data-index="0"]`).first();
      await node.press('F2');
      await page.keyboard.press('Escape');
      assert(await node.evaluate(el=>document.activeElement===el));
      await node.press('F2');
      await click('#ok');
      assert(await node.evaluate(el=>document.activeElement===el));
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(`${lang}: dialog validation, retry, cancel focus, keypad selection and reopen passed`);
  }
}finally{await browser.close();}
