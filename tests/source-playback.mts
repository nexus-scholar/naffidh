import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(pathToFileURL('build/web/index.html').href);
    const click=(s:string)=>page.click(s);
    const code=page.locator('#code');
    const current=async(position:'START'|'END'|number,step:number,rows=step)=>{
      assert.equal(await page.inputValue('#cursor'),String(step));
      assert.equal(await page.getAttribute('#runtime','data-steps'),String(rows));
      for(const host of ['#tree','#source']){
        const marker=page.locator(`${host} .current`);
        assert.equal(await marker.count(),1);
        assert.equal(await marker.getAttribute('aria-current'),'step');
        if(typeof position==='number')assert.equal(await marker.getAttribute('data-index'),String(position));
        else assert.equal(await marker.innerText(),host==='#source'&&position==='START'?'BEGIN':position);
      }
    };
    if(lang==='en')await click('#language');
    await click('[data-link=examples]');await click('#ok');
    await click('[data-view=split]');await click('#execute');
    await current('START',0);
    assert(await page.isDisabled('#back'));
    const input=page.locator('#inputs input');
    assert(await input.isVisible());
    await click('#step');await current(0,0);
    assert.equal(await input.getAttribute('aria-invalid'),null);
    assert(await input.evaluate(el=>el===document.activeElement));
    await input.fill('7');await input.press('Enter');await current(0,1);
    await click('#step');await current(1,2);
    await click('#step');await current('END',3);
    assert.equal(await page.innerText('#results'),'14');
    assert.equal(await page.getAttribute('.node.completed','data-index'),'2');
    assert(await page.isDisabled('#step'));
    await click('#back');await current(1,2);
    assert.equal(await page.innerText('#results'),'');
    assert.equal(await page.locator('.completed').count(),0);
    await page.press('#cursor','Home');await current('START',0);
    assert(await input.isHidden());
    await page.press('#cursor','End');await current('END',3);
    await click('#restart');await current('START',0);
    assert.equal(await input.inputValue(),'');
    await input.fill('bad');await input.press('Enter');await current(0,0);
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    await click('#restart');await current('START',0);
    await click('#execute');

    // A native selection and its undo stack must survive a Preact rerender,
    // a breakpoint change, and temporary loss of focus to the session dialog.
    await click('#edit-code');
    const text=await code.inputValue(),start=text.indexOf('* 2')+2;
    const field=await code.elementHandle();assert(field);
    await code.evaluate((el:HTMLTextAreaElement,i)=>el.setSelectionRange(i,i+1),start);
    await page.keyboard.type('3');
    const updated=text.replace('* 2','* 3');
    assert.equal(await code.inputValue(),updated);
    await code.evaluate((el:HTMLTextAreaElement,i)=>el.setSelectionRange(i-4,i+1,'backward'),start);
    await page.setViewportSize({width:360,height:800});
    await page.waitForSelector('#workspace.phone');
    await click('#session');await click('#projects-close');
    await page.setViewportSize({width:1120,height:720});
    await page.waitForSelector('#workspace:not(.phone)');
    assert(await field.evaluate(el=>el===document.querySelector('#code')));
    assert.deepEqual(await code.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd,el.selectionDirection]),
      [start-4,start+1,'backward']);
    await code.press('Control+z');assert.equal(await code.inputValue(),text);
    await code.press('Control+y');assert.equal(await code.inputValue(),updated);
    await code.fill(updated.replace('X * 3','Missing'));
    await code.press('Control+Enter');await code.press('Control+s');
    assert(await code.isVisible());assert(await page.isDisabled('#apply-code'));
    assert.match(await page.textContent('#tree')??'',/X \* 3/);
    await click('#locate-code');
    assert.equal(await code.evaluate((el:HTMLTextAreaElement)=>el.selectionStart),updated.indexOf('Y ←'));
    await code.fill(updated);await code.press('Control+Enter');
    assert(await page.isVisible('#edit-code:focus'));
    await click('#undo');assert.match(await page.innerText('#source'),/X \* 2/);
    await click('#redo');assert.match(await page.innerText('#source'),/X \* 3/);
    await click('[data-view=split]');
    await click('#edit-code');
    const long='ALGORITHM Long\nBEGIN\n'+' '.repeat(150)+'Unknown := 2;\nEND';
    await code.fill(long);
    await code.evaluate((el:HTMLTextAreaElement)=>{el.scrollLeft=0;});
    await click('#locate-code');
    assert.equal(await code.evaluate((el:HTMLTextAreaElement)=>el.selectionStart),long.indexOf('Unknown'));
    assert(await code.evaluate((el:HTMLTextAreaElement)=>el.scrollLeft>0));
    await code.fill('ALGORITHM Test\nBEGIN\n  WRI');
    await page.waitForSelector('#suggestions button');
    await code.press('Escape');
    assert(await page.isHidden('#suggestions'));
    assert(await code.isVisible());
    await code.press('Control+a');
    await page.keyboard.insertText('\n'.repeat(3000));
    assert(await page.isVisible('#code-surface.plain'));
    assert.equal(await page.textContent('#code-paint'),'');
    await code.fill(updated);await click('#apply-code');
    assert.equal(await code.inputValue(),'');
    const replace=async(body:string)=>{
      await click('#edit-code');await code.fill(`ALGORITHM Test\nBEGIN\n  ${body}\nEND`);
      await click('#apply-code');await click('#execute');await current('START',0);
    };
    await replace('WRITE(42);');
    await click('#step');await current('END',1);
    assert.equal(await page.innerText('#results'),'42');
    await click('#back');await current('START',0);
    await click('#execute');
    await replace('WRITE(1 DIV 0);');
    await click('#step');await current(0,1,0);
    assert.equal(await page.locator('.current.problem').count(),2);
    await click('#back');await current('START',0);
    assert.equal(await page.locator('.problem').count(),0);
    await click('#execute');
    await replace('WRITE(1);\n  WRITE(2);');
    await click('#play');await current(0,1);
    await page.waitForSelector('#tree .terminal.current:last-child');await current('END',2);
    assert.equal(await page.innerText('#results'),'1\n2');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(lang,'START, END, rewind, input, faults, autoplay, native undo and draft selection passed.');
  }
}finally{await browser.close();}
