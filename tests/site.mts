import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'fflate';
import {chromium} from 'playwright-core';
import {launchChromium} from '../infrastructure/tests/browser-harness.mts';
import {compile,decode,run,frame} from '../src/engine.ts';

const project=decode(await readFile('build/site/Double.flow','utf8'));
assert(project);
const result=compile(project,'en');
assert(result.ok);
const trace=run(result.program,[7]);
assert.deepEqual(frame(result.program,trace,3).output,[14]);

const kit=unzipSync(await readFile('build/site/naffidh-engine.zip'));
const dir=await mkdtemp('build/starter-');
try{
  for(const [file,data] of Object.entries(kit)){
    assert.match(file,/^[\w.-]+$/);
    await writeFile(`${dir}/${file}`,data);
  }
  for(const file of ['Double.flow','engine.js','LICENSE.txt']){
    assert((await readFile(`build/site/${file}`)).equals(kit[file]));
  }
  const runExample=(name:string)=>execFileSync(process.execPath,[name+'.mjs'],{cwd:dir,encoding:'utf8'});
  assert.match(runExample('demo'),/\[ 14 \]/);
  assert.deepEqual(runExample('grade').match(/true|false/g),['true','false','false']);
  assert.match(runExample('tutor'),/Enter B[\s\S]+Try an integer[\s\S]+\[ 9 \]/);
  assert.match(runExample('replay'),/WRITE\(N\)[\s\S]+WHILE N > 0 DO/);
  assert.match(runExample('project'),/WRITE\(Y\);/);
}finally{await rm(dir,{recursive:true,force:true});}

const browser=await launchChromium(chromium);
const server=spawn(process.execPath,['site/preview.mjs'],{env:{...process.env,SITE_PORT:'0'}});
try{
  const base=String((await once(server.stdout,'data'))[0]).trim();
  for(const [slug,name] of [['introduction','Speed'],['flowcharts','GradeTest']]){
    const lesson=await browser.newPage();
    lesson.setDefaultTimeout(10000);
    await lesson.goto(base+'learn/'+slug+'/');
    await lesson.waitForSelector('#position:not(:empty)');
    const first=await lesson.textContent('#position');
    await lesson.click('#next');
    await lesson.waitForFunction(value=>document.querySelector('#position')?.textContent!==value,first);
    const [studio]=await Promise.all([
      lesson.waitForEvent('popup'),lesson.click('#studio-task [data-studio]')
    ]);
    await studio.waitForSelector('#execute',{timeout:10000});
    assert((await studio.innerText('body')).includes(name),name);
    await studio.close();
    await lesson.close();
  }
  const errors:string[]=[];
  const links=new Set<string>();
  for(const lang of ['ar','en']){
    const home=base+(lang==='en'?'en/':'');
    const page=await browser.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',response=>{if(!response.ok())errors.push(response.url());});
    for(const section of ['','guide/','developers/','engine/']){
      if(section==='engine/'){
        // On a cold load a native submit would navigate away before JS binds.
        let release!:()=>void;
        const gate=new Promise<void>(resolve=>{release=resolve;});
        await page.route(base+'engine.js',async route=>{await gate;await route.continue();},{times:1});
        const load=page.goto(home+section);
        await page.waitForURL(home+section,{waitUntil:'commit'});
        await page.waitForSelector('#program button[type=submit]:disabled');
        assert.equal(await page.locator('#program :is(input,button,textarea,select):enabled').count(),0);
        release();
        await load;
      }else await page.goto(home+section);
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.getAttribute('html','lang'),lang);
      for(const href of await page.evaluate(()=>Array.from(document.links,a=>a.href)))links.add(href);
      for(const width of [320,390,768,900,1080,1440]){
        await page.setViewportSize({width,height:850});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${lang} ${section} ${width}`);
      }
      if(section==='developers/'){
        assert.equal(await page.locator('.routes a').count(),3);
        assert.equal(await page.locator('.route').nth(1).evaluate(a=>(a as HTMLAnchorElement).href),home+'engine/');
      }else if(section==='engine/'){
        const code=await page.locator('pre code').allTextContents();
        for(const file of Object.keys(kit).filter(f=>/\.(mjs|html)$/.test(f))){
          assert(code.includes(strFromU8(kit[file]).trim()),file);
        }
        const execute=async(inputs:string,status:string)=>{
          await page.fill('#inputs',inputs);
          await page.click('#program button[type=submit]');
          assert.equal(await page.textContent('#status'),status);
        };
        assert.equal(await page.textContent('#output'),'[14]');
        await execute('[12]','done');
        assert.equal(await page.textContent('#output'),'[24]');
        await page.press('#cursor','ArrowLeft');
        assert.equal(await page.textContent('#output'),'[]');
        assert.match(await page.innerText('#memory'),/Y = 24/);
        await page.click('.raw summary');
        const step=JSON.parse(await page.innerText('#step-json'));
        assert.equal(step.after.Y,24);
        assert.equal(step.output,null);
        await execute('[]','waiting');
        await execute('["7"]','error');
        await execute('null','JSON');
        await page.fill('#source','ALGORITHM');
        await execute('[7]','parse');
        await page.click('#restore');
        assert.equal(await page.textContent('#output'),'[14]');
        await page.selectOption('#preset','Maximum');
        assert.equal(await page.textContent('#output'),'[9]');
        await page.selectOption('#preset','Countdown');
        assert.equal(await page.textContent('#output'),'[4,3,2,1]');
        await execute('[500]','limited');
      }else{
        const click=(move:string)=>page.locator(`[data-move=${move}]`).click();
        if(!section){
          await page.waitForSelector('.demo.playing');
          await page.waitForSelector('.demo[data-step="3"]');
          await click('play');
          assert(!await page.locator('.demo.playing').count());
        }else assert(!await page.locator('.demo.playing').count());
        await click('reset');
        for(let i=0;i<3;i++)await click('next');
        assert.equal(await page.textContent('[data-value="2"]'),'14');
        await click('prev');
        assert.equal(await page.textContent('[data-value="1"]'),'14');
        assert.equal(await page.textContent('[data-value="2"]'),'');
      }
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:390,height:844});
    await page.goto(home);
    assert(!await page.locator('.demo.playing').count());
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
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
  const sample=await browser.newPage();
  await sample.route(base+'kit/**',async route=>{
    const file=new URL(route.request().url()).pathname.split('/').pop()!;
    await route.fulfill({contentType:file.endsWith('.html')?'text/html':'text/javascript',body:Buffer.from(kit[file])});
  });
  await sample.goto(base+'kit/index.html');
  await sample.fill('input','-5');
  await sample.click('button');
  assert.equal(await sample.textContent('output'),'-10');
  await sample.close();
  const authorLinks=['https://mouadh.info/','https://mouadh.info/ar/','https://mouadh.info/cv/'];
  for(const url of authorLinks)assert([...links].includes(url),url);
  for(const href of links){
    if(authorLinks.includes(href))continue;
    if(href.startsWith('https://github.com/nexus-scholar/naffidh'))continue;
    assert(href.startsWith(base),href);
    const response=await fetch(href);
    assert(response.ok,href);
    const id=new URL(href).hash.slice(1);
    if(id)assert((await response.text()).includes(`id="${id}"`),href);
    else await response.body?.cancel();
  }
  assert.deepEqual(errors,[]);
  console.log('Pages: both languages, six widths, links, animation, reduced motion, engine playground, starter ZIP, .flow and hosted editor passed.');
}finally{
  server.kill();
  await browser.close();
}
