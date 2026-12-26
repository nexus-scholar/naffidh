import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,type Page} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const url=pathToFileURL(resolve('build/web/index.html'));
const shots=resolve('build/qa/naffidh');
await mkdir(shots,{recursive:true});

async function review(page:Page,lang:'ar'|'en',zoom:number){
  page.setDefaultTimeout(7000);
  const failures:string[]=[];
  const camera=zoom===200&&process.argv.includes('--preview')?await page.context().newCDPSession(page):undefined;
  page.on('request',request=>{
    if(!request.url().startsWith(new URL('.',url).href))failures.push(request.url());
  });
  page.on('pageerror',error=>failures.push(error.message));
  page.on('requestfailed',request=>failures.push(`${request.url()}: ${request.failure()?.errorText}`));
  const press=(key:string)=>page.keyboard.press(key);
  const tabTo=async(selector:string)=>{
    for(let i=0;i<60;i++){
      if(await page.evaluate(s=>document.activeElement?.matches(s),selector))return;
      await press('Tab');
    }
    throw Error(`Tab did not reach ${selector}`);
  };
  const enter=async(selector:string)=>{await tabTo(selector);await press('Enter');};
  const visible=async(selector:string)=>{
    assert(await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),`${lang} ${zoom}%: ${selector} clipped or covered`);
  };
  const capture=async(stage:string)=>{
    await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
      document.documentElement.scrollHeight<=innerHeight+1),`${lang} ${stage}: page overflow`);
    if(process.argv.includes('--preview')){
      const path=resolve(shots,`${lang}-${zoom}-${stage}.png`);
      // At browser zoom Playwright's CSS-pixel clip can cut off the viewport.
      if(camera){
        const {data}=await camera.send('Page.captureScreenshot',{format:'png',fromSurface:true});
        await writeFile(path,Buffer.from(data,'base64'));
      }else await page.screenshot({path});
    }
  };
  await page.goto(url.href);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  if(await page.getAttribute('html','lang')!==lang)await enter('#language');
  assert.equal(await page.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
  await capture('home');
  await enter('[data-link=examples]');
  await enter('#ok');
  await enter('#execute');
  assert(await page.locator('#inputs input').evaluate(el=>document.activeElement===el));
  await visible('#inputs input');
  await page.keyboard.insertText('7');await press('Enter');
  assert(await page.locator('#step').evaluate(el=>document.activeElement===el));
  await press('Enter');
  assert.equal(await page.innerText('#tree .current'),'Y ← X * 2');
  assert.equal(await page.locator('#tree .current').evaluate(el=>getComputedStyle(el).direction),'ltr');
  assert.equal(await page.innerText('#cells .changed .cell-value bdi'),'14');
  const cases=zoom===100?[[1120,720],[640,420],[360,800],[844,390],[1120,720]]:[];
  const layouts=cases.length?cases:[await page.evaluate(()=>[innerWidth,innerHeight])];
  for(const [width,height] of layouts){
    if(zoom===100)await page.setViewportSize({width,height});
    await capture(`step-${width}`);
    for(const s of ['#execute','#step','#back','#play','#restart','#tree .current','#cells'])await visible(s);
    // DOM order alone cannot detect a visually reversed expression in an RTL UI.
    const positions=await page.locator('#tree .current span').evaluate(label=>{
      const text=label.firstChild!;
      return ['Y','←','X','*','2'].map(symbol=>{
        const offset=text.textContent!.indexOf(symbol);
        const range=document.createRange();
        range.setStart(text,offset);range.setEnd(text,offset+1);
        return range.getBoundingClientRect().x;
      });
    });
    assert(positions.every((x,i)=>i===0||positions[i-1]<x),`${lang} ${width}: reordered operands`);
  }
  await enter('#step');
  assert.equal(await page.innerText('#results'),'14');
  await enter(await page.isVisible('#trace-open')?'#trace-open':'#tab-trace');
  await capture('trace');
  await enter('#trace-scroll tbody tr:nth-child(2) button');
  assert.equal(await page.inputValue('#cursor'),'2');
  assert.equal(await page.innerText('#results'),'');
  await press('Escape');
  assert(await page.isHidden('#runtime'));
  assert.deepEqual(failures,[]);
  console.log(lang,zoom+'%',layouts,'keyboard, chart, memory, output, trace and return passed');
}

const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en'] as const){
    const page=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
    await review(page,lang,100);
    await page.close();
  }
}finally{await browser.close();}

// Chrome's per-profile default zoom changes layout and text together. Leave
// the user's browser preferences alone. This optional test needs desktop Chrome.
if(process.argv.includes('--zoom')){
  const dir=await mkdtemp(resolve('build','zoom-'));
  try{
    await mkdir(resolve(dir,'Default'));
    await writeFile(resolve(dir,'Default/Preferences'),JSON.stringify({
      partition:{default_zoom_level:{x:Math.log(2)/Math.log(1.2)}},
    }));
    const context=await chromium.launchPersistentContext(dir,{channel:'chrome',offline:true,viewport:null,
      args:['--window-size=1280,900','--force-device-scale-factor=1']});
    try{
      for(const lang of ['ar','en'] as const){
        const page=await context.newPage();
        await page.goto(url.href);
        assert(await page.evaluate(()=>devicePixelRatio===2&&innerWidth<=outerWidth/2+1),'Chrome did not apply 200% zoom');
        await review(page,lang,200);
        await page.close();
      }
    }finally{await context.close();}
  }finally{await rm(dir,{force:true,recursive:true,maxRetries:10});}
}
