import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,type Page,type BrowserContext} from 'playwright-core';

const url=pathToFileURL(resolve(process.env.FLOW_TEST_PAGE??'content/studio.html')).href;
const profile=await mkdtemp(resolve('build','recovery-profile-'));
const errors:string[]=[];
async function start(){
  const options={offline:true,acceptDownloads:true,viewport:{width:1366,height:768}};
  const channel=process.env.STUDIO_BROWSER;
  try{return await chromium.launchPersistentContext(profile,{...options,channel:channel||'chrome'});}
  catch(e){if(channel)throw e;return chromium.launchPersistentContext(profile,options);}
}
let context:BrowserContext|undefined;
async function fresh(){
  const page=await context!.newPage();
  page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  assert(await page.isVisible('#home'));
  assert(await page.isHidden('#editor'));
  assert.doesNotMatch(await page.innerText('body'),/Secret|Disposable|Prior/);
  return page;
}
async function confirm(page:Page,selector:string,answers:boolean[]){
  const seen:string[]=[];
  const handler=async(d:import('playwright-core').Dialog)=>{
    seen.push(d.type());
    if(answers[seen.length-1])await d.accept();else await d.dismiss();
  };
  page.on('dialog',handler);await page.click(selector);page.off('dialog',handler);
  assert.deepEqual(seen,answers.map(()=>'confirm'));
}
async function rename(page:Page,name:string){
  await page.click('#name');await page.fill('#fields input',name);await page.click('#ok');
}
async function lookup(page:Page,key:string){
  await advanced(page);await page.fill('#restore-key',key);await page.click('#lookup');
}
async function saved(page:Page){
  await page.waitForSelector('#session[data-state=sessionSaved]');
  assert.match(await page.innerText('.save-state'),/✓/);
}
async function advanced(page:Page){
  await page.click('#session');await page.click('#advanced-recovery');
}
async function recoveryCode(page:Page){
  await saved(page);await advanced(page);
  const key=await page.innerText('#session-key');assert.match(key,/^\d{12}$/);
  await page.click('#session-close');return key;
}
async function verify(page:Page,path:string,ok:boolean){
  await page.setInputFiles('#verify',path);
  await page.waitForFunction(ok=>document.querySelector('#verification')!.textContent!.includes(ok?'مُطَابَقَةِ':'يُطَابِقُ'),ok);
}
try{
  context=await start();
  let p=await fresh();
  await p.click('#examples');await p.click('#ok');await rename(p,'Prior');
  const key=await recoveryCode(p);
  await rename(p,'Secret');await saved(p);
  await p.click('[data-view=split]');await p.click('#edit-code');
  const valid='ALGORITHM Secret\nBEGIN\n  WRITE(12345);\nEND';
  const raw=valid.replace('12345','Unknown + ');
  await p.fill('#code',valid);await p.fill('#code',raw);await saved(p);
  assert(await p.isDisabled('#apply-code'));
  await context.close();
  context=await start();p=await fresh();
  await lookup(p,key);await p.waitForSelector('#copies');
  assert.equal(await p.locator('#snapshot option').count(),3);
  assert(await p.isHidden('#editor'));
  await p.click('#restore');await p.waitForSelector('#code');
  assert.equal(await p.inputValue('#code'),raw);
  assert.match(await p.innerText('#tree'),/12345/);
  assert(await p.isDisabled('#apply-code'));
  const other=await fresh();await lookup(other,key);
  await other.selectOption('#snapshot','2');await other.click('#restore');await other.waitForSelector('#editor');
  assert.match(await other.innerText('#name'),/Prior/);
  await confirm(p,'#cancel-code',[true]);await saved(p);
  assert.match(await p.innerText('#name'),/Secret/);
  assert.match(await p.innerText('#tree'),/READ/);
  console.log('Persistent file:// restart: neutral home, unfinished text, last valid preview, committed and older diagrams passed');

  const download=p.waitForEvent('download');await p.click('#save');
  const old=await (await download).path();
  await rename(p,'Disposable');await saved(p);
  await advanced(p);await verify(p,old,false);
  await confirm(p,'#end-session',[false]);assert(await p.isVisible('#sessions'));
  const copy=p.waitForEvent('download');await p.click('#export-copy');
  await verify(p,await (await copy).path(),true);
  assert.equal(await p.innerText('#name'),'Disposable');
  await confirm(p,'#end-session',[false]);assert(await p.isVisible('#sessions'));
  await confirm(p,'#end-session',[true]);await p.waitForSelector('#home');
  await rename(other,'Changed');await other.waitForSelector('#storage-warning');
  await lookup(p,key);await p.waitForSelector('#session-error:not(:empty)');
  assert(await p.isHidden('#copies'));
  assert.equal(await p.evaluate(async()=>{
    const request=indexedDB.open('flow-algo-recovery');
    return new Promise<number>(resolve=>{request.onsuccess=()=>{
      const count=request.result.transaction('sessions').objectStore('sessions').count();
      count.onsuccess=()=>resolve(count.result);
    };});
  }),0);
  console.log('Wrong file, discard cancellation, exact verification, confirmed cleanup and stale-tab protection passed');
  await other.close();await p.close();

  p=await fresh();
  await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new Error('Unavailable');}}));
  await p.reload();await p.waitForSelector('#storage-warning');
  await p.click('#examples');await p.click('#ok');await rename(p,'Disposable');
  const exportOnly=p.waitForEvent('download');await p.click('#save');
  assert.equal(await (await exportOnly).failure(),null);
  await p.click('#check-copy');await p.waitForSelector('#session-error:not(:empty)');
  assert(await p.isVisible('#verify:focus'));
  await p.click('#session-close');
  assert.match(await p.innerText('#name'),/•/);
  await p.click('#new');await confirm(p,'#ok',[false]);
  assert.match(await p.innerText('#name'),/Disposable/);
  const leave=p.waitForEvent('dialog');
  await p.evaluate(()=>{setTimeout(()=>location.reload(),0);});
  const prompt=await leave;assert.equal(prompt.type(),'beforeunload');await prompt.dismiss();
  assert.match(await p.innerText('#name'),/Disposable/);
  assert.deepEqual(errors,[]);
  console.log('Unavailable storage warning, manual export, rejected replacement and cancelled navigation passed');
  await p.close();

  p=await fresh();
  await p.click('#examples');await p.click('#ok');await rename(p,'Prior');
  const second=await recoveryCode(p);
  await rename(p,'Secret');await saved(p);
  await p.evaluate(async code=>{
    const req=indexedDB.open('flow-algo-recovery');
    await new Promise<void>((resolve,reject)=>{
      req.onsuccess=()=>{
        const tx=req.result.transaction('sessions','readwrite'),store=tx.objectStore('sessions');
        const id=location.pathname+':'+code,read=store.get(id);
        read.onsuccess=()=>{
          const data=read.result;
          // A code-only record from before My Projects must remain unlisted.
          delete data.listed;
          data.copies[0].diagram='broken';store.put(data,id);
        };
        tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
      };
    });
  },second);
  await p.close();
  p=await fresh();
  await p.click('[data-link=projects]');await p.waitForSelector('.projects-empty');
  assert.doesNotMatch(await p.innerText('#projects-dialog'),/Secret|Prior/);
  await p.click('#projects-close');
  await lookup(p,second);await p.waitForSelector('#copies');
  assert(await p.isVisible('#session-error:not(:empty)'));
  await p.click('#restore');await p.waitForSelector('#editor');
  assert.match(await p.innerText('#name'),/Prior/);
  await p.evaluate(()=>{
    const remove=IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete=function(){
      IDBObjectStore.prototype.delete=remove;
      throw new Error('Simulated cleanup failure');
    };
  });
  await advanced(p);await confirm(p,'#end-session',[true,true]);
  await p.waitForSelector('#session-error:not(:empty)');
  assert(await p.isVisible('#sessions'));assert.match(await p.innerText('#name'),/Prior/);
  await confirm(p,'#end-session',[true,true]);await p.waitForSelector('#home');
  assert.deepEqual(errors,[]);
  console.log('Corrupt latest snapshot fallback, cleanup failure and explicit retry passed');
}finally{
  await context?.close();
  await rm(profile,{recursive:true,force:true,maxRetries:4});
}
