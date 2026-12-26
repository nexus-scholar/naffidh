import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768},acceptDownloads:true});
  page.setDefaultTimeout(4500);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=(s:string)=>page.click(s);
  await page.goto(pathToFileURL(resolve('content/studio.html')).href);
  await click('#new');await page.fill('#fields input','Sign');await click('#ok');
  async function add(kind:string,text:string,scope=''){
    if(scope){
      await page.locator(`[data-scope="${scope}"] > .gap button`).last().press('Enter');
      await page.press(`[data-insert=${kind}]`,'Enter');
    }else await click(`[data-kind=${kind}]`);
    if(kind==='read')await page.fill('#new-target',text);
    else{
      if(kind==='if'){
        await page.fill('#expression','X + 1');
        assert.equal(await page.getAttribute('#expression','aria-invalid'),'true');
      }
      await page.fill('#expression',text);
      assert.equal(await page.getAttribute('#expression','aria-invalid'),'false');
    }
    await page.press('#ok','Enter');
    assert(await page.isHidden('dialog'));
  }
  await add('read','X');
  await add('if','X > 0');
  await add('read','Y','b2:then');
  await add('write','Y','b2:then');
  await add('if','X = 0','b2:else');
  await add('write','"zero"','b5:then');
  await add('write','"negative"','b5:else');
  await add('write','"end"');
  await click('[data-view=split]');
  assert.equal(await page.locator('#source [data-index]').count(),8);
  await page.press('#source [data-index="4"]','F2');
  assert.equal(await page.inputValue('#expression'),'X = 0');
  await page.keyboard.press('Escape');
  const saving=page.waitForEvent('download');await click('#save');
  const file=await saving;await page.reload();
  await page.setInputFiles('#file',await file.path());await page.waitForSelector('.fork');
  await click('#execute');
  const enter=async(v:string)=>{await page.fill('#inputs input',v);await page.press('#inputs input','Enter');};
  for(const [x,expected] of [['0','zero'],['-2','negative'],['1','7']]){
    await click('#restart');await enter(x);
    assert.equal(await page.locator('.taken').count(),0);
    await click('#step');
    if(x==='1'){
      assert.equal(await page.innerText('#inputs label'),'READ(Y)');
      await enter('7');
    }else{
      assert(await page.isHidden('#inputs'));
      await click('#step');
      assert.equal(await page.locator('.taken').count(),2);
      await click('#back');
      assert.equal(await page.locator('.taken').count(),1);
      await click('#step');
    }
    await click('#step');await click('#step');
    assert.equal(await page.innerText('#runtime output'),expected+'\nend');
    await click(await page.isVisible('#trace-open')?'#trace-open':'#tab-trace');
    assert.equal(await page.locator('#trace-scroll tbody tr').count(),5);
    await click('#trace-close');
    if(x==='0')for(const [width,height] of [[1366,768],[360,800]]){
      await page.setViewportSize({width,height});await click('#fit');
      assert(await page.evaluate(()=>{
        const boxes=Array.from(document.querySelectorAll('.node'),n=>n.getBoundingClientRect());
        return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));
      }));
      if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/branch-${width}.png`});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Nested branches passed: keyboard, file round trip, three outcomes, progressive READ and rewind');
}finally{await browser.close();}
