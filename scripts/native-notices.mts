// Assemble notices from the locked native dependency graph. Use the same
// Rust toolchain/target as the Tauri build; no signing credentials needed.
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const android=process.argv.includes('--android');
const target=android?(process.env.ANDROID_RUST_TARGET||'aarch64-linux-android'):process.env.TAURI_ENV_TARGET_TRIPLE||
  execFileSync('rustc',['-vV'],{encoding:'utf8'}).match(/^host: (.+)$/m)?.[1].trim();
if(!target||(!android&&!target.includes('windows')))throw Error('Run this task with a Windows Rust target');
type Crate={name:string;version:string;license:string;source:string|null;manifest_path:string};
const {packages}:{packages:Crate[]}=JSON.parse(execFileSync('cargo',[
  'metadata','--locked','--format-version','1','--manifest-path','src-tauri/Cargo.toml',
  '--filter-platform',target,
],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}));
const text=(file:string)=>readFile(resolve(root,file),'utf8').then(s=>s.replaceAll('\r\n','\n').trim());
const notices=new Map<string,string[]>();
function add(name:string,license:string){
  if(!license)throw Error(`Empty notice for ${name}`);
  const list=notices.get(license)??[];
  list.push(name);
  notices.set(license,list);
}
const mit=await text('LICENSE');
add('Naffidh',mit);
add('Cairo',await text('fonts/OFL.txt'));
add('Preact',await text('node_modules/preact/LICENSE'));
add('Tauri JavaScript API',await text('node_modules/@tauri-apps/api/LICENSE-MIT'));
for(const name of ['plugin-dialog','plugin-fs']){
  add(`Tauri ${name} JavaScript bindings`,await text(`node_modules/@tauri-apps/${name}/LICENSE.spdx`));
}
// These crates omit the shared repository license in their published archives.
const shared:Record<string,string>={
  'alloc-stdlib':'alloc-no-stdlib',selectors:'cssparser','tauri-plugin':'tauri',
};
const lines=['Naffidh — licenses and third-party notices',
  'https://github.com/nexus-scholar/naffidh',
  ...android?[]:[
  'Microsoft WebView2 and its loader are Microsoft components subject to their own terms.',
  'https://www.nuget.org/packages/Microsoft.Web.WebView2/',
  'Installer: Nullsoft Scriptable Install System (https://nsis.sourceforge.io/License).'],
  'Rust: https://www.rust-lang.org/policies/licenses',
  '',`Cargo dependencies for ${target}, including build tools.`,
  'Unmodified crate sources, including MPL-2.0 components, are available at the URLs below.',''];
for(const pkg of packages.filter(p=>p.source)){
  const label=`${pkg.name} ${pkg.version}`;
  lines.push(`${label} | ${pkg.license} | https://crates.io/crates/${pkg.name}/${pkg.version}`);
  // These dual-licensed crates omit the repository's Apache 2.0 text.
  if(['jni-sys-macros','ndk','ndk-context','ndk-sys'].includes(pkg.name)){
    if(!pkg.license.includes('Apache-2.0'))throw Error(`Review license for ${label}`);
    add(label,await text(resolve(dirname(packages.find(p=>p.name==='tauri')!.manifest_path),'LICENSE-APACHE-2.0')));
    continue;
  }
  if(['webview2-com','webview2-com-sys','webview2-com-macros'].includes(pkg.name)){
    // https://github.com/wravery/webview2-rs/blob/edc2caf886175ccaebe86078c9cfe1ae2a187328/LICENSE
    add(label,mit.replace('2026 nexus-scholar','2021 Bill Avery'));
    continue;
  }
  const source=shared[pkg.name]?packages.find(p=>p.name===shared[pkg.name]):pkg;
  if(!source)throw Error(`Missing license source for ${label}`);
  const dir=dirname(source.manifest_path);
  const files=(await readdir(dir)).filter(f=>/^(licen[cs]e|copying|unlicense|copyright|notice)/i.test(f)).sort();
  if(!files.length)throw Error(`Review license for ${label}`);
  for(const file of files)add(label,await text(resolve(dir,file)));
}
for(const [license,names] of notices)lines.push('','='.repeat(72),names.join(', '),'',license);
const out=resolve(root,android?'build/android':'build');
await mkdir(out,{recursive:true});
await writeFile(resolve(out,'NOTICES.txt'),lines.join('\n')+'\n');
console.log(`${target} notices: ${notices.size} distinct texts`);
