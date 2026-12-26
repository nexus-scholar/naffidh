import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
const url=pathToFileURL(resolve('content/studio.html')).href;
try {
  for(const [width,height] of [[1366,768],[1024,768],[1266,488],[360,800],[1280,720],[390,844],[844,390]]){
    const page=await browser.newPage({viewport:{width,height},offline:true,acceptDownloads:true});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(3500);
    await page.goto(url);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const phone=width<900;
    const click=(s:string)=>page.click(s);
    const tool=async(id:string)=>{
      if(phone)await click('#more');
      await click(phone?`[data-tool=${id}]`:id==='variable'?'#vars button':'#'+id);
    };
    const shot=async(stage:string)=>{
      if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/studio-${width}-${stage}.png`});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),stage);
      if(stage!=='start')assert(await page.locator('#execute').evaluate(el=>{
        const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;
      }),stage);
    };
    const name=async(s:string)=>{
      await page.fill('#fields input',s);
      await click('#ok');
    };
    await shot('start');
    await click('[data-link=new]');
    await name('Shop');
    await shot('empty');
    for(const v of ['N','P','Total','Change']){
      await tool('declare');
      await name(v);
    }
    const add=async(kind:string,target:string,expression='')=>{
      if(phone)await page.locator('.gap button').last().click();
      await click(`[data-${phone?'insert':'kind'}=${kind}]`);
      if(target)await page.selectOption('#target',target);
      if(kind!=='read')await page.fill('#expression',expression);
      await click('#ok');
      assert(await page.isHidden('dialog'));
    };
    await add('read','N');
    await add('read','P');
    await add('assign','Total','N * P');
    await add('write','','Total');
    await add('assign','Change','500 - Total');
    await add('write','','Change');
    await click(phone?'[data-view=source]':'[data-view=split]');
    await shot(phone?'source':'split');
    assert.match(await page.innerText('#source'),/WRITE\(Total\)/);
    if(!phone){
      for(const side of ['#tree','#source']){
        await page.locator(`${side} [data-index="0"]`).focus();
        for(const [key,index] of [['End',5],['ArrowUp',4],['Home',0],['ArrowDown',1]] as const){
          await page.keyboard.press(key);
          assert(await page.isVisible(`${side} [data-index="${index}"].selected:focus`));
          assert.equal(await page.locator('[data-index].selected').count(),2);
        }
      }
      await page.keyboard.press('F2');
      assert.match(await page.innerText('dialog[open] h2'),/تَعْدِيلُ.*2/);
      await page.keyboard.press('Escape');
      await shot('navigation');
      for(const variable of await page.locator('#vars button').all()){
        await variable.focus();
        assert(await variable.evaluate(el=>{
          const r=el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }));
      }
    }
    await click('#execute');
    const inputs=page.locator('#inputs input');
    const check=async(a:string,b:string,first:string,last:string)=>{
      assert.equal(await inputs.count(),1);
      assert.equal(await page.innerText('#inputs label'),'READ(N)');
      await inputs.fill(a);
      await inputs.press('Enter');
      assert.equal(await page.innerText('#inputs label'),'READ(P)');
      await inputs.fill(b);
      await inputs.press('Enter');
      assert(await page.isHidden('#inputs'));
      assert.equal(await page.innerText('output'),'');
      for(let i=0;i<4;i++)await click('#step');
      assert.equal(await page.innerText('output'),`${first}\n${last}`);
      await click('#back');
      assert.equal(await page.innerText('output'),first);
      await click('#step');
    };
    await check('3','40','120','380');
    if(phone){
      await click('#tab-memory');assert(await page.isVisible('#cells')&&await page.isHidden('#monitor'));
      await click('#tab-screen');assert(await page.isVisible('#monitor')&&await page.isHidden('#cells'));
    }
    await shot('run');
    await click('#restart');
    await check('٥','100','500','0');
    if(width===360){
      await page.setViewportSize({width:800,height:360});
      await click('#back');
      await click('#step');
      for(const selector of ['.terminal.current','#runtime output','#back','#source .current']){
        if(selector==='.terminal.current')await click('[data-view=diagram]');
        if(selector==='#source .current')await click('[data-view=source]');
        assert(await page.locator(selector).evaluate(el=>{
          const r=el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }),selector);
      }
      await page.setViewportSize({width,height});
    }
    await click('#execute');
    await click('#source [data-index="2"]');
    await click('#selection .row button');
    await page.fill('#expression','N + P');
    await click('#ok');
    assert.match(await page.innerText('#source'),/N \+ P/);
    await click('#undo');
    assert.match(await page.innerText('#source'),/N \* P/);
    const download=page.waitForEvent('download');
    await tool('save');
    const file=await download;
    assert.equal(file.suggestedFilename(),'Shop.flow');
    assert(await page.isHidden('#check-copy'));
    await tool('session');await click('#advanced-recovery');
    await page.setInputFiles('#verify',await file.path());
    await page.waitForSelector('#verification:not(:empty)');
    await click('#session-close');
    if(width===1366&&process.argv.includes('--preview'))await file.saveAs('build/qa/latest/Shop.flow');
    await page.reload();
    await page.setInputFiles('#file',await file.path());
    await click('#execute');
    await check('3','40','120','380');
    await click('#execute');
    await page.locator('.gap button').first().click();
    await click('[data-insert=write]');
    await page.fill('#expression','Total');
    await click('#ok');
    await click('#execute');
    await click('#step');
    assert(await page.isVisible('#status.warning'));
    assert.match(await page.innerText('#detail'),/Total/);
    await click('#execute');
    assert.equal(await page.innerText('.node.selected'),'WRITE(Total)');
    await click('#undo');
    await add('assign','Change','N *');
    assert(await page.isVisible('#status.warning'));
    await click('#execute');
    assert(await page.isHidden('#runtime'));
    await click('#undo');
    await tool('variable');
    await name('Count');
    assert.match(await page.textContent('#tree')??'',/Count \* P/);
    await click('#undo');
    if(width===1366){
      const nodes=page.locator('.node');
      await nodes.nth(2).press('F2');
      const reasons=new Set<string>();
      for(const text of ['N *','Z + 1','N + )']){
        await page.fill('#expression',text);
        reasons.add(await page.innerText('#feedback.warning'));
      }
      assert.equal(reasons.size,3);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.node.selected:focus');
      await nodes.first().dragTo(page.locator('.gap').nth(2));
      assert.equal(await nodes.first().innerText(),'READ(P)');
      await click('#undo');
      await click('#redo');
      assert.equal(await nodes.first().innerText(),'READ(P)');
      await click('#undo');
      await click('[data-view=split]');
      await click('#fit');
      assert(await page.locator('#scroll').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
      await shot('fitted');
      await click('#execute');
      await inputs.fill('3');
      await click('#play');
      assert.equal(await page.innerText('#inputs label'),'READ(P)');
      await inputs.fill('40');
      await inputs.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#runtime output')?.textContent==='120\n380',null,{timeout:6000});
      await click('#trace-open');
      assert.equal(await page.locator('#runtime tr').count(),7);
      await click('#trace-close');
      await click('#restart');
      assert.equal(await page.innerText('#runtime output'),'');
      await click('#execute');
      // Insert a WRITE between two READs. Auto-play must wait for input
      // without clearing the preceding output or requesting future values.
      await page.locator('.gap button').nth(1).click();
      await click('[data-insert=write]');
      await page.fill('#expression','N');
      await click('#ok');
      await click('#execute');
      await inputs.fill('٣');
      await click('#play');
      await page.waitForFunction(()=>document.querySelector('#inputs label')?.textContent==='READ(P)');
      assert.equal(await page.innerText('#runtime output'),'3');
      assert.equal(await page.innerText('.node.current'),'READ(P)');
      await shot('waiting');
      await inputs.fill('1.5');
      await inputs.press('Enter');
      assert.equal(await inputs.getAttribute('aria-invalid'),'true');
      assert.deepEqual((await page.locator('#cells .cell-value bdi').allTextContents()).slice(0,2),['3','—']);
      await inputs.fill('40');
      await inputs.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#runtime output')?.textContent==='3\n120\n380',null,{timeout:6000});
      await page.press('#cursor','Home');
      assert.equal(await page.innerText('#runtime output'),'');
      for(let i=0;i<3;i++){
        await click('#step');
        assert(await page.isHidden('#inputs'));
      }
      assert.equal(await page.locator('#cells .cell-value bdi').nth(1).innerText(),'40');
      await click('#execute');
      await click('#undo');
      await add('write','','(');
      const saving=page.waitForEvent('download');
      await click('#save');
      const draft=await saving;
      assert(await page.isVisible('#notice'));
      assert(await page.isVisible('#status.warning'));
      await page.reload();
      await page.setInputFiles('#file',await draft.path());
      await page.waitForSelector('#status.warning');
      assert.equal(await nodes.last().innerText(),'WRITE(()');
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(`Studio passed ${width}×${height}`);
  }
} finally{await browser.close();}
