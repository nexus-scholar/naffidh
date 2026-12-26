import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const browser=await launchChromium(chromium);
try{
  for(const [width,height] of [[1366,768],[360,800]]){
    const page=await browser.newPage({offline:true,viewport:{width,height}});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.goto(pathToFileURL(resolve('content/studio.html')).href);
    const click=(s:string)=>page.click(s);
    await click('[data-link=new]');await click('#ok');
    await click(width===360?'[data-view=source]':'[data-view=split]');await click('#edit-code');
    const long='ALGORITHM Long\nBEGIN\n'+'  WRITE(123);\n'.repeat(45)+'  WRITE("'+ 'X'.repeat(180)+'");\nEND';
    await page.fill('#code',long);
    await page.locator('#code').evaluate((el:HTMLTextAreaElement)=>{
      el.scrollLeft=el.scrollWidth;el.scrollTop=el.scrollHeight;
    });
    await page.waitForFunction(()=>{
      const code=document.querySelector<HTMLTextAreaElement>('#code')!;
      const paint=document.querySelector<HTMLElement>('#code-paint')!;
      const lines=document.querySelector<HTMLElement>('#code-lines')!;
      return code.scrollTop>0&&code.scrollLeft>0&&
        paint.style.transform===`translate(${-code.scrollLeft}px, ${-code.scrollTop}px)`&&
        lines.style.transform===`translateY(${-code.scrollTop}px)`;
    });
    assert.equal(await page.textContent('#code-paint'),long);
    const text='ALGORITHM Twice\nVAR X: INTEGER;\nBEGIN\n  X := 3;\n  WRITE(X * 2);\nEND';
    await page.fill('#code',text);
    const nodes=page.locator('#tree .node');
    assert.equal(await nodes.count(),2);
    await page.fill('#code',text.replace('X *','Y *'));
    assert(await page.isDisabled('#apply-code'));
    assert.equal(await nodes.count(),2);
    await click('#locate-code');
    assert.equal(await page.locator('#code').evaluate((e:HTMLTextAreaElement)=>e.selectionStart),text.indexOf('WRITE'));
    await page.fill('#code',text);
    await page.press('#code','Control+Enter');
    await click('#undo');assert.equal(await nodes.count(),0);
    if(width===360)await click('#more');
    await click(width===360?'[data-tool=redo]':'#redo');assert.equal(await nodes.count(),2);
    if(width===360)await click('[data-view=diagram]');
    await nodes.first().click();await click('#selection .row button:first-child');
    await page.fill('#expression','4');await click('#ok');
    await click('[data-view=source]');await click('#edit-code');
    assert.match(await page.inputValue('#code'),/X ← 4;/);
    await page.fill('#code',text);
    page.once('dialog',d=>d.accept());await click('#cancel-code');
    if(width===360)await click('#more');
    const download=page.waitForEvent('download');await click(width===360?'[data-tool=save]':'#save');
    await page.setInputFiles('#file',await (await download).path());
    await page.waitForSelector('#source',{state:'hidden'});
    await click('#execute');await click('#step');await click('#step');
    assert.equal(await page.innerText('#runtime output'),'8');
    assert.deepEqual(errors,[]);await page.close();
    console.log('Pseudocode round trip passed',width);
  }
}finally{await browser.close();}
