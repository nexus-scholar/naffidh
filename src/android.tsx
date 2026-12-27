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
    // Some providers identify .flow as generic binary. Validate the content.
    const uri=await open({title:ui.openProject,multiple:false,directory:false});
    return uri?readDocument(uri):null;
  },
  async save(name,data){
    const uri=await save({title:ui.exportFile,defaultPath:name+'.flow',
      filters:[{name:'Naffidh',extensions:['application/vnd.nexusscholar.naffidh+json']}]});
    if(!uri)return false;
    await writeTextFile(uri,data);
    if(await readDocument(uri)!==data)throw Error('Verification failed');
    return true;
  },
});

// Confirm external requests before accessing a document. Never replace an
// active draft, dialog or running project from an unsolicited Android intent.
const documents=(window as Window & {NaffidhDocuments?:{
  onmessage:(event:MessageEvent<string>)=>void;postMessage:(message:string)=>void;
}}).NaffidhDocuments;
if(documents){
  const available=()=>document.querySelector('#home:not([hidden])')&&!document.querySelector('dialog[open]');
  let opening=false;
  documents.onmessage=async({data})=>{
    if(opening||!data.startsWith('content://'))return;
    if(!available()){window.alert(ui.openFromHome);return;}
    if(!window.confirm(ui.confirmExternal))return;
    opening=true;
    try{
      const raw=await readDocument(data);
      if(available())editor.openProject(raw);
    }catch{window.alert(ui.openFailed);}
    finally{opening=false;}
  };
  documents.postMessage('ready');
}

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
