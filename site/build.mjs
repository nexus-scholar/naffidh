import {mkdir, rm, cp, copyFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {double} from '../src/algorithms/double.ts';
import {encode, fromProgram, run, frame} from '../build/engine.js';
import {render} from './pages.mjs';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const out='build/site';
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp('build/web',`${out}/studio`,{recursive:true});
for(const name of ['style.css','site.js'])await copyFile(`site/${name}`,`${out}/${name}`);
await copyFile('build/engine.js',`${out}/engine.js`);
await copyFile('LICENSE',`${out}/LICENSE.txt`);
await cp('docs/screenshots',`${out}/screenshots`,{recursive:true});
await writeFile(`${out}/Double.flow`,encode(fromProgram(double)));

// Record real engine states at build time so the first frame works without JS.
const trace=run(double,[7]);
if(trace.status!=='done'||trace.steps.length!==3)throw Error('Check the Double tutorial');
const frames=[0,1,2,3].map(k=>frame(double,trace,k));
for(const lang of ['ar','en']){
  for(const section of ['','guide','developers']){
    const path=(lang==='ar'?'':'en/')+(section?section+'/':'');
    const root='../'.repeat(path.split('/').length-1)||'./';
    await mkdir(`${out}/${path}`,{recursive:true});
    await writeFile(`${out}/${path}index.html`,render({lang,section,root,frames}));
  }
}
