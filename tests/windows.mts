// Optional Windows-only smoke test. Only the test process gets a debugging port
// (loopback, OS-assigned) and a disposable WebView2 data directory.
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,type Browser} from 'playwright-core';

const exe=resolve(process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'src-tauri/target/release/naffidh.exe');
const profile=await mkdtemp(resolve('build','test-webview-'));
const child=spawn(exe,[],{env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-address=127.0.0.1 --remote-debugging-port=0'}});
let browser:Browser|undefined;
try{
  const start=Date.now();
  let port='';
  while(!port){
    assert.equal(child.exitCode,null,`App exited: ${child.exitCode}`);
    assert(Date.now()-start<20000,'No WebView2 debug endpoint');
    port=(await readFile(resolve(profile,'EBWebView/DevToolsActivePort'),'utf8').catch(()=>'')).split(/\s/)[0];
    if(!port)await delay(150);
  }
  browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:10000});
  const context=browser.contexts()[0];
  const page=context.pages()[0]??await context.waitForEvent('page',{timeout:10000});
  page.setDefaultTimeout(8000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
  await page.waitForSelector('#language');
  assert.match(page.url(),/^https?:\/\/tauri\.localhost/);
  assert.equal(await page.getAttribute('html','dir'),'rtl');
  assert.equal(await page.innerText('.logo'),'نَفِّذْ');
  await page.click('#language');
  await page.reload();
  await page.click('#examples');await page.click('#ok');
  assert.equal(await page.getAttribute('html','lang'),'en');
  assert.equal(await page.innerText('.logo'),'Naffidh');
  await page.click('#execute');
  await page.fill('#inputs input','7');await page.press('#inputs input','Enter');
  await page.click('#step');await page.click('#step');
  assert.equal(await page.innerText('#results'),'14');
  await page.click('#trace-open');
  assert.equal(await page.locator('#trace-scroll tbody tr').count(),3);
  await page.locator('#trace-scroll button').nth(1).click();
  assert.equal(await page.innerText('#cells .changed .cell-value bdi'),'14');
  assert.equal(await page.innerText('#results'),'');
  await page.click('#step');
  assert.equal(await page.innerText('#results'),'14');
  await page.click('#execute');
  await page.click('[data-view=source]');await page.click('#edit-code');
  const original=await page.inputValue('#code');
  assert.match(original,/X \* 2/);
  await page.fill('#code',original.replace('X * 2','X * 3'));
  await page.click('#apply-code');
  await page.waitForSelector('#session[data-state=sessionSaved]');
  await page.reload();
  await page.click('[data-link=projects]');await page.waitForSelector('[data-project-id]');
  assert.match(await page.innerText('#projects-dialog'),/Double/);
  await page.click('[data-open-project]');
  await page.waitForSelector('#name');
  assert.equal(await page.innerText('#name'),'Double');
  assert.match(await page.innerText('#source'),/X \* 3/);
  console.log('Autosaved edit restored from My Projects after reload.');
  if(process.argv.includes('--dialogs')){
    const file=resolve(profile,'native-roundtrip.flow');
    async function selectFile(button:string){
      console.log('Testing',button);
      await Promise.all([
        page.click(button),
        promisify(execFile)('powershell.exe',['-NoProfile','-File',resolve('tests/file-dialog.ps1'),
          '-AppProcess',String(child.pid),'-FilePath',file],{timeout:20000}),
      ]).catch(async error=>{
        console.error('Editor notice:',await page.textContent('#notice'),errors);
        throw error;
      });
    }
    await selectFile('#save');
    await page.waitForFunction(()=>document.querySelector('#notice')?.textContent==='File saved and verified.');
    assert.equal(JSON.parse(await readFile(file,'utf8')).project.name,'Double');
    await page.click('#new');await page.click('#ok');
    await page.waitForSelector('#session[data-state=sessionSaved]');
    assert.equal(await page.innerText('#name'),'MyAlgorithm');
    await selectFile('#open');
    await page.waitForFunction(()=>document.querySelector('#name')?.textContent==='Double');
    await page.click('#execute');
    await page.fill('#inputs input','7');await page.press('#inputs input','Enter');
    await page.click('#step');await page.click('#step');
    assert.equal(await page.innerText('#results'),'21');
    console.log('Native Save, verification, Open and edited execution 7 → 21 passed.');
  }
  assert.deepEqual(errors,[]);
  console.log('Native WebView2: Arabic default, English persistence, 7 → 14 and local recovery write passed.');
}finally{
  await browser?.close();
  child.kill();
  await rm(profile,{recursive:true,force:true,maxRetries:12,retryDelay:200});
}
