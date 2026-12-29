import {mkdir, rm, cp, copyFile, writeFile, readFile} from 'node:fs/promises';
import {strToU8, zipSync} from 'fflate';
import {examples} from './examples.mjs';
import {fileURLToPath} from 'node:url';
import {double} from '../src/algorithms/double.ts';
import {encode, fromProgram, run, frame} from '../build/engine.js';
import {render} from './pages.mjs';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const out='build/site';
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp('build/web',`${out}/studio`,{recursive:true});
for(const name of ['style.css','site.js','docs.css','playground.js'])await copyFile(`site/${name}`,`${out}/${name}`);
await copyFile('build/engine.js',`${out}/engine.js`);
await copyFile('LICENSE',`${out}/LICENSE.txt`);
await cp('docs/screenshots',`${out}/screenshots`,{recursive:true});
await writeFile(`${out}/Double.flow`,encode(fromProgram(double)));
const kit={
  'package.json':strToU8('{"private":true,"type":"module"}\n'),
  'README.txt':strToU8(`Naffidh Engine | MIT
Node.js 24+: node demo.mjs
Try node grade.mjs, node tutor.mjs, node replay.mjs or node project.mjs.
Browser: serve this directory over HTTP and open index.html.
Keep LICENSE.txt with the engine when redistributing.
https://naffidh.mouadh.info/en/engine/
دليل المحرّك بالعربية: https://naffidh.mouadh.info/engine/
`),
};
for(const file of ['engine.js','Double.flow','LICENSE.txt'])kit[file]=await readFile(`${out}/${file}`);
for(const [file,source] of Object.entries(examples))kit[file]=strToU8(source+'\n');
await writeFile(`${out}/naffidh-engine.zip`,zipSync(kit,{mtime:new Date(2026,0,1)}));

// Record real engine states at build time so the first frame works without JS.
const trace=run(double,[7]);
if(trace.status!=='done'||trace.steps.length!==3)throw Error('Check the Double tutorial');
const frames=[0,1,2,3].map(k=>frame(double,trace,k));
for(const lang of ['ar','en']){
  for(const section of ['','guide','developers','engine']){
    const path=(lang==='ar'?'':'en/')+(section?section+'/':'');
    const root='../'.repeat(path.split('/').length-1)||'./';
    await mkdir(`${out}/${path}`,{recursive:true});
    await writeFile(`${out}/${path}index.html`,render({lang,section,root,frames}));
  }
}

import {lesson} from './lesson/page.mjs';
import {page as flowcharts} from './lesson/flowcharts/page.mjs';

await cp('site/lesson/assets',out+'/learn',{recursive:true});
let studioPage=await readFile(out+'/studio/index.html','utf8');
for(const [slug,lessonContent,key,file] of [
  ['introduction',lesson,'speed','Speed'],
  ['flowcharts',flowcharts,'grade','GradeTest']
]){
  const dir=out+'/learn/'+slug;
  await writeFile(dir+'/index.html',render({lang:'ar',section:'learn/'+slug,root:'../../',frames,lessonContent}));
  const raw=await readFile(dir+'/'+file+'.flow','utf8');
  const exercise=raw.replaceAll('&','&amp;').replaceAll('<','&lt;');
  studioPage=studioPage.replace('<main id="workspace">',()=>
    '<template id="lesson-'+key+'">'+exercise+'</template><main id="workspace">');
}
await writeFile(out+'/studio/index.html',studioPage);
