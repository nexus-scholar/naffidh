import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const out=resolve(import.meta.dirname,'../build/preview-mobile');
const file=(name:string)=>pathToFileURL(resolve(out,name+'.html')).href;
const browser=await launchChromium(chromium);
const errors:string[]=[];
try{
  for(const lang of ['ar','en']){
    const p=await browser.newPage({offline:true,hasTouch:true,isMobile:true,viewport:{width:360,height:800}});
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',req=>{if(!/^(data|file):/.test(req.url()))errors.push(req.url());});
    p.setDefaultTimeout(4000);
    const tap=(sel:string)=>p.tap(sel);
    const resize=async(width:number,height:number)=>{
      await p.setViewportSize({width,height});
      await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
      await settle();
    };
    const settle=()=>p.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const shot=async(label:string)=>{
      await settle();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label);
      await p.screenshot({path:resolve(out,`${lang}-${label}.png`),animations:'disabled'});
    };
    const fits=async(sel:string)=>{
      const ok=await p.locator(sel).first().evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      assert(ok,`${lang}: ${sel} not reachable`);
    };
    const chart=async()=>{
      await settle();
      const [height,full,scroll]=await p.evaluate(()=>{
        const q=(s:string)=>document.querySelector(s)!;
        const area=q('#scroll').getBoundingClientRect(),r=q('#tree .current').getBoundingClientRect();
        return [area.height,r.top>=area.top&&r.bottom<=area.bottom,q('aside').scrollHeight-q('aside').clientHeight] as const;
      });
      assert(full,'Active node clipped');
      assert(scroll<2,'Unexpected panel scroll');
      await fits('#step');
      return Math.round(height);
    };
    await p.goto(file('index')+'#'+lang);
    await p.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await p.getAttribute('html','lang'),lang);
    await shot('edit');
    for(const s of ['#append-step','#execute','#more','#tree .node'])await fits(s);
    await tap('#append-step');
    assert.equal(await p.locator('[data-insert]').count(),6);
    await shot('add');
    await tap('[data-insert=write]');
    await tap('#cancel');
    await tap('#tree .node');
    await shot('selection');
    await tap('#selection .row button:nth-child(4)');
    assert.equal(await p.locator('#tree .node').count(),4);
    await tap('#undo');
    assert.equal(await p.locator('#tree .node').count(),3);
    await tap('[data-view=source]');await tap('#edit-code');await tap('#cancel-code');await tap('[data-view=diagram]');
    await tap('#more');await tap('[data-tool=language]');
    assert.notEqual(await p.getAttribute('html','lang'),lang);
    await tap('#more');await tap('[data-tool=language]');
    await tap('#execute');
    assert(await p.locator('#inputs input').evaluate(el=>document.activeElement===el));
    const input=await chart();
    await shot('input');
    await tap('#more');await tap('[data-tool=trace]');
    assert(await p.isVisible('#trace-scroll p'));
    await tap('#trace-close');
    await resize(360,480);
    const reduced=await chart();
    await fits('#inputs input');assert(reduced>=180);
    await shot('reduced');
    await p.fill('#inputs input','abc');await p.press('#inputs input','Enter');
    assert.equal(await p.getAttribute('#inputs input','aria-invalid'),'true');
    await p.fill('#inputs input','7');await p.press('#inputs input','Enter');
    await resize(360,800);
    assert.equal(await p.innerText('.changed .cell-label bdi'),'X');
    await tap('#step');
    const assignment=await chart();
    assert.equal(await p.innerText('.changed .cell-value bdi'),'14');
    assert(await p.isHidden('#monitor'));
    await shot('assignment');
    await tap('#pin-panel');await tap('#step');
    assert(await p.isVisible('#cells')&&await p.isHidden('#monitor'));
    await tap('#pin-panel');
    assert(await p.isVisible('#monitor')&&await p.isHidden('#cells'));
    assert.equal(await p.innerText('#results'),'14');
    await shot('output');
    await tap('#tab-trace');await shot('trace');
    await p.locator('#trace-scroll button').nth(1).tap();
    assert.equal(await p.inputValue('#cursor'),'2');
    assert(await p.isVisible('#cells')&&await p.isHidden('#monitor'));
    await tap('#tab-screen');assert(await p.isVisible('#monitor.blank'));
    await tap('#tab-memory');
    const drag=async(dy:number)=>{
      const box=await p.locator('#sheet-handle').boundingBox();assert(box);
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:4});await p.mouse.up();
    };
    await drag(-80);assert(await p.isVisible('#monitor')&&await p.isVisible('#cells'));
    await shot('expanded');
    await drag(65);await drag(65);
    assert(await p.isHidden('#cells')&&await p.isHidden('#monitor'));
    await tap('#sheet-handle');assert(await p.isVisible('#cells'));
    for(const [w,h,layout] of [[320,640,'small'],[495,521,'embedded'],[844,390,'landscape'],[768,900,'tablet'],[1120,720,'desktop']] as const){
      await resize(w,h);
      await chart();await shot(layout);
      assert.equal(await p.inputValue('#cursor'),'2');
      assert.equal(await p.innerText('.changed .cell-label bdi'),'Y');
    }
    await resize(360,800);await tap('#step');await tap('#back');
    assert(await p.isVisible('#cells'));
    await tap('#restart');await fits('#inputs input');
    await tap('#leave-run');await fits('#execute');
    await p.goto(file('run')+'#'+lang);
    assert.equal(await p.inputValue('#cursor'),'2');
    console.log(lang,{input,reduced,assignment},'edit, input, trace, pin, resize, replay passed');
    await p.close();
  }
  const review=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
  review.setDefaultTimeout(4000);
  review.on('pageerror',err=>errors.push(err.message));
  await review.goto(file('devices'));
  const f=review.frameLocator('iframe');
  await f.locator('#more').click();await f.locator('[data-tool=language]').click();
  await review.waitForSelector('html[lang=en]');
  await f.locator('#more').click();await f.locator('[data-tool=language]').click();
  await f.locator('#execute').click();
  await f.locator('#inputs input').fill('7');await f.locator('#inputs input').press('Enter');
  await f.locator('#step').click();
  for(let i=0;i<4;i++){
    await review.locator('header button').nth(i).click();
    assert.equal(await f.locator('#cursor').inputValue(),'2');
    await review.screenshot({path:resolve(out,`device-${i}.png`)});
  }
  assert.deepEqual(errors,[]);
  console.log('All four embedded viewport presets retain execution state.');
}finally{await browser.close();}
