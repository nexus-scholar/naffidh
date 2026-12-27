import {build} from 'esbuild';
import {resolve} from 'node:path';
import {copyFile,cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';

const root = resolve(import.meta.dirname, '..');
const common = {absWorkingDir: root, bundle: true, target: 'es2022', logLevel: 'info'} as const;
// Preserve the single stylesheet expected by offline and course packages.
const page=await readFile(resolve(root,'content/studio.html'),'utf8');
const styles=/<link rel="stylesheet" href="([^"]+\.css)">/g;
const css=(await Promise.all(Array.from(page.matchAll(styles),match=>
  readFile(resolve(root,'content',match[1]),'utf8')))).join('\n');
const html=page.replace(styles,(link,file)=>file==='studio.css'?link:'');
async function frontend(target:'web'|'windows'|'android'){
  const out=resolve(root,'build',target);
  await rm(out,{recursive:true,force:true});
  await mkdir(out,{recursive:true});
  await Promise.all([
    build({...common,entryPoints:[`src/${target}.tsx`],platform:'browser',format:'iife',
      minify:true,outfile:resolve(out,'naffidh.js')}),
    writeFile(resolve(out,'index.html'),html.replace('../build/naffidh.js','./naffidh.js')),
    copyFile(resolve(root,'content/naffidh.svg'),resolve(out,'naffidh.svg')),
    copyFile(resolve(root,'LICENSE'),resolve(out,'LICENSE.txt')),
    writeFile(resolve(out,'studio.css'),css.replaceAll('../fonts/','./fonts/')),
    cp(resolve(root,'fonts'),resolve(out,'fonts'),{recursive:true}),
    copyFile(resolve(root,'node_modules/preact/LICENSE'),resolve(out,'preact-LICENSE.txt')),
  ]);
  if(target!=='web'){
    for(const [pkg,file] of [['api','LICENSE-MIT'],['plugin-dialog','LICENSE.spdx'],['plugin-fs','LICENSE.spdx']]){
      await copyFile(resolve(root,'node_modules/@tauri-apps',pkg,file),resolve(out,`tauri-${pkg}-${file}.txt`));
    }
  }
}
if(process.argv.includes('--android')){
  await frontend('android');
}else{
  await Promise.all([
    build({...common, entryPoints: ['src/engine.ts'], platform: 'neutral',
      format: 'esm', outfile: 'build/engine.js'}),
    frontend('web'),frontend('windows'),
  ]);
  await copyFile(resolve(root,'build/web/naffidh.js'),resolve(root,'build/naffidh.js'));
}
