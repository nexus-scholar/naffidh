import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const out=resolve(import.meta.dirname,'../build/preview-memory');
const file=(name:string)=>pathToFileURL(resolve(out,name+'.html')).href;
const browser=await launchChromium(chromium);
const failures:string[]=[];
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:360,height:800}});
    page.on('pageerror',e=>failures.push(e.message));
    page.on('request',r=>{if(!/^(file:|data:)/.test(r.url()))failures.push(r.url());});
    page.setDefaultTimeout(4000);
    const tap=(s:string)=>page.tap(s);
    const settle=()=>page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const size=async(width:number,height:number)=>{
      await page.setViewportSize({width,height});
      await settle();
    };
    const shot=async(name:string)=>{
      await settle();
      await page.screenshot({path:resolve(out,`${lang}-${name}.png`)});
    };
    const inside=async(selector:string,container:string)=>{
      assert(await page.locator(selector).evaluateAll((nodes,s)=>{
        const area=document.querySelector(s)!.getBoundingClientRect();
        return nodes.length>0&&nodes.every(n=>{
          const r=n.getBoundingClientRect();
          return r.width>0&&r.left>=area.left-1&&r.right<=area.right+1&&r.top>=area.top-1&&r.bottom<=area.bottom+1;
        });
      },container),`${lang}: ${selector} outside ${container}`);
    };
    const values=()=>page.locator('#cells .cell-value bdi').allTextContents();
    const marker=()=>page.locator('#cells .changed .cell-label bdi').allTextContents();
    await page.goto(file('index')+'#'+lang);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await page.innerText('#name'),'Order');
    assert.equal(await page.inputValue('#cursor'),'5');
    assert.deepEqual(await values(),['25','4','100','10','110']);
    assert.deepEqual(await marker(),['Total']);
    const layouts=[[360,800,'phone'],[320,640,'small'],[360,480,'short'],[495,521,'embedded'],
      [844,390,'landscape'],[768,900,'tablet'],[1120,720,'desktop']] as const;
    for(const [w,h,name] of layouts){
      await size(w,h);
      await inside('#cells .cell','#cells');
      await inside('#cells','#sidebar');
      await inside('#tree .current','#scroll');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(await page.locator('#cells .cell-label bdi').allTextContents(),['Price','Qty','Cost','Fee','Total']);
      await shot(name);
      await tap('.all-cells:visible');
      assert.equal(await page.innerText('#memory-list .changed .cell-value bdi'),'110');
      if(name==='desktop'||name==='phone')await shot(name+'-all');
      await tap('#memory-close');
    }
    await size(360,800);
    await tap('#back');
    assert.deepEqual(await marker(),['Fee']);
    assert.deepEqual(await values(),['25','4','100','10','—']);
    await shot('before');
    await tap('#back');assert.deepEqual(await marker(),['Cost']);
    await tap('#step');await tap('#step');await tap('#step');
    assert.equal(await page.innerText('#results'),'110');
    assert(await page.isVisible('#monitor'));
    await tap('#sheet-handle');await inside('#cells .cell','#cells');
    await shot('expanded');
    await tap('#tab-trace');await page.locator('#trace-scroll button').nth(4).tap();
    assert.deepEqual(await marker(),['Total']);
    assert(await page.isVisible('#monitor.blank'));
    await tap('#restart');
    for(const raw of ['7','3']){
      await page.fill('#inputs input',raw);await page.press('#inputs input','Enter');
    }
    await tap('#step');await tap('#step');await tap('#step');
    assert.deepEqual(await values(),['7','3','21','2','23']);
    await tap('#leave-run');
    await tap('[data-view=source]');await tap('#edit-code');
    const names=Array.from({length:12},(_,i)=>`V${i+1}`);
    await page.fill('#code',`ALGORITHM Many VAR ${names.join(',')}: INTEGER; BEGIN V1 := 7; V12 := V1 * 2; WRITE(V12); END`);
    await tap('#apply-code');await tap('[data-view=diagram]');await tap('#execute');
    await tap('#step');await tap('#step');await settle();
    assert.deepEqual(await marker(),['V12']);
    await inside('#cells .changed','#cells');
    assert(await page.locator('#cells').evaluate(el=>el.scrollTop>0));
    assert(await page.locator('#cells').evaluate(el=>{
      const box=el.getBoundingClientRect();
      return Array.from(el.children).every(child=>{
        const b=child.getBoundingClientRect();
        return b.bottom<=box.top+2||b.top>=box.bottom-2||(b.top>=box.top&&b.bottom<=box.bottom);
      });
    }),'Partially visible row');
    await shot('twelve');
    await tap('.all-cells:visible');
    assert.equal(await page.locator('#memory-list .cell').count(),12);
    await inside('#memory-list .changed','#memory-list');
    await shot('twelve-all');
    await page.keyboard.press('Escape');
    await tap('#back');
    assert.deepEqual(await marker(),['V1']);
    await inside('#cells .changed','#cells');
    await tap('#restart');await tap('#play');await tap('.all-cells:visible');
    assert.equal(await page.innerText('#play'),lang==='ar'?'▶ تَشْغِيلٌ':'▶ Play');
    await page.close();
    console.log(lang,'Five cells, seven layouts, rewind, output, new inputs, twelve cells, auto-scroll and pause passed.');
  }
  const review=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
  review.setDefaultTimeout(4000);
  await review.goto(file('devices'));
  const frame=review.frameLocator('iframe');
  for(const button of await review.locator('header button').all()){
    await button.click();
    assert.equal(await frame.locator('#cells .changed .cell-value bdi').innerText(),'110');
  }
  assert.deepEqual(failures,[]);
}finally{await browser.close();}
