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
  await tool('save');
  // Match the system picker's actual Save button, independent of screen size.
  const xml=shell('uiautomator','dump','/dev/tty');
  const button=xml.match(/<node [^>]*resource-id="android:id\/button1"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  assert(button,'Save button missing in Android DocumentsUI');
  shell('input','tap',String((+button[1]+ +button[3])>>1),String((+button[2]+ +button[4])>>1));
  await page.getByText('File saved and verified.').waitFor({state:'attached'});
  assert.match(shell('ls','/sdcard/Download'),/Double\.flow/);
  console.log('Android document picker, export and read-back passed');
}catch(error){
  capture('failure');
  console.error(shell('logcat','-d','-t','250').split('\n').filter(s=>/tauri|chromium|AndroidRuntime|naffidh/i.test(s)).slice(-25).join('\n'));
  throw error;
}finally{await device.close();}
