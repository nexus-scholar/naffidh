import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {encode} from '../src/editors/workspace.ts';
import type {Block} from '../src/editors/structure.ts';

const blocks:Block[]=[
  {id:'b1',kind:'read',target:'X',expression:''},
  {id:'b2',kind:'while',target:'',expression:'X > 0'},
  {id:'b3',kind:'if',target:'',expression:'X MOD 2 = 0',scope:'b2:body'},
  {id:'b4',kind:'write',target:'',expression:'X',scope:'b3:then'},
  {id:'b5',kind:'assign',target:'X',expression:'X - 1',scope:'b2:body'},
  {id:'b6',kind:'write',target:'',expression:'X'},
];
const browser=await launchChromium(chromium);
try{
  for(const [width,height] of [[1366,768],[360,800],[844,390]]){
    const page=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width<900});
    page.setDefaultTimeout(4000);
    await page.goto(pathToFileURL(resolve('content/studio.html')).href);
    await page.setInputFiles('#file',{name:'Scan.flow',mimeType:'application/json',
      buffer:Buffer.from(encode({name:'Scan',names:['X'],blocks}))});
    await page.waitForSelector('.wires path',{state:'attached'});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const shot=async(stage:string)=>{
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      if(process.argv.includes('--preview'))await page.screenshot({path:`build/qa/latest/scan-${stage}-${width}.png`});
    };
    await shot('edit');
    if(width===360){
      const touch=await page.context().newCDPSession(page);
      const anchor=()=>page.locator('#scroll').evaluate(area=>
        (area.scrollTop+320-area.getBoundingClientRect().top)/area.scrollHeight);
      const before=await anchor();
      for(const radius of [40,50,60,80]){
        await touch.send('Input.dispatchTouchEvent',{type:radius===40?'touchStart':'touchMove',
          touchPoints:[{x:180-radius,y:320,id:1},{x:180+radius,y:320,id:2}]});
      }
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal(await page.innerText('#scale'),'180%');
      assert(Math.abs(await anchor()-before)<.005,'pinch shifted the point under the fingers');
      assert(await page.isHidden('dialog[open]'));
      await page.tap('#scale');
    }
    const size=width<900?44:34;
    for(const zoom of ['#minus','#scale']){
      await page.click(zoom);
      assert(await page.locator('.gap button').evaluateAll((buttons,min)=>buttons.length>0&&buttons.every(button=>{
        const r=button.getBoundingClientRect(),slot=button.parentElement!.getBoundingClientRect();
        return r.width>=min&&r.height>=min&&r.left>slot.x+slot.width/2+4;
      }),size));
    }
    await page.click('#fit');await shot('fit');
    await page.click('#fit');
    const measurements=await page.locator('#scroll').evaluate(el=>[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
    assert(measurements.every(n=>n<=2),`${width}: Fit overflow ${measurements}`);
    assert(await page.locator('.wires .head').count()>=12);
    if(await page.isVisible('#resume-edit'))await page.click('#resume-edit');
    await page.locator('.gap button').first().click();
    await shot('insert');
    assert.equal(await page.locator('[data-insert]').count(),6);
    await page.click('[data-insert=assign]');
    await page.fill('#expression','X + 1');
    await shot('assign');
    assert(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await page.keyboard.press('Escape');
    await page.close();
    console.log(`Studio geometry passed ${width}`);
  }
}finally{await browser.close();}
