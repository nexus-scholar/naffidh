import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
try{
  const page=await browser.newPage({offline:true,viewport:{width:1024,height:768},acceptDownloads:true});
  page.setDefaultTimeout(4000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(resolve('content/studio.html')).href);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const click=(selector:string)=>page.click(selector);
  async function inspect(name:string){
    for(const [width,height] of [[1024,768],[1266,488],[360,800]]){
      await page.setViewportSize({width,height});
      assert(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1),`${name} ${width}`);
      assert(await page.locator('#ok').evaluate(b=>{
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),`${name} confirm reachable at ${width}`);
      if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/dialog-${name}-${width}.png`});
    }
    await page.setViewportSize({width:1024,height:768});
  }
  await click('#new');
  await page.fill('#fields input','DoubleAuto');
  await click('#ok');
  await click('[data-kind=read]');
  await page.fill('#new-target','X');
  await click('#ok');
  await click('[data-kind=assign]');
  await page.fill('#new-target','Y');
  await page.fill('#expression','X * 2');
  await click('#ok');
  await click('#undo');
  assert.equal(await page.locator('#vars button').count(),1);
  await click('#redo');
  await click('[data-kind=write]');
  await page.fill('#expression','Y');
  await click('#ok');
  assert.equal(await page.locator('#vars small').getByText('AUTO · INTEGER').count(),2);
  const autoSaving=page.waitForEvent('download');
  await click('#save');
  const autoFile=await autoSaving;
  await page.reload();
  await page.setInputFiles('#file',await autoFile.path());
  await page.waitForSelector('#vars button');
  assert.equal(await page.locator('#vars small').getByText('AUTO · INTEGER').count(),2);
  await click('#execute');
  await page.fill('#inputs input','6');
  await page.press('#inputs input','Enter');
  await click('#step');await click('#step');
  assert.equal(await page.innerText('#runtime output'),'12');
  await page.reload();
  await click('#new');
  await page.fill('#fields input','Grades');
  await click('#ok');
  await click('#constant');
  await page.fill('#symbol','Approved');
  await click('.types input[value=BOOLEAN]');
  await page.locator('#fields .keys button').getByText('FALSE',{exact:true}).click();
  assert.equal(await page.innerText('#fields output'),'Approved = FALSE');
  await click('#cancel');
  assert.equal(await page.locator('#vars button').count(),0);
  await click('#constant');
  await page.fill('#symbol','Letter');
  await click('.types input[value=CHAR]');
  await page.fill('#literal','AB');
  await click('#ok');
  assert(await page.isVisible('dialog'));
  assert.equal(await page.getAttribute('#literal','aria-invalid'),'true');
  await page.fill('#literal','ب');
  assert.equal(await page.innerText('#fields output'),"Letter = 'ب'");
  await page.keyboard.press('Escape');
  for(const [name,type] of [['Average','REAL'],['Passed','BOOLEAN'],['Name','STRING'],['Grade','CHAR'],['Threshold','REAL']]){
    const constant=name==='Threshold';
    await click(constant?'#constant':'#declare');
    await page.fill('#symbol',name);
    if(name==='Average'){
      await page.press('#symbol','Tab');
      await page.keyboard.press('ArrowDown');
      assert(await page.isChecked('.types input[value=REAL]'));
    }else await click(`.types input[value="${type}"]`);
    if(constant){
      await page.fill('#literal','10,5');
      await inspect('constant');
    }
    if(name==='Average')await inspect('variable');
    await click('#ok');
    assert(await page.isHidden('dialog'));
  }
  async function instruction(kind:string,target='',expr=''){
    await click(`[data-kind=${kind}]`);
    if(target){
      assert.equal(await page.locator('#target option[value=Threshold]').count(),0);
      await page.selectOption('#target',target);
    }
    if(kind!=='read'){
      await page.fill('#expression',expr);
      if(kind==='assign'){
        await page.fill('#expression','Average / 2');
        assert(await page.isVisible('#feedback.warning'));
        await page.fill('#expression','Average');
        await page.locator('.key-groups button').nth(1).click();
        await page.locator('.keys button').getByText('>=',{exact:true}).click();
        await page.locator('.symbols button').getByText('Threshold',{exact:true}).click();
        assert.equal(await page.inputValue('#expression'),'Average>=Threshold');
        await inspect('expression');
      }
      assert.equal(await page.getAttribute('#expression','aria-invalid'),'false');
    }
    await click('#ok');
  }
  await instruction('read','Name');
  await instruction('read','Average');
  await instruction('read','Grade');
  await instruction('assign','Passed');
  await instruction('write','','"Hello " + Name');
  await instruction('write','','Grade');
  await instruction('write','','Passed');
  const saving=page.waitForEvent('download');
  await click('#save');
  const file=await saving;
  await page.reload();
  await page.setInputFiles('#file',await file.path());
  await click('[data-view=split]');
  assert.match(await page.innerText('#source'),/Threshold = 10\.5/);
  await click('#execute');
  for(const value of ['سلمى','٩٫٥','ب']){
    await page.fill('#inputs input',value);
    await page.press('#inputs input','Enter');
  }
  for(let i=0;i<4;i++)await click('#step');
  assert.equal(await page.innerText('#runtime output'),'Hello سلمى\nب\nFALSE');
  await click('#back');
  assert.equal(await page.innerText('#runtime output'),'Hello سلمى\nب');
  assert.deepEqual(errors,[]);
  console.log('Typed dialogs: responsive layouts, constants, type feedback, keyboard, file round trip and progressive READ passed');
}finally{await browser.close();}
