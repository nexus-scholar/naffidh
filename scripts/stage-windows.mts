import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Stage the unsigned Windows preview after packaging on Linux.
const root=resolve(import.meta.dirname,'..');
const {name,version}=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
const {productName,version:appVersion}=JSON.parse(await readFile(resolve(root,'src-tauri/tauri.conf.json'),'utf8'));
assert.equal(appVersion,version,'Tauri and package.json versions differ');
const stage=resolve(root,`dist/v${version}`);
const bundle=resolve(root,'src-tauri/target/release/bundle/nsis');
const built=resolve(bundle,`${productName}_${version}_x64-setup.exe`);
await mkdir(stage,{recursive:true});
const installer=`${name}-${version}-windows-x64-unsigned-setup.exe`;
const archives=[`${name}-${version}-portable.zip`,`${name}_${version}~preview1-1_all.deb`];
const staged=(await readdir(stage)).filter(file=>file!==installer&&/\.(exe|deb|zip)$/i.test(file)).sort();
async function checksum(file:string){
  const data=await readFile(resolve(stage,file));
  return createHash('sha256').update(data).digest('hex')+'  '+file;
}
if(staged.length){
  assert.deepEqual(staged,archives,'Review extra or missing archives before staging');
  const previous=(await readFile(resolve(stage,'SHA256SUMS'),'utf8')).split(/\r?\n/);
  for(const file of staged)assert(previous.includes(await checksum(file)),`Unexpected change to ${file}`);
}
await copyFile(built,resolve(stage,installer));
const lines=await Promise.all([...staged,installer].sort().map(checksum));
await writeFile(resolve(stage,'SHA256SUMS'),lines.join('\n')+'\n');
console.log(lines.join('\n'));
