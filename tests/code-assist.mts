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
    const click=(selector:string)=>page.click(selector);
    const code=page.locator('#code');

    await click('[data-link=new]');
    await click('#ok');
    await click(width===360?'[data-view=source]':'[data-view=split]');
    await click('#edit-code');

    assert.equal(await code.evaluate((element:HTMLTextAreaElement)=>element.tagName),'TEXTAREA');
    assert(await code.isVisible(),`${width}: #code textarea should remain visible`);

    const program='ALGORITHM Twice\nVAR X: INTEGER;\nBEGIN\n  X := 3;\n  WRITE(X * (2 + 1));\nEND';
    const lines=program.split('\n');
    await code.fill(program);

    const lineNumbers=page.locator('#code-lines > div');
    await page.waitForFunction(count=>document.querySelectorAll('#code-lines > div').length===count,lines.length);
    assert.equal(await lineNumbers.count(),lines.length,`${width}: line count`);
    assert.deepEqual(
      (await lineNumbers.allTextContents()).map(text=>text.trim()),
      lines.map((_,index)=>String(index+1)),
      `${width}: line numbers`,
    );

    await page.waitForFunction(()=>document.querySelectorAll('#code-paint .keyword').length>0);
    const keywords=(await page.locator('#code-paint .keyword').allTextContents()).map(text=>text.trim());
    for(const keyword of ['ALGORITHM','VAR','BEGIN','WRITE','END'])
      assert.ok(keywords.includes(keyword),`${width}: missing keyword highlight for ${keyword}`);

    const pairEnd=program.indexOf('(2 + 1)')+'(2 + 1)'.length;
    await code.evaluate((element:HTMLTextAreaElement,position:number)=>{
      element.focus();
      element.setSelectionRange(position,position);
    },pairEnd);
    await page.keyboard.type('Z');
    await page.keyboard.press('Backspace');
    assert.equal(await code.inputValue(),program);
    const matched=page.locator('#code-paint .matched');
    await page.waitForFunction(()=>document.querySelectorAll('#code-paint .matched').length===2);
    assert.deepEqual(
      (await matched.allTextContents()).map(text=>text.trim()),
      ['(',')'],
      `${width}: matched parentheses`,
    );

    const payload='<strong>Price & Total</strong>';
    const htmlProgram=`ALGORITHM Html\nBEGIN\n  WRITE("${payload}");\nEND`;
    await code.fill(htmlProgram);
    await page.waitForFunction(text=>document.querySelector('#code-paint')?.textContent?.includes(text),payload);
    assert.equal(await page.locator('#code-paint strong').count(),0,`${width}: markup must remain text`);
    assert.equal(await page.textContent('#code-paint'),htmlProgram);

    const partial='ALGORITHM Suggest\nBEGIN\n  WRI';
    await code.fill(partial);
    await code.focus();
    await page.keyboard.press('End');
    const writeSuggestion=page.locator('#suggestions button').filter({hasText:/\bWRITE\b/}).first();
    assert(await writeSuggestion.isVisible(),`${width}: WRITE suggestion should be visible`);
    await writeSuggestion.click();
    assert.equal(await code.inputValue(),partial.replace(/WRI$/,'WRITE'),`${width}: suggestion should complete WRI`);

    const beginOnly='ALGORITHM Indent\nBEGIN';
    await code.fill(beginOnly);
    await code.evaluate((element:HTMLTextAreaElement)=>{
      element.focus();
      element.setSelectionRange(element.value.length,element.value.length);
    });
    await page.keyboard.press('Enter');
    const indented=`${beginOnly}\n  `;
    assert.equal(await code.inputValue(),indented,`${width}: Enter after BEGIN should indent`);
    assert.equal(await code.evaluate((element:HTMLTextAreaElement)=>element.selectionStart),indented.length);
    await page.waitForFunction(()=>document.querySelectorAll('#code-lines > div').length===3);

    const filler=Array.from({length:28},(_,index)=>`  X := X + ${index+1};`).join('\n');
    const badLine='  WRITE(MISSING);';
    const broken=`ALGORITHM Jump\nVAR X: INTEGER;\nBEGIN\n  X := 1;\n${filler}\n${badLine}\nEND`;
    const badLineIndex=broken.split('\n').indexOf(badLine);
    await code.fill(broken);
    assert(await page.isDisabled('#apply-code'),`${width}: invalid code should disable apply`);
    assert(await page.isVisible('#locate-code'),`${width}: locate should be offered on error`);
    await code.evaluate((element:HTMLTextAreaElement)=>{element.scrollTop=0;});
    await click('#locate-code');
    const located=await code.evaluate((element:HTMLTextAreaElement)=>({
      active:document.activeElement===element,
      line:element.value.slice(0,element.selectionStart).split('\n').length-1,
      top:element.scrollTop,
    }));
    assert.equal(located.active,true,`${width}: locate should focus the textarea`);
    assert.equal(located.line,badLineIndex,`${width}: locate should select the error line`);
    assert.ok(located.top>0,`${width}: locate should scroll to the error line`);

    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Code assist passed',width);
  }
}finally{await browser.close();}
