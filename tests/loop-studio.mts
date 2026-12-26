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
  await click('#new');await page.fill('#fields input','Countdown');await click('#ok');
  await click('[data-kind=for]');
  await page.fill('#new-target','I');await page.fill('#upper','2.5');
  assert(await page.isVisible('#feedback.warning'));
  await page.fill('#upper','2');assert.equal(await page.inputValue('#expression'),'1');
  await click('#ok');
  async function inside(id:number,kind:string){
    await page.locator(`[data-scope="b${id}:body"] > .gap button`).last().press('Enter');
    await page.press(`[data-insert=${kind}]`,'Enter');
  }
  await inside(1,'read');await page.selectOption('#target','I');await click('#ok');
  assert(await page.isVisible('#status.warning'));
  await click('#undo');
  await inside(1,'read');await page.fill('#new-target','X');await click('#ok');
  await inside(1,'while');await page.fill('#expression','X > 0');await click('#ok');
  await inside(3,'write');await page.fill('#expression','X');await click('#ok');
  await inside(3,'assign');await page.selectOption('#target','X');
  await page.fill('#expression','X - 1');await click('#ok');
  await click('[data-kind=write]');await page.fill('#expression','I');await click('#ok');
  await click('[data-view=split]');
  assert.match(await page.innerText('#source'),/FOR I ← 1 TO 2 DO[\s\S]*WHILE X > 0 DO[\s\S]*ENDWHILE;[\s\S]*ENDFOR;/);
  const saving=page.waitForEvent('download');await click('#save');
  const file=await saving;await page.reload();
  await page.setInputFiles('#file',await file.path());await page.waitForSelector('.loop');
  await click('#execute');
  const step=async(n:number)=>{for(let i=0;i<n;i++)await click('#step');};
  const enter=async(v:string)=>{await page.fill('#inputs input',v);await page.press('#inputs input','Enter');};
  await step(2);await enter('2');await step(2);
  assert.equal(await page.innerText('#runtime output'),'2');
  await click('#restart');
  assert.equal(await page.getAttribute('#runtime','data-steps'),'0');
  assert.equal(await page.innerText('#runtime output'),'');
  await step(2);await enter('2');await step(7);
  assert.equal(await page.innerText('#runtime output'),'2\n1');
  assert.equal(await page.getAttribute('[data-loop=b3]','data-phase'),'exit');
  await step(2);
  assert.equal(await page.innerText('#inputs label'),'READ(X)');
  assert.equal(await page.getAttribute('[data-loop=b3]','data-phase'),'');
  await enter('0');await step(4);
  assert.equal(await page.innerText('#runtime output'),'2\n1\n3');
  assert(await page.isDisabled('#step'));
  await click('#trace-open');
  assert.equal(await page.locator('#trace-scroll tbody tr').count(),17);
  await click('#trace-close');
  await page.press('#cursor','Home');assert.equal(await page.getAttribute('#runtime','data-steps'),'0');
  await page.press('#cursor','End');assert.equal(await page.innerText('#runtime output'),'2\n1\n3');
  assert(await page.isHidden('#inputs'));
  for(const [width,height] of [[1366,768],[360,800]]){
    await page.setViewportSize({width,height});await click('#fit');
    assert(await page.locator('#runtime output').evaluate(o=>o.scrollHeight<=o.clientHeight+1));
    assert(await page.evaluate(()=>{
      const boxes=Array.from(document.querySelectorAll('.node'),n=>n.getBoundingClientRect());
      return boxes.length===6&&boxes.every((a,i)=>!i||a.top>=boxes[i-1].bottom);
    }));
    if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/loops-${width}.png`});
  }
  await page.setViewportSize({width:1024,height:768});
  await page.reload();
  await click('#new');await page.fill('#fields input','Budget');await click('#ok');
  await click('[data-kind=while]');await page.fill('#expression','TRUE');await click('#ok');
  await click('#execute');
  await page.evaluate(()=>{
    const step=document.querySelector<HTMLButtonElement>('#step')!;
    for(let i=0;i<1000;i++)step.click();
  });
  assert(await page.isDisabled('#step'));
  assert(await page.isVisible('#status.warning'));
  await click('#trace-open');
  assert.equal(await page.locator('#trace-scroll tbody tr').count(),1000);
  await click('#trace-close');
  await click('#back');await click('#step');
  assert.equal(await page.getAttribute('#runtime','data-steps'),'1000');
  await click('#restart');assert(await page.isEnabled('#step'));
  assert.equal(await page.getAttribute('#runtime','data-steps'),'0');
  assert.deepEqual(errors,[]);
  console.log('Loop Studio passed: protection, nested editing, save/reopen, repeated input, restart, rewind and mobile layout');
}finally{await browser.close();}
