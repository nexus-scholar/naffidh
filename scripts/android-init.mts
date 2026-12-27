import {copyFile,cp,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Android Studio's generated project is disposable. Keep the changes needed
// for a fresh checkout here and reject incompatible template changes.
const root=resolve(import.meta.dirname,'..');
const main=resolve(root,'src-tauri/gen/android/app/src/main');
const manifest=resolve(main,'AndroidManifest.xml');
const xml=await readFile(manifest,'utf8');
if(!xml.includes('<application')||!xml.includes('<activity'))throw Error('Unexpected Android manifest');
const updated=xml
  .replace(/<uses-permission android:name="android.permission.INTERNET"\s*\/>/g,'')
  .replace(/<application(?!\s+android:allowBackup)/,'<application android:allowBackup="false"')
  .replace(/<activity(?!\s+android:windowSoftInputMode)/,'<activity android:windowSoftInputMode="adjustResize"');
await writeFile(manifest,updated);
const activity=resolve(main,'java/io/github/nexusscholar/naffidhpreview/MainActivity.kt');
await readFile(activity);
await copyFile(resolve(root,'src-tauri/android/MainActivity.kt'),activity);
await cp(resolve(root,'build/mobile-icons/android'),resolve(main,'res'),{recursive:true});
