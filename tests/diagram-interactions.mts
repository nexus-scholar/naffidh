import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {encode,type Project} from '../src/editors/workspace.ts';

const fork:Project={name:'Choose',names:[],blocks:[
  {id:'b1',kind:'if',target:'',expression:'TRUE'},
  {id:'b2',kind:'write',target:'',expression:'1',scope:'b1:then'},
  {id:'b3',kind:'write',target:'',expression:'2'},
]};
const browser=await launchChromium(chromium);
try{
  for(const lang of ['ar','en']){
    const page=await browser.newPage({offline:true,viewport:{width:1366,height:900}});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL('build/web/index.html').href);
    const click=(s:string)=>page.click(s);
    const open=async(p:Project)=>{
      await page.setInputFiles('#file',{name:'Edit.flow',mimeType:'application/json',buffer:Buffer.from(encode(p))});
      await page.waitForFunction(name=>document.querySelector('#name')?.textContent===name,p.name);
    };
    if(lang==='en')await click('#language');
    await open(fork);
    const node=(id:string)=>page.locator(`#tree [data-block="${id}"]`);
    const order=()=>page.locator('#tree .node').evaluateAll(els=>els.map(el=>el.getAttribute('data-block')));
    const controls=page.locator('#selection .row button');
    // Recheck the SVG after changes that can move every connection, including
    // reopening the chart after it was hidden and had no measurable size.
    async function aligned(){
      await page.waitForFunction(()=>{
        const tree=document.querySelector('#tree')!.getBoundingClientRect();
        const svg=document.querySelector<SVGSVGElement>('#tree > .wires')!;
        const box=svg.viewBox.baseVal;
        const gaps=document.querySelectorAll('#tree .gap');
        const paths=svg.querySelectorAll('path');
        if(!tree.width||Math.abs(box.width-tree.width)>.1||Math.abs(box.height-tree.height)>.1)return false;
        return [...gaps].every((gap,i)=>{
          const r=gap.getBoundingClientRect(),path=paths[i*2];
          if(!path)return false;
          const a=path.getPointAtLength(0),b=path.getPointAtLength(path.getTotalLength());
          return Math.abs(a.x+tree.left-r.left-r.width/2)<.1&&
            Math.abs(a.y+tree.top-r.top)<.1&&Math.abs(b.y+tree.top-r.bottom)<.1;
        });
      });
    }
    await aligned();
    await page.press('#resize-tools','End');await aligned();
    await click('#plus');await aligned();
    await click('[data-view=source]');await click('[data-view=diagram]');await aligned();
    await click('#scale');await page.dblclick('#resize-tools');await aligned();
    const retained=await node('b3').elementHandle();
    assert(retained);
    const sameNode=async()=>assert(await retained.evaluate(el=>el===document.querySelector('[data-block=b3]')));
    // Reorder the whole IF. A sibling outside it must keep its DOM identity.
    await node('b1').click();await controls.nth(2).click();
    assert.deepEqual(await order(),['b3','b1','b2']);
    assert.equal(await node('b1').getAttribute('aria-pressed'),'true');
    assert(await controls.nth(2).isDisabled());await sameNode();
    await controls.nth(1).click();await controls.nth(3).click();
    assert.equal(await page.locator('.fork').count(),2);
    assert.equal(new Set(await order()).size,5);
    await controls.last().click();
    assert.deepEqual(await order(),['b1','b2','b3']);await sameNode();
    const otherwise=page.locator('[data-scope="b1:else"] > .gap').first();
    await node('b1').dragTo(otherwise);
    assert(await page.isVisible('#status.warning'));
    assert.deepEqual(await order(),['b1','b2','b3']);
    await node('b3').dragTo(otherwise);
    assert.equal(await node('b3').evaluate(el=>el.parentElement?.dataset.scope),'b1:else');
    assert.equal(await page.locator('.gap.over').count(),0);
    await click('#undo');
    assert.equal(await node('b3').evaluate(el=>el.parentElement?.id),'tree');
    await click('#redo');await click('#undo');
    await node('b2').dblclick();await page.fill('#expression','4');await click('#ok');
    assert.equal(await node('b2').innerText(),'WRITE(4)');
    assert(await node('b2').evaluate(el=>el===document.activeElement));
    await click('[data-view=split]');
    await click('#execute');
    await page.waitForSelector('.wires .head',{state:'attached'});
    const wire=await page.locator('.wires path').first().elementHandle();
    assert(wire);
    await click('#step');
    assert.equal(await page.getAttribute('.lane.taken','data-scope'),'b1:then');
    assert(await page.locator('.wires .lit').count()>0);
    assert.equal(await node('b1').getAttribute('aria-current'),'step');
    assert.equal(await page.getAttribute('#source .current','data-index'),'0');
    assert.equal(await page.locator('.gap button').count(),0);
    await click('#step');assert.equal(await page.innerText('#results'),'4');
    await click('#back');await click('#back');
    assert.equal(await page.locator('.taken,.wires .lit,.node.current').count(),0);
    assert(await wire.evaluate(el=>el===document.querySelector('.wires path')));
    await click('#execute');
    // A runtime fault belongs to the same block as the printed line. Back
    // clears both markers; leaving a fault selects the instruction to repair.
    await node('b2').dblclick();await page.fill('#expression','1 DIV 0');await click('#ok');
    await click('#execute');await click('#step');await click('#step');
    assert.equal(await page.locator('[data-index="1"].problem').count(),2);
    assert.equal(await node('b2').getAttribute('aria-invalid'),'true');
    await click('#back');assert.equal(await page.locator('.problem').count(),0);
    await click('#step');await click('#execute');
    assert.equal(await page.locator('[data-index="1"].selected').count(),2);
    assert.equal(await page.locator('.problem').count(),0);
    await click('[data-view=diagram]');
    await click('#fit');
    await page.setViewportSize({width:360,height:480});
    await page.waitForSelector('#resume-edit:visible');
    await aligned();
    await click('#resume-edit');
    assert.equal(await page.innerText('#scale'),'100%');
    assert(await page.isVisible('.gap button'));
    await click('#fit');await node('b1').click();
    assert.equal(await page.innerText('#scale'),'100%');
    assert(await page.isVisible('#selection h2 button'));
    await click('#selection h2 button');
    assert.equal(await page.locator('.node.selected').count(),0);
    await aligned();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(lang,'Diagram group moves, copy/delete, drop scopes, identity, rewind, faults and Fit passed.');
  }
}finally{await browser.close();}
