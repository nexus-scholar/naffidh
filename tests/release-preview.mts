import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

// Test the unpacked release files, never the build inputs.
const review=resolve(import.meta.dirname,'../build/qa/archives');
const desktop=await readFile(resolve(review,'deb/usr/share/applications/naffidh.desktop'),'utf8');
const entry=desktop.match(/^Exec=xdg-open file:\/\/(\/usr\/share\/naffidh\/index.html)$/m);
assert(entry);
assert.match(desktop,/^Icon=naffidh$/m);
assert.deepEqual(await readFile(resolve(review,'deb/usr/share/icons/hicolor/scalable/apps/naffidh.svg')),
  await readFile(resolve(review,'portable/naffidh.svg')));
const browser=process.env.STUDIO_CHROMIUM
  ?await chromium.launch({executablePath:process.env.STUDIO_CHROMIUM,chromiumSandbox:true})
  :await launchChromium(chromium);
try{
  console.log(process.platform,process.arch,'Chromium',browser.version());
  for(const [format,path] of [['deb','deb'+entry[1]],['zip','portable/index.html']]){
    const page=await browser.newPage({offline:true,viewport:{width:1120,height:720}});
    page.setDefaultTimeout(7000);
    const url=pathToFileURL(resolve(review,path));
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{
      if(!request.url().startsWith(new URL('.',url).href))errors.push(request.url());
    });
    const click=(s:string)=>page.click(s);
    const capture=async(name:string)=>{
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready.then(()=>new Promise<void>(done=>
        requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
      await page.screenshot({path:resolve(review,`${process.platform}-${format}-${name}.png`)});
    };
    await page.goto(url.href);
    assert.equal(await page.title(),'نَفِّذْ — Naffidh');
    assert.equal(await page.getAttribute('html','lang'),'ar');
    await click('[data-link=examples]');await click('#ok');await click('[data-view=split]');
    await click('#execute');
    assert.equal(await page.innerText('#tree .current'),'START');
    assert.equal(await page.innerText('#source .current'),'BEGIN');
    await capture('ar-start');
    await page.fill('#inputs input','٧');await page.press('#inputs input','Enter');
    await click('#step');await click('#step');
    assert.equal(await page.innerText('#results'),'14');
    assert.equal(await page.innerText('#tree .current'),'END');
    await click('#trace-open');
    assert.equal(await page.locator('#trace-scroll tbody tr').count(),3);
    await page.locator('#trace-scroll button').nth(1).click();
    assert.equal(await page.innerText('#cells .changed .cell-value bdi'),'14');
    assert.equal(await page.innerText('#results'),'');
    await click('#execute');await click('#language');await click('#edit-code');
    await page.fill('#code',(await page.inputValue('#code')).replace('X * 2','X * 3'));
    await click('#apply-code');
    const download=page.waitForEvent('download');
    await click('#save');
    const copy=await download;
    assert.equal(copy.suggestedFilename(),'Double.flow');
    await page.reload();
    assert.equal(await page.getAttribute('html','lang'),'en');
    await page.setInputFiles('#file',await copy.path());
    await page.waitForSelector('.node');await click('[data-view=split]');await click('#execute');
    await page.fill('#inputs input','7');await page.press('#inputs input','Enter');
    await click('#step');await click('#step');
    assert.equal(await page.innerText('#results'),'21');
    assert.equal(await page.innerText('#source .current'),'END');
    await capture('en-end');
    await click('#back');assert.equal(await page.innerText('#results'),'');
    await click('#restart');assert.equal(await page.innerText('#tree .current'),'START');
    await click('#execute');
    await page.waitForSelector('#session[data-state=sessionSaved]');
    await page.reload();
    await click('[data-link=projects]');
    await page.waitForSelector('[data-project-id]');
    assert.match(await page.innerText('#projects-dialog'),/Double/);
    assert.deepEqual(errors,[]);
    console.log(format,'offline Arabic 7 → 14, English edit, save/reopen 7 → 21, Back and Restart passed');
    await page.close();
  }
}finally{await browser.close();}
