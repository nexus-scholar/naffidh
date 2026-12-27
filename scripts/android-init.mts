import {copyFile,cp,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Android Studio's generated project is disposable. Keep the changes needed
// for a fresh checkout here and reject incompatible template changes.
const root=resolve(import.meta.dirname,'..');
const main=resolve(root,'src-tauri/gen/android/app/src/main');
const manifest=resolve(main,'AndroidManifest.xml');
const xml=await readFile(manifest,'utf8');
if(!xml.includes('<application')||!xml.includes('<activity'))throw Error('Unexpected Android manifest');
const filter=await readFile(resolve(root,'src-tauri/android/flow-intents.xml'),'utf8');
const updated=(xml.includes('android.intent.action.VIEW')?xml:xml.replace('</activity>',filter+'\n</activity>'))
  .replace(/<uses-permission android:name="android.permission.INTERNET"\s*\/>/g,'')
  .replace(/<application(?!\s+android:allowBackup)/,'<application android:allowBackup="false"')
  .replace(/<activity(?!\s+android:windowSoftInputMode)/,'<activity android:windowSoftInputMode="adjustResize"');
await writeFile(manifest,updated);
const activity=resolve(main,'java/io/github/nexusscholar/naffidh/MainActivity.kt');
if(!(await readFile(activity,'utf8')).includes('package io.github.nexusscholar.naffidh')){
  throw Error('Unexpected Android package');
}
await copyFile(resolve(root,'src-tauri/android/MainActivity.kt'),activity);
await cp(resolve(root,'build/mobile-icons/android'),resolve(main,'res'),{recursive:true});
// The CLI scales legacy icons only. Keep the nodes inside the adaptive
// launcher's 66 dp safe circle on its 108 dp canvas, even with a round mask.
await copyFile(resolve(root,'src-tauri/android/ic_launcher.xml'),resolve(main,'res/mipmap-anydpi-v26/ic_launcher.xml'));
