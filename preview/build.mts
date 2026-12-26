import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Build a single review file so it can be opened directly or sent for private
// review without a local server. The regular build never imports this script.
const root=resolve(import.meta.dirname,'..');
const read=(path:string)=>readFile(resolve(root,path),'utf8');
const memory=process.argv.includes('--memory');
const mobile=memory||process.argv.includes('--mobile');
const panels=mobile||process.argv.includes('--panels');
const out=resolve(root,memory?'build/preview-memory':mobile?'build/preview-mobile':panels?'build/preview-2':'build/preview');
const [app,base,design,controls,licenses,fonts]=await Promise.all([
  build({absWorkingDir:root,entryPoints:['src/web.tsx'],bundle:true,write:false,
    plugins:memory?[{name:'review-example',setup(builder){
      builder.onResolve({filter:/\/algorithms\/library\.ts$/},args=>{
        // The fixture imports the actual library to keep all standard examples.
        const fixture=resolve(root,'preview/order.ts');
        if(args.importer!==fixture)return {path:fixture};
      });
    }}]:[],
    jsx:'automatic',jsxImportSource:'preact',
    target:'es2022',format:'iife',minify:true,define:{localStorage:'reviewPreferences'}}),
  read('content/studio.css'),panels?'':read('preview/canvas.css'),read('preview/controls.js'),
  Promise.all([read('LICENSE'),read('fonts/OFL.txt'),read('node_modules/preact/LICENSE')]),
  Promise.all(['arabic','latin'].map(async subset=>{
    const file=`Cairo-${subset}.woff2`;
    const bytes=await readFile(resolve(root,'fonts',file));
    return [file,bytes.toString('base64')] as const;
  })),
]);
let css=base;
for(const [file,bytes] of fonts)css=css.replace('../fonts/'+file,`data:font/woff2;base64,${bytes}`);
const js=(text:string)=>text.replace(/<\/script/gi,'<\\/script');
const chrome=await Promise.all(['content/panels.css','content/run-phone.css','content/memory.css',
  ...panels?[]:['preview/controls.css']].map(read));
await mkdir(out,{recursive:true});
const html=`<!doctype html>
<html lang="ar" dir="rtl" class="canvas-preview${panels?' panels-preview':''}${memory?' memory-preview':''}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,interactive-widget=resizes-content">
<title>Naffidh · ${memory?'Memory':mobile?'Mobile':panels?'A2':'A'}</title>
<style>${css}</style>
<style>${design}</style>
<style>${chrome.join('\n')}</style>
<main id="workspace"></main>
<script>
// Keep the language choice local to this page, including on shared file origins.
const reviewPreferences={
  getItem:()=>location.hash.startsWith('#en')?'en':'ar',
  setItem:()=>{}
};
${js(app.outputFiles[0].text)}
</script>
<script>${js(controls)}</script>
<script type="text/plain" id="licenses">${js(licenses.join('\n\n'))}</script>
</html>`;
const running=html.replace('<html lang="ar"','<html data-run lang="ar"');
const start=memory?running:html;
await writeFile(resolve(out,'index.html'),start);
if(memory)await writeFile(resolve(out,'edit.html'),html);
else if(panels)await writeFile(resolve(out,'run.html'),running);
if(mobile){
  const review=await read('preview/devices.html');
  const srcdoc=start.replaceAll('&','&amp;').replaceAll('"','&quot;');
  await writeFile(resolve(out,'devices.html'),review.replace('APP_DOCUMENT',()=>srcdoc));
}
console.log('Built',out);
