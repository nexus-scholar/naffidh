// Run only on the disposable GitHub Actions emulator.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {globSync,mkdirSync,writeFileSync} from 'node:fs';
import {_android} from 'playwright-core';

assert.equal(process.env.GITHUB_ACTIONS,'true');
const pkg='io.github.nexusscholar.naffidhpreview';
const apk=globSync('src-tauri/gen/android/app/build/outputs/apk/**/*-debug.apk');
assert.equal(apk.length,1);
const adb=(...args:string[])=>execFileSync('adb',['-e',...args],{timeout:45000,maxBuffer:10000000});
const shell=(...args:string[])=>adb('shell',...args).toString().trim();
assert.equal(shell('getprop','ro.kernel.qemu'),'1');
mkdirSync('build/qa/android',{recursive:true});
const capture=(name:string)=>writeFileSync(`build/qa/android/${name}.png`,adb('exec-out','screencap','-p'));
const back=()=>shell('input','keyevent','KEYCODE_BACK');
function documentNodes(){
  // ADB shells may have no controlling terminal. Write the hierarchy to a
  // real file and select by accessible text, as picker IDs vary by image.
  const path='/data/local/tmp/naffidh-picker.xml';
  shell('rm','-f',path);
  shell('uiautomator','dump',path);
  const xml=shell('cat',path);
  return xml.match(/<node\b[^>]*>/g)??[];
}
function tapDocumentControl(label:RegExp){
  // The first layout can precede the keyboard opening, moving Save upwards.
  documentNodes();
  const nodes=documentNodes();
  const control=nodes.find(n=>label.test(n)&&n.includes('enabled="true"'));
  const box=control?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  assert(box,`Missing ${label}: ${nodes.map(n=>n.match(/text="([^"]+)"/)?.[1]).filter(Boolean).join(', ')}`);
  console.log('Picker target:',control);
  shell('input','tap',String((Number(box[1])+Number(box[3]))>>1),String((Number(box[2])+Number(box[4]))>>1));
}
console.log(adb('install',apk[0]).toString());
shell('settings','put','secure','show_ime_with_hard_keyboard','1');
console.log(shell('am','start','-W','-n',`${pkg}/.MainActivity`));
const [device]=await _android.devices({omitDriverInstall:true});
try{
  const view=await device.webView({pkg});
  const page=await view.page();
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>console.error(error.message));
  page.on('console',msg=>console.log(msg.text().slice(0,300)));
  await page.waitForSelector('#home');
  assert.equal(await page.getAttribute('html','lang'),'ar');
  console.log('Android WebView',await page.evaluate(()=>navigator.userAgent));
  capture('home');
  await page.click('[data-link=examples]');
  await page.waitForSelector('dialog[open]');
  back();
  await page.waitForSelector('dialog[open]',{state:'hidden'});
  await page.click('[data-link=examples]');await page.click('#ok');
  await page.click('#execute');await page.click('#inputs input');
  shell('input','text','7');
  await page.waitForFunction(()=>document.querySelector<HTMLInputElement>('#inputs input')?.value==='7');
  capture('input');
  shell('input','keyevent','KEYCODE_ENTER');
  await page.waitForSelector('#inputs',{state:'hidden'});
  await page.click('#step');await page.click('#step');
  assert.equal(await page.innerText('#results'),'14');
  capture('result');
  back();
  await page.waitForSelector('#phone-bar:not([hidden])');
  console.log('Arabic startup, system Back, READ(7) and output 14 passed');
  const tool=async(name:string)=>{await page.click('#more');await page.click(`[data-tool="${name}"]`);};
  await tool('language');
  await page.evaluate(()=>{
    const notice=document.querySelector('#notice')!;
    new MutationObserver(()=>{
      if(notice.textContent)notice.setAttribute('data-last-message',notice.textContent);
      console.log('Editor:',notice.textContent);
    }).observe(notice,{childList:true,characterData:true,subtree:true});
  });
  await tool('save');
  const saveButton=/text="save"/i;
  tapDocumentControl(saveButton);
  if(documentNodes().some(n=>saveButton.test(n)&&n.includes('documentsui'))){
    capture('picker');
    tapDocumentControl(saveButton);
  }
  await page.waitForSelector('#notice[data-last-message="File saved and verified."]',{state:'attached'});
  assert.match(shell('ls','/sdcard/Download'),/Double\.flow/);
  console.log('Android document picker, export and read-back passed');
  back();
  await page.waitForSelector('#home:not([hidden])');
  await page.click('[data-link=open]');
  tapDocumentControl(/text="Double\.flow"/i);
  await page.waitForSelector('#execute');
  await page.waitForSelector('#session[data-state=sessionSaved]',{state:'attached'});
  capture('reopened');
  console.log('Android document import and autosave passed');
}catch(error){
  capture('failure');
  console.error('Downloads:',shell('ls','-l','/sdcard/Download'));
  console.error(shell('logcat','-d','-t','250').split('\n').filter(s=>/tauri|chromium|AndroidRuntime|naffidh/i.test(s)).slice(-25).join('\n'));
  throw error;
}finally{await device.close();}
