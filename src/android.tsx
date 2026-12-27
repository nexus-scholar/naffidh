import {exit,onBackButtonPress} from '@tauri-apps/api/app';
import {open,save} from '@tauri-apps/plugin-dialog';
import {open as openFile,writeTextFile} from '@tauri-apps/plugin-fs';
import {mount} from './app.tsx';
import {ui} from './i18n/locale.ts';

// A document provider may return a stream with no name or reliable size.
// Read one byte beyond the import limit to distinguish overflow from EOF.
async function readDocument(uri:string){
  const file=await openFile(uri,{read:true});
  try{
    const bytes=new Uint8Array(500001);
    let offset=0;
    while(offset<bytes.length){
      const n=await file.read(bytes.subarray(offset,offset+65536));
      if(n===null)return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset));
      offset+=n;
    }
    throw Error('Project exceeds 500000 bytes');
  }finally{await file.close();}
}

const editor=mount({
  async open(){
    // .flow has no standard Android MIME type. The editor validates the content.
    const uri=await open({title:ui.openProject,multiple:false,directory:false});
    return uri?readDocument(uri):null;
  },
  async save(name,data){
    const uri=await save({title:ui.exportFile,defaultPath:name+'.flow',
      filters:[{name:'Naffidh',extensions:['application/octet-stream']}]});
    if(!uri)return false;
    await writeTextFile(uri,data);
    if(await readDocument(uri)!==data)throw Error('Verification failed');
    return true;
  },
});

const listener=onBackButtonPress(()=>{
  const dialog=document.querySelector('dialog[open]');
  if(dialog){
    dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
  }else if(!editor.back()){
    void exit(0);
  }
});
// Returning Home reloads the document while Android keeps its Activity alive.
window.addEventListener('pagehide',()=>void listener.then(handle=>handle.unregister()),{once:true});
