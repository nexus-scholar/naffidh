import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {compile,decode,run,frame} from '../src/engine.ts';

const project=decode(await readFile('build/site/Double.flow','utf8'));
assert(project);
const result=compile(project,'en');
assert(result.ok);
const trace=run(result.program,[7]);
assert.deepEqual(frame(result.program,trace,3).output,[14]);

const browser=await launchChromium(chromium);
const server=spawn(process.execPath,['site/preview.mjs'],{env:{...process.env,SITE_PORT:'0'}});
try{
  const base=String((await once(server.stdout,'data'))[0]).trim();
  const errors:string[]=[];
  const links=new Set<string>();
  for(const lang of ['ar','en']){
    const home=base+(lang==='en'?'en/':'');
    const page=await browser.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',response=>{if(!response.ok())errors.push(response.url());});
    for(const section of ['','guide/','developers/']){
      await page.goto(home+section);
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.getAttribute('html','lang'),lang);
      for(const href of await page.evaluate(()=>Array.from(document.links,a=>a.href)))links.add(href);
      for(const width of [320,390,768,900,1080,1440]){
        await page.setViewportSize({width,height:850});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${lang} ${section} ${width}`);
      }
      if(section==='developers/'){
        const examples=(await page.locator('pre code').allTextContents()).filter(x=>x.startsWith('import ')).join('\n');
        const log=execFileSync(process.execPath,['--input-type=module'],{input:examples,encoding:'utf8'});
        assert.match(log,/done 1000/);
        assert.match(log,/WRITE\(Y\)/);
      }else{
        const click=(move:string)=>page.locator(`[data-move=${move}]`).click();
        await click('reset');
        for(let i=0;i<3;i++)await click('next');
        assert.equal(await page.textContent('[data-value="2"]'),'14');
        await click('prev');
        assert.equal(await page.textContent('[data-value="1"]'),'14');
        assert.equal(await page.textContent('[data-value="2"]'),'');
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(home);
    await page.click('.toggle');
    await page.click('nav a[href$="#downloads"]');
    assert.equal(page.url(),home+'#downloads');
    assert.equal(await page.locator('.downloads a').count(),4);
    await page.click('.language');
    assert.equal(page.url(),base+(lang==='ar'?'en/':'')+'#downloads');
    await page.click('.language');
    await page.click('[data-studio]');
    await page.waitForSelector('#home:not([hidden])');
    assert.equal(page.url(),base+'studio/');
    assert.equal(await page.getAttribute('html','lang'),lang);
    await page.close();
  }
  for(const href of links){
    if(href.startsWith('https://github.com/nexus-scholar/naffidh'))continue;
    assert(href.startsWith(base),href);
    const response=await fetch(href);
    assert(response.ok,href);
    const id=new URL(href).hash.slice(1);
    if(id)assert((await response.text()).includes(`id="${id}"`),href);
    else await response.body?.cancel();
  }
  assert.deepEqual(errors,[]);
  console.log('Pages: both languages, six widths, links, demo, .flow, developer snippets and hosted editor passed.');
}finally{
  server.kill();
  await browser.close();
}
