import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

const browser=await launchChromium(chromium);
const url=pathToFileURL('build/web/index.html').href;
try{
  for(const lang of ['ar','en']){
    const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1120,height:720}});
    const page=await context.newPage(),errors:string[]=[];
    page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    if(lang==='en')await page.click('#language');
    const saved=()=>page.waitForFunction(()=>document.querySelector('#session')?.getAttribute('data-state')==='sessionSaved');
    const create=async()=>{
      await page.click('#new');await page.click('#ok');
      await page.waitForSelector('#editor');
      await page.waitForFunction(()=>document.querySelector('#name')?.textContent?.includes('MyAlgorithm'));
    };
    const rename=async(name:string)=>{
      await page.click('#name');await page.fill('#fields input',name);await page.click('#ok');
    };
    const openProjects=async()=>{
      await page.click('#session');await page.waitForSelector('#projects-dialog');
    };
    const rows=()=>page.locator('#projects-dialog [data-project-id]');
    const rowFor=(name:string)=>rows().filter({hasText:name});
    const closeProjects=async()=>{
      await page.click('#projects-close');await page.waitForSelector('#projects-dialog',{state:'hidden'});
    };

    assert.equal(await page.isChecked('#shared-device'),false);
    await create();
    await rename('ProjectOne');
    await page.click('[data-view=split]');await page.click('#edit-code');
    const code=page.locator('#code');
    await code.fill('ALGORITHM ProjectOne\nBEGIN\n  WRITE(1);\nEND');
    await page.click('#apply-code');await saved();
    await page.click('#new');await page.click('#ok');
    await page.waitForFunction(()=>document.querySelector('#name')?.textContent?.includes('MyAlgorithm'));
    await rename('ProjectTwo');
    await openProjects();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===2);
    assert.equal(await rows().count(),2);
    const first=rowFor('ProjectOne');
    const second=rowFor('ProjectTwo');
    const firstId=await first.getAttribute('data-project-id');
    const secondId=await second.getAttribute('data-project-id');
    assert(firstId&&secondId&&firstId!==secondId);
    assert.equal(await first.locator('[data-open-project]').getAttribute('data-open-project'),firstId);
    assert.equal(await first.locator('[data-delete-project]').getAttribute('data-delete-project'),firstId);
    assert(await first.locator('[data-open-project]').isEnabled());
    assert(await second.locator('[data-open-project]').isDisabled());
    await first.locator('[data-open-project]').click();
    await page.waitForSelector('#projects-dialog',{state:'hidden'});
    assert.match(await page.innerText('#name'),/ProjectOne/);
    await openProjects();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===2);
    assert.equal(await rows().count(),2);
    await closeProjects();

    await page.click('#edit-code');await code.fill('ALGORITHM ProjectOne\nBEGIN\n  WRITE(1);\n  Unknown := 2;\nEND');
    await saved();
    await page.reload();await page.waitForSelector('#home');
    assert.doesNotMatch(await page.locator('#home').innerText(),/ProjectOne|ProjectTwo/);
    await openProjects();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===2);
    assert.equal(await rows().count(),2);
    await rowFor('ProjectOne').locator('[data-open-project]').click();
    await page.waitForSelector('#editor');await page.waitForSelector('#code');
    assert.match(await code.inputValue(),/Unknown := 2/);
    assert(await page.isDisabled('#apply-code'));
    await code.fill('ALGORITHM ProjectOne\nBEGIN\n  WRITE(3);\nEND');
    await page.click('#apply-code');await saved();
    assert(await page.isHidden('#check-copy'));
    assert.doesNotMatch(await page.innerText('#name'),/•/);
    const download=page.waitForEvent('download');await page.click('#save');
    assert.equal((await download).suggestedFilename(),'ProjectOne.flow');
    assert(await page.isHidden('#check-copy'));

    let confirms=0;
    page.once('dialog',async d=>{confirms++;await d.dismiss();});
    await openProjects();
    await rowFor('ProjectTwo').locator('[data-delete-project]').click();
    assert.equal(confirms,1);assert.equal(await rows().count(),2);
    page.once('dialog',async d=>{confirms++;await d.accept();});
    await rowFor('ProjectTwo').locator('[data-delete-project]').click();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===1);
    assert.equal(confirms,2);
    await page.click('#projects-home');await page.waitForSelector('#home');
    await page.check('#shared-device');
    assert(await page.isChecked('#shared-device'));
    await create();await rename('SharedOnly');
    await page.click('[data-view=split]');await page.click('#edit-code');await code.fill('ALGORITHM SharedOnly\nBEGIN\n  WRITE(2);\nEND');
    await page.click('#apply-code');
    assert.notEqual(await page.locator('#session').getAttribute('data-state'),'sessionSaved');
    const leaving=page.waitForEvent('dialog');
    await page.evaluate(()=>{setTimeout(()=>location.reload(),0);});
    const prompt=await leaving;assert.equal(prompt.type(),'beforeunload');await prompt.dismiss();
    await page.reload();await page.waitForSelector('#home');
    assert(await page.isChecked('#shared-device'));
    await openProjects();
    assert(await page.isHidden('#advanced-recovery'));
    assert.equal(await rows().count(),0);
    await closeProjects();await page.uncheck('#shared-device');
    await openProjects();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===1);
    assert.equal(await rows().count(),1);
    await closeProjects();

    await page.setViewportSize({width:360,height:800});await page.reload();await page.waitForSelector('#home');
    await openProjects();
    await page.waitForFunction(()=>document.querySelectorAll('#projects-dialog [data-project-id]').length===1);
    assert.equal(await rows().count(),1);
    await rowFor('ProjectOne').locator('[data-open-project]').click();
    await page.waitForSelector('#editor');
    assert.match(await page.innerText('#tree'),/WRITE\(3\)/);
    await page.click('#more');await page.click('[data-tool=session]');
    await page.waitForSelector('[data-project-id]');await page.click('#projects-home');
    await page.waitForSelector('#home');
    // Identical names are independent projects; one student's second "New"
    // must never replace the first project just because the names match.
    await page.setViewportSize({width:1120,height:720});
    await create();await rename('ProjectOne');await saved();
    await openProjects();await rowFor('ProjectOne').nth(1).waitFor();
    assert.equal(await rowFor('ProjectOne').count(),2);
    await closeProjects();
    // Simulate local storage filling up after a successful save.
    await page.evaluate(()=>{
      IDBObjectStore.prototype.put=function(){throw new DOMException('Full','QuotaExceededError');};
    });
    await rename('Unsaved');await page.waitForSelector('#storage-warning');
    assert.equal(await page.getAttribute('#session','data-state'),'sessionWarning');
    assert.match(await page.innerText('#name'),/•/);
    const fallback=page.waitForEvent('download');await page.click('#save');
    assert.equal((await fallback).suggestedFilename(),'Unsaved.flow');
    assert(await page.isVisible('#check-copy'));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(lang,'personal projects, drafts, export, deletion, shared-device privacy and phone Home passed');
  }
}finally{await browser.close();}
