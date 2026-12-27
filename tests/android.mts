// Exercise the packaged mobile frontend offline with a simulated Tauri bridge.
// Android's actual document providers and keyboard still need device testing.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';

declare global {
  interface Window {
    NaffidhDocuments:{onmessage:(event:MessageEvent<string>)=>void;postMessage:(message:string)=>void};
    testPhone:{
      back:()=>void;exit:boolean;cancel:boolean;corrupt:boolean;
      name:string;data:string;opened:number;closed:number;offset:number;
    };
  }
}
const browser=await launchChromium(chromium);
try{
  const page=await browser.newPage({offline:true,hasTouch:true,isMobile:true,viewport:{width:360,height:800}});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.addInitScript(()=>{
    const uri='content://com.android.providers.downloads.documents/document/814';
    const phone:Window['testPhone']=window.testPhone={
      back:()=>{throw Error('Missing Back listener');},exit:false,cancel:false,corrupt:false,
      name:'',data:sessionStorage.getItem('copy')??'',opened:0,closed:0,offset:0,
    };
    Object.assign(window,{NaffidhDocuments:{
      postMessage(message:string){if(message!=='ready')throw Error('Unexpected message');},
    },__TAURI_INTERNALS__:{
      transformCallback:()=>1,
      async invoke(command:string,args:Record<string,any>,options?:{headers:{path:string}}){
        switch(command){
          case 'plugin:app|register_listener':
            if(args.event!=='back-button')throw Error(args.event);
            phone.back=()=>args.handler.onmessage({canGoBack:false});
            return;
          case 'plugin:app|exit':phone.exit=true;return;
          case 'plugin:app|remove_listener':return;
          case 'plugin:dialog|save':
            if(args.options.filters[0].extensions[0]!=='application/vnd.nexusscholar.naffidh+json')throw Error('Unexpected MIME type');
            phone.name=args.options.defaultPath;
            return phone.cancel?null:uri;
          case 'plugin:dialog|open':return phone.cancel?null:uri;
          case 'plugin:fs|write_text_file':
            if(decodeURIComponent(options!.headers.path)!==uri)throw Error('Wrong export URI');
            phone.data=new TextDecoder().decode(args as Uint8Array)+(phone.corrupt?'!':'');
            sessionStorage.setItem('copy',phone.data);
            return;
          case 'plugin:fs|open':
            if(args.path!==uri)throw Error('Wrong import URI');
            phone.offset=0;
            return ++phone.opened;
          case 'plugin:fs|read':{
            // Short reads, including a final EOF, with Tauri's big-endian size.
            const chunk=new TextEncoder().encode(phone.data).slice(phone.offset,phone.offset+Math.min(args.len,8192));
            phone.offset+=chunk.length;
            const result=new Uint8Array(chunk.length+8);
            result.set(chunk);
            new DataView(result.buffer).setBigUint64(chunk.length,BigInt(chunk.length));
            return result.buffer;
          }
          case 'plugin:resources|close':phone.closed++;return;
          default:throw Error(command);
        }
      },
    }});
  });
  const back=()=>page.evaluate(()=>window.testPhone.back());
  const tap=(selector:string)=>page.tap(selector);
  const tool=async(name:string)=>{await tap('#more');await tap(`[data-tool="${name}"]`);};
  await page.goto(pathToFileURL(resolve('build/android/index.html')).href);
  assert.equal(await page.getAttribute('html','lang'),'ar');
  await tap('[data-link=examples]');
  await back();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await tap('#language');
  await tap('[data-link=examples]');await tap('#ok');
  await page.evaluate(()=>{window.testPhone.cancel=true;});
  await tool('save');
  assert.equal(await page.evaluate(()=>window.testPhone.name),'Double.flow');
  assert.equal(await page.evaluate(()=>window.testPhone.opened),0);
  await page.evaluate(()=>{window.testPhone.cancel=false;window.testPhone.corrupt=true;});
  await tool('save');
  await page.getByText('Could not save or verify',{exact:false}).waitFor({state:'attached'});
  await page.evaluate(()=>{window.testPhone.corrupt=false;});
  await tool('save');
  await page.getByText('File saved and verified.').waitFor({state:'attached'});
  assert.deepEqual(await page.evaluate(()=>[window.testPhone.opened,window.testPhone.closed]),[2,2]);
  await back();await page.waitForSelector('#home:not([hidden])');
  await tap('[data-link=open]');await page.waitForSelector('#execute');
  await tap('#execute');
  await page.fill('#inputs input','٧');await page.press('#inputs input','Enter');
  await tap('#step');await tap('#step');
  assert.equal(await page.innerText('#results'),'14');
  await back();
  await page.waitForSelector('#phone-bar:not([hidden])');
  await page.waitForSelector('#session[data-state=sessionSaved]',{state:'attached'});
  await back();await page.waitForSelector('#home:not([hidden])');
  await page.evaluate(()=>{window.testPhone.data=' '.repeat(600000);});
  const alert=page.waitForEvent('dialog');
  const opening=tap('[data-link=open]');
  const error=await alert;
  assert.match(error.message(),/Cannot open/);
  await error.accept();await opening;
  assert.deepEqual(await page.evaluate(()=>[window.testPhone.offset,window.testPhone.closed]),[500001,1]);
  await tap('[data-link=projects]');await tap('[data-open-project]');
  await tap('[data-view=source]');await tap('#edit-code');
  const draft=(await page.inputValue('#code')).replace('X * 2','X *');
  assert.match(draft,/X \*;/);
  await page.fill('#code',draft);
  await page.waitForSelector('#session[data-state=sessionSaved]',{state:'attached'});
  await back();await page.waitForSelector('#home:not([hidden])');
  await tap('[data-link=projects]');await tap('[data-open-project]');
  await page.waitForSelector('#code');
  assert.equal(await page.inputValue('#code'),draft);
  const external=()=>page.evaluate(()=>window.NaffidhDocuments.onmessage(
    new MessageEvent('message',{data:'content://com.android.providers.downloads.documents/document/814'})));
  const refusal=page.waitForEvent('dialog');
  const busy=external();
  const warning=await refusal;
  assert.match(warning.message(),/Save your work/);
  await warning.accept();await busy;
  assert.equal(await page.inputValue('#code'),draft);
  await back();await page.waitForSelector('#home:not([hidden])');
  page.once('dialog',dialog=>dialog.dismiss());
  await external();
  assert.equal(await page.evaluate(()=>window.testPhone.opened),0);
  page.once('dialog',dialog=>dialog.accept());
  await external();
  await page.waitForSelector('#execute');
  assert.equal(await page.evaluate(()=>window.testPhone.closed),1);
  await page.waitForSelector('#session[data-state=sessionSaved]',{state:'attached'});
  await back();await page.waitForSelector('#home:not([hidden])');
  await tap('#shared-device');
  await tap('[data-link=new]');await tap('#ok');
  const confirm=page.waitForEvent('dialog');
  const leaving=back();
  const discard=await confirm;
  assert.match(discard.message(),/Discard unsaved changes/);
  await discard.dismiss();await leaving;
  assert(await page.isVisible('#execute'));
  page.once('dialog',dialog=>dialog.accept());
  await back();await page.waitForSelector('#home:not([hidden])');
  await back();
  assert.equal(await page.evaluate(()=>window.testPhone.exit),true);
  assert.deepEqual(errors,[]);
  console.log('Android frontend: Back, cancellation, verified document round trip, execution, import limit, drafts and shared-device protection passed.');
}finally{await browser.close();}
