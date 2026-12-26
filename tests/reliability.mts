import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const browser=await launchChromium(chromium);
try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(resolve('content/studio.html')).href);
  const click=(s:string)=>page.click(s);
  for(const s of ['#examples','#ok','#execute'])await click(s);
  const input=page.locator('#inputs input');
  const submit=async(raw:string)=>{await input.fill(raw);await input.press('Enter');};
  const initial=await page.innerText('#cells');
  for(const raw of ['','abc','3.5','+9007199254740992','-9007199254740992','9007199254740993','٩٠٠٧١٩٩٢٥٤٧٤٠٩٩٢']){
    await submit(raw);
    const message=await page.innerText('#status');
    if(raw.length>=16)assert.match(message,/-9007199254740991.*9007199254740991/);
    else assert.doesNotMatch(message,/9007199254740991/);
    if(raw==='3.5')assert.match(message,/REAL/);
    assert.equal(await page.inputValue('#cursor'),'0');
    assert.equal(await page.innerText('#cells'),initial);
    assert(await input.evaluate(el=>document.activeElement===el));
    assert.equal(await input.getAttribute('aria-invalid'),'true');
  }
  await submit('٧');assert.equal(await page.inputValue('#cursor'),'1');
  await click('#step');await click('#step');assert.equal(await page.innerText('#runtime output'),'14');
  for(const value of ['9007199254740991','-9007199254740991']){
    await click('#restart');await submit(value);assert.equal(await page.inputValue('#cursor'),'1');
    await click('#step');assert(await page.isVisible('#status.warning'));
    await click('#back');assert((await page.innerText('#cells')).includes(value));
  }
  for(const s of ['#execute','[data-view=split]','#edit-code'])await click(s);
  for(const [header,end] of [['FOR I := 1 TO 50','ENDFOR'],['WHILE I < 3','ENDWHILE']]){
    const prefix=`ALGORITHM Demo\nVAR\n  I: INTEGER;\nBEGIN\n  ${header}`;
    const suffix=`\n    WRITE(I);\n  ${end};\nEND`;
    await page.fill('#code',prefix+' DO'+suffix);
    const diagram=await page.innerText('#tree');
    await page.fill('#code',prefix+suffix);
    assert(await page.isDisabled('#apply-code'));
    assert.equal(await page.innerText('#tree'),diagram);
    assert.equal(await page.innerText('#code-lines .fault'),'5');
    assert.match(await page.innerText('#code-note'),/DO/);
    await click('#locate-code');
    assert.equal(await page.locator('#code').evaluate((e:HTMLTextAreaElement)=>e.selectionStart),prefix.length);
    await page.keyboard.insertText(' DO');
    assert.equal(await page.inputValue('#code'),prefix+' DO'+suffix);
    assert(await page.isEnabled('#apply-code'));
  }
  for(const n of [332,333,1000]){
    await page.fill('#code',`ALGORITHM LongRun VAR I: INTEGER; BEGIN FOR I := 1 TO ${n} DO WRITE(I); ENDFOR; END`);
    await click('#apply-code');await click('#execute');
    await page.evaluate(()=>{
      const step=document.querySelector<HTMLButtonElement>('#step')!;
      for(let i=0;i<1000&&!step.disabled;i++)step.click();
    });
    assert(await page.isDisabled('#step'));
    const output=()=>page.innerText('#runtime output');
    const expected=Array.from({length:Math.min(n,333)},(_,i)=>i+1).join('\n');
    assert.equal(await output(),expected);
    assert.equal(await page.isVisible('#status.warning'),n>332);
    if(n>332)assert.match(await page.innerText('#status'),/1000/);
    await page.press('#cursor','Home');assert.equal(await output(),'');
    await page.press('#cursor','End');assert.equal(await output(),expected);
    assert.equal(await page.isVisible('#status.warning'),n>332);
    await click('#restart');assert.equal(await output(),'');
    assert.equal(await page.inputValue('#cursor'),'0');
    await click('#execute');await click('#edit-code');
  }
  assert.deepEqual(errors,[]);
  console.log('INTEGER retry, overflow rewind, DO repair, 332/333/1000 loop outputs, rewind and restart passed');
}finally{await browser.close();}
