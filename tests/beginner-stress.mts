import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {encode,type Project} from '../src/editors/workspace.ts';

const browser=await launchChromium(chromium);
const url=pathToFileURL(resolve('content/studio.html')).href;
const errors:string[]=[];
try{
  for(const [width,height] of [[1366,768],[360,800]]){
    const page=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width===360});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    const click=(s:string)=>width===360?page.tap(s):page.click(s);
    const shot=async(name:string)=>{
      if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/beginner-${width}-${name}.png`});
    };
    await page.goto(url);
    await click('[data-link=new]');
    await page.fill('#fields input','1AS');await click('#ok');
    assert(await page.isVisible('#error'));
    await page.fill('#fields input','Cost');await click('#ok');
    const add=async(kind:string)=>{
      if(width===360)await page.locator('.gap button').last().tap();
      await click(`[data-${width===360?'insert':'kind'}=${kind}]`);
    };
    assert(await page.isVisible('.first-step'));
    await click('.first-step');await click('[data-insert=read]');
    assert.match(await page.innerText('#feedback'),/X/);
    await page.fill('#new-target','READ(Price)');await click('#ok');
    assert.match(await page.innerText('#error'),/X/);
    await page.fill('#new-target','Price');await click('#ok');
    await add('assign');
    assert(await page.isHidden('.first-step'));
    assert.match(await page.innerText('#feedback'),/Price \* 2/);
    await page.fill('#new-target','Total');
    await page.fill('#expression','Total ← Price × ٢');
    assert(await page.isVisible('#feedback.warning'));
    await page.fill('#expression','Prcie × ٢');
    assert.match(await page.innerText('#feedback'),/Prcie.*Price/);
    await shot('typo');
    await click('#ok');await click('#execute');
    assert(await page.isHidden('#runtime'));
    assert.equal(await page.locator('#vars button').count(),2);
    await click('#selection .row button:first-child');
    assert.equal(await page.inputValue('#expression'),'Prcie × ٢');
    await page.fill('#expression','Price × ٢');
    assert.equal(await page.innerText('#fields output'),'Total ← Price * 2');
    await click('#ok');
    await add('write');assert.match(await page.innerText('#feedback'),/Total/);
    await page.fill('#expression','WRITE(Total)');
    assert(await page.isVisible('#feedback.warning'));
    await page.fill('#expression','Total');await click('#ok');
    await click('#execute');
    const input=page.locator('#inputs input');
    for(const raw of ['','abc','2,5']){
      await input.fill(raw);await input.press('Enter');
      assert.equal(await input.getAttribute('aria-invalid'),'true');
      assert.equal(await page.inputValue('#cursor'),'0');
    }
    assert.match(await page.innerText('#status'),/REAL/);await shot('retry');
    await input.fill('٠');await input.press('Enter');
    assert(await page.locator('#step').evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Enter');await page.keyboard.press('Enter');
    assert.equal(await page.innerText('#runtime output'),'0');
    await click('#execute');
    if(width===360)await click('#more');
    await click(width===360?'[data-tool=variable]':'#vars button:first-child');await click('.types input[value=REAL]');await click('#ok');
    await click('#execute');await input.fill('٢٫٥');await input.press('Enter');
    await click('#step');await click('#step');
    assert.equal(await page.innerText('#runtime output'),'5');
    await shot('recovered');
    await page.close();
    console.log(`Beginner recovery passed ${width}: invalid name, pasted instructions, typo, draft repair, zero, decimal override`);
  }
  for(const width of [360,1366]){
    const p=await browser.newPage({offline:true,viewport:{width,height:768}});
    p.setDefaultTimeout(4000);
    await p.goto(url);
    await p.click('[data-link=new]');await p.click('#ok');
    for(const [line,cue] of [['','yes'],['IF FALSE THEN\nWRITE(X);\nENDIF;','yes'],['WRITE("");','no'],['WRITE(0);','no'],['X := X DIV 0;','fault']] as const){
      await p.click('[data-view=source]');await p.click('#edit-code');
      await p.fill('#code',`ALGORITHM Demo\nVAR X: INTEGER;\nBEGIN\nX := 14;\n${line}\nEND`);
      assert(await p.isEnabled('#apply-code'),await p.innerText('#code-note'));
      await p.click('#apply-code');await p.click('#execute');
      assert(await p.isHidden('#no-write'));
      await p.click('#step');
      if(line)await p.click('#step');
      assert.equal(await p.isVisible('#no-write'),cue==='yes',line);
      if(!line&&process.argv.includes('--preview'))await p.screenshot({path:`build/qa/latest/no-write-${width}.png`});
      if(cue==='fault')assert(await p.isVisible('#status.warning'));
      if(!line&&width===360){
        await p.click('#tab-memory');assert.equal(await p.innerText('#cells .cell-value bdi'),'14');
      }
      if(line==='WRITE(0);')assert.equal(await p.innerText('#results'),'0');
      await p.click('#back');assert(await p.isHidden('#no-write'));
      await p.click('#restart');assert(await p.isHidden('#no-write'));
      await p.click('#execute');
    }
    await p.close();
  }
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  async function open(project:Project){
    await page.setInputFiles('#file',{name:'Sample.flow',mimeType:'application/json',buffer:Buffer.from(encode(project))});
    await page.waitForFunction(name=>document.querySelector('#name')?.textContent===name,project.name);
    await page.click('#execute');
  }
  await open({name:'Missing',names:['A','B'],declarations:[{type:'BOOLEAN'},{type:'BOOLEAN'}],
    blocks:[{kind:'write',target:'',id:'b1',expression:'(FALSE AND A) OR B'}]});
  await page.click('#step');assert.match(await page.innerText('#status'),/B/);
  assert.doesNotMatch(await page.innerText('#status'),/A/);
  await page.click('#execute');
  await open({name:'Full',names:Array.from({length:64},(_,i)=>`V${i}`),
    blocks:Array.from({length:256},(_,i)=>i===0?{id:'b0',kind:'while',target:'',expression:'TRUE'}:
      {id:`b${i}`,kind:'assign',target:`V${i%64}`,expression:String(i),scope:'b0:body'})});
  const stats=await page.evaluate(()=>{
    const button=document.querySelector<HTMLButtonElement>('#step')!;
    const start=performance.now();
    for(let i=0;i<1000;i++)button.click();
    return {ms:Math.round(performance.now()-start),hiddenCells:document.querySelectorAll('td').length};
  });
  assert.equal(stats.hiddenCells,0);
  assert(await page.isVisible('#status.warning'));
  await page.click('#trace-open',{timeout:15000});
  await page.waitForFunction(()=>document.querySelectorAll('#runtime tr').length===1001);
  assert.equal(await page.locator('#runtime :is(th,td)').count(),67067);
  await page.click('#trace-close',{timeout:15000});
  assert.equal(await page.locator('#runtime tr').count(),0);
  await page.press('#cursor','Home');assert.equal(await page.getAttribute('#runtime','data-steps'),'0');
  await page.press('#cursor','End');assert.equal(await page.getAttribute('#runtime','data-steps'),'1000');
  await page.click('#restart');assert.equal(await page.getAttribute('#runtime','data-steps'),'0');
  assert.deepEqual(errors,[]);
  console.log('64 variables, 256 blocks, 1,000 events, 67,067 expanded cells, rewind and restart passed',stats);
}finally{await browser.close();}
