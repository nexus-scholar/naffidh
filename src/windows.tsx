import {getCurrentWindow} from '@tauri-apps/api/window';
import {open,save,ask} from '@tauri-apps/plugin-dialog';
import {readTextFile,stat,writeTextFile} from '@tauri-apps/plugin-fs';
import {ui} from './i18n/locale.ts';
import {mount} from './app.tsx';

const filters=[{name:'Naffidh',extensions:['flow']}];
const editor=mount({
  async open(){
    const path=await open({filters,title:ui.openProject,multiple:false,directory:false});
    if(!path)return null;
    if((await stat(path)).size>500000)return '';
    return readTextFile(path);
  },
  async save(name,data){
    const path=await save({filters,title:ui.exportFile,defaultPath:name+'.flow'});
    if(!path)return false;
    if(!/\.flow$/i.test(path))throw new Error('Expected .flow file');
    await writeTextFile(path,data);
    if(await readTextFile(path)!==data)throw new Error('Verification failed');
    return true;
  },
});
const win=getCurrentWindow();
let asking=false;
void win.onCloseRequested(async event=>{
  if(!editor.dirty())return;
  event.preventDefault();
  if(asking)return;
  asking=true;
  try{
    if(await ask(ui.discardProject,{title:'Naffidh',kind:'warning'}))await win.destroy();
  }finally{asking=false;}
});
