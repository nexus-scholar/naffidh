import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1120,height:720}});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const click=(selector:string)=>page.click(selector);
    const size=async(width:number,height:number)=>{
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const parent=width<=600||(width<=940&&height<=500)?'#phone-bar':'nav';
      for(const selector of ['#execute','#undo']){
        assert.equal(await page.locator(selector).count(),1);
        assert.equal(await page.locator(`${parent} > ${selector}`).count(),1,`${width} × ${height}: ${selector}`);
        await reachable(selector);
      }
    };
    const reachable=async(selector:string)=>{
      assert(await page.locator(selector).evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),`${lang}: ${selector} clipped or covered`);
    };
    const shot=async(width:number)=>{
      if(!process.argv.includes('--preview'))return;
      await page.mouse.move(0,0);
      await page.screenshot({path:`build/qa/batch1/${lang}-${width}.png`});
    };
    await page.goto(pathToFileURL(resolve('build/web/index.html')).href);
    if(lang==='en')await click('#language');
    await click('[data-link=examples]');
    await click('#ok');
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await page.getAttribute('html','lang'),lang);
    for(const [w,h] of [[1120,720],[1024,768],[768,900],[360,800],[844,390],[640,420],[320,640]]){
      await size(w,h);
      if(w===768){
        assert(await page.isHidden('#resize-tools'));
        await click('#toggle-tools');assert(await page.isHidden('#sidebar'));
        await click('#toggle-tools');
      }
      if(w>=1024||w===768){
        for(const s of ['#save','#open','#session','#language','#toggle-tools'])await reachable(s);
        assert(await page.locator('#palette button').evaluateAll(list=>list.length===6&&list.every(
          b=>b.scrollWidth<=b.clientWidth+1&&b.querySelector('bdi')!.getBoundingClientRect().width>0)));
      }else{
        await reachable('#more');await reachable('#append-step');
      }
      await shot(w);
    }
    await size(1024,768);
    const width=()=>page.locator('#sidebar').evaluate(el=>el.getBoundingClientRect().width);
    const original=await width();
    await page.press('#resize-tools',lang==='ar'?'ArrowLeft':'ArrowRight');
    assert.equal(await width(),original+12);
    await page.press('#resize-tools','End');assert.equal(await width(),440);
    await page.dblclick('#resize-tools');assert.equal(await width(),original);
    await click('#toggle-tools');
    assert.equal(await page.getAttribute('#toggle-tools','aria-expanded'),'false');
    await click('[data-view=split]');assert(await page.isVisible('#source'));assert(await page.isHidden('#sidebar'));
    await click('[data-view=diagram]');assert(await page.isHidden('#sidebar'));
    await click('#execute');await reachable('#inputs input');
    await page.keyboard.press('Escape');assert(await page.isHidden('#sidebar'));
    await click('#execute');
    await click('#execute');assert(await page.isHidden('#sidebar'));
    await click('#tree .node');assert(await page.isVisible('#selection'));
    assert.equal(await page.locator('#selection .row button').count(),5);
    await click('[data-view=split]');assert(await page.isVisible('#sidebar'));
    await click('[data-view=source]');await click('#edit-code');
    assert(await page.locator('nav').evaluate(el=>el.hasAttribute('inert')));
    assert(await page.isHidden('#resize-tools'));
    await click('#cancel-code');await click('[data-view=diagram]');
    for(const button of await page.locator('#palette button').all()){
      for(const method of ['click','keyboard']){
        if(method==='click')await button.click();
        else await button.press('Enter');
        assert.equal(await page.innerText('dialog[open] #notation'),await button.locator('bdi').innerText());
        await page.keyboard.press('Escape');
        assert(await button.evaluate(el=>document.activeElement===el));
      }
    }
    await page.locator('#palette [data-kind=read]').dragTo(page.locator('#tree .gap').first());
    assert.equal(await page.innerText('dialog[open] #notation'),await page.locator('#palette [data-kind=read] bdi').innerText());
    await page.keyboard.press('Escape');
    await click('#new');await page.fill('#fields input','ProjectNameForTestingLongHeaders');await page.press('#fields input','Enter');
    assert.equal(await page.innerText('#name'),'ProjectNameForTestingLongHeaders');
    await reachable('#execute');
    await click('[data-kind=read]');
    await page.fill('#new-target','VariableNameForTestingLongLabels');await click('#ok');
    await page.press('#resize-tools','Home');assert.equal(await width(),252);
    await size(820,680);
    await page.focus('#vars button');await reachable('#vars button');
    assert(await page.locator('#vars button').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.focus('#undo');
    await size(360,800);
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'undo');
    await page.tap('#undo');assert(await page.isVisible('.first-step'));
    await page.tap('#append-step');await page.tap('[data-insert=read]');
    await page.fill('#new-target','Price');await page.tap('#ok');
    await page.tap('#more');await page.tap('[data-tool=variable]');
    assert.equal(await page.inputValue('#fields input'),'Price');
    await page.keyboard.press('Escape');
    await page.focus('#execute');
    await size(1120,720);assert.equal(await width(),252);
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'execute');
    await click('#execute');await reachable('#inputs input');
    await click('#execute');await click('#undo');
    assert(await page.isVisible('.first-step'));
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(lang,'Editor controls, palette, keyboard, sidebar, long identifiers and responsive editing passed.');
  }
}finally{await browser.close();}
