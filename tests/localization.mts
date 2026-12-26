import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const prefix='/course/tools/studio/';
const types:Record<string,string>={
  'index.html':'text/html; charset=utf-8','studio.css':'text/css','naffidh.js':'text/javascript','naffidh.svg':'image/svg+xml',
  'fonts/Cairo-arabic.woff2':'font/woff2','fonts/Cairo-latin.woff2':'font/woff2',
};
const server=createServer(async(req,res)=>{
  const file=req.url?.slice(prefix.length)||'index.html';
  if(!req.url?.startsWith(prefix)||!Object.hasOwn(types,file)){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':types[file],'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'"});
  res.end(await readFile(`build/web/${file}`));
});
const browser=await launchChromium(chromium);
try{
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();
  assert(address&&typeof address==='object');
  const hosted=`http://127.0.0.1:${address.port}${prefix}`;
  for(const url of [hosted,pathToFileURL('build/web/index.html').href]){
    const offline=url!==hosted;
    const page=await browser.newPage({offline,locale:'en-US',acceptDownloads:true});
    const errors:string[]=[];
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{
      if(!r.url().startsWith(offline?new URL('.',url).href:hosted))errors.push(r.url());
    });
    const click=(selector:string)=>page.click(selector);
    await page.goto(url);
    assert.equal(await page.title(),'نَفِّذْ — Naffidh');
    assert.equal(await page.innerText('.logo'),'نَفِّذْ');
    assert.equal(await page.getAttribute('html','dir'),'rtl');
    await click('#language');
    await page.reload();
    assert.equal(await page.getAttribute('html','lang'),'en');
    assert.equal(await page.title(),'Naffidh — Algorithm Studio');
    assert.equal(await page.innerText('.logo'),'Naffidh');
    assert.equal(await page.getAttribute('html','dir'),'ltr');
    await click('#examples');
    const titles=await page.locator('#fields option').allTextContents();
    assert.equal(titles.length,13);
    assert.doesNotMatch(titles.join(''),/\p{Script=Arabic}/u);
    await click('#ok');
    assert.match(await page.locator('#undo').evaluate(el=>getComputedStyle(el,'::after').content),/Undo/);
    await click('#name');await page.fill('#fields input','MyDouble');await click('#ok');
    const download=async()=>{
      const task=page.waitForEvent('download');await click('#save');
      return readFile(await (await task).path(),'utf8');
    };
    const data=await download();
    await click('#language');
    assert.equal(await page.getAttribute('html','dir'),'rtl');
    assert.equal(await page.getAttribute('#canvas','dir'),'ltr');
    assert.equal(await download(),data);
    await click('#undo');assert.doesNotMatch(await page.innerText('#name'),/MyDouble/);
    await click('#language');await click('#redo');
    assert.match(await page.innerText('#name'),/MyDouble/);
    await click('[data-view=source]');await click('#edit-code');
    const source=await page.inputValue('#code');
    await page.fill('#code','ALGORITHM Demo BEGIN WRITE(Missing); END');
    assert.match(await page.innerText('#code-note'),/Line .*not declared/);
    await page.fill('#code',source);await click('#cancel-code');
    await click('[data-view=diagram]');await click('#execute');
    await page.fill('#inputs input','7');await page.press('#inputs input','Enter');
    await click('#step');await click('#step');
    assert.equal(await page.innerText('#results'),'14');
    assert.match(await page.innerText('#status'),/Execution complete/);
    await click('#execute');
    await page.setViewportSize({width:360,height:800});
    await click('#more');await click('[data-tool=language]');
    assert.equal(await page.getAttribute('html','lang'),'ar');
    assert(await page.isVisible('#phone-bar #execute'));
    await page.waitForSelector('#session[data-state=sessionSaved]',{state:'attached'});
    await page.reload();await click('[data-link=projects]');
    await page.waitForSelector('[data-project-id]');
    assert.match(await page.innerText('#projects-dialog'),/MyDouble/);
    if(!offline){
      // Same host but a distinct entry path must not reveal another list.
      await page.goto(hosted+'index.html');await click('[data-link=projects]');
      await page.waitForSelector('.projects-empty');
      assert.doesNotMatch(await page.innerText('#projects-dialog'),/MyDouble/);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const page=await browser.newPage();
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
  await page.goto(hosted);
  await page.click('#language');
  assert.equal(await page.getAttribute('html','lang'),'en');
  assert(await page.isChecked('#shared-device'));
  await page.click('#shared-device');
  assert(await page.isChecked('#shared-device'));
  assert(await page.isVisible('#notice'));
  console.log('Arabic/English switching, project bytes, undo, execution, restricted storage and course subfolder passed.');
}finally{
  await browser.close();
  server.close();
}
