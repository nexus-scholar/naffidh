import {compile,decode} from '../editors/workspace.ts';
import type {View} from '../editors/view-state.ts';
import type {ProjectEntry} from '../editors/controls.ts';

export type Draft={diagram:string;view:View;source?:string;preview?:string;time:number};
// Legacy code-only sessions stay private even after being reopened and edited.
type RecordSet={version:1;revision:number;copies:Draft[];listed?:boolean};

// file: origins can share storage between unrelated paths. Scope each key to this launch path.
const prefix=location.pathname+':';
let database:Promise<IDBDatabase>|undefined;
function open(){
  return database??=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('flow-algo-recovery',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('sessions');
    request.onerror=request.onblocked=()=>reject(new Error('Storage unavailable'));
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>{db.close();database=undefined;};
      db.onclose=()=>{database=undefined;};
      resolve(db);
    };
  }).catch(error=>{database=undefined;throw error;});
}

// Read, compare revision and update in one transaction. An old tab cannot
// overwrite newer work or recreate a session after another tab cleared it.
async function access(code:string,change?:(record:RecordSet|undefined)=>RecordSet|undefined){
  const db=await open();
  return new Promise<RecordSet|undefined>((resolve,reject)=>{
    const tx=db.transaction('sessions',change?'readwrite':'readonly');
    const store=tx.objectStore('sessions'),key=prefix+code;
    const read=store.get(key);
    let result:RecordSet|undefined;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(new Error('Storage transaction failed'));
    read.onsuccess=()=>{
      try{
        result=read.result;
        if(change){
          result=change(result);
          if(result)store.put(result,key);
          else store.delete(key);
        }
      }catch{tx.abort();}
    };
  });
}

export async function probeStorage(){
  // Write and delete a private sentinel, never a learner's record.
  const id='probe-'+crypto.getRandomValues(new Uint32Array(3)).join('-');
  await access(id,()=>({version:1,revision:1,copies:[]}));
  await access(id,()=>undefined);
}

function validCopies(record?:RecordSet){
  if(!record||record.version!==1||!Array.isArray(record.copies)||!Number.isSafeInteger(record.revision))return;
  const copies=record.copies.filter(d=>{
    if(!d||!Number.isFinite(d.time)||Math.abs(d.time)>8.64e15||!['diagram','source','split'].includes(d.view))return false;
    const p=typeof d.diagram==='string'&&decode(d.diagram);
    if(!p)return false;
    if(d.source===undefined)return true;
    if(typeof d.source!=='string'||!compile(p).ok)return false;
    const preview=typeof d.preview==='string'&&decode(d.preview);
    return !!preview&&compile(preview).ok;
  });
  return {revision:record.revision,copies,damaged:copies.length!==record.copies.length,listed:record.listed===true};
}

export async function loadCopies(code:string){
  return validCopies(await access(code));
}

export async function listProjects(){
  const db=await open();
  return new Promise<ProjectEntry[]>((resolve,reject)=>{
    const tx=db.transaction('sessions'),items:ProjectEntry[]=[];
    const cursor=tx.objectStore('sessions').openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'));
    tx.onabort=()=>reject(new Error('Cannot list projects'));
    tx.oncomplete=()=>resolve(items.sort((a,b)=>b.time-a.time));
    cursor.onsuccess=()=>{
      const row=cursor.result;
      if(!row)return;
      const id=String(row.key).slice(prefix.length);
      if(/^\d{12}$/.test(id)&&row.value?.listed===true){
        const record=validCopies(row.value),draft=record?.copies[0];
        if(record&&draft)items.push({id,name:decode(draft.diagram)!.name,time:draft.time,
          draft:draft.source!==undefined,damaged:record.damaged,revision:record.revision});
      }
      row.continue();
    };
  });
}

export async function writeCopy(code:string,revision:number,draft:Draft){
  if(!decode(draft.diagram)||draft.preview!==undefined&&!decode(draft.preview))throw new Error('Invalid project');
  await access(code,record=>{
    if(revision===0?!!record:record?.revision!==revision)throw new Error('Stale session');
    const copies=[draft];
    // Keep independent, runnable diagram fallbacks even during long invalid edits.
    for(const old of [draft,...(record?.copies??[])]){
      if(copies.length>=3)break;
      if(!old||typeof old.diagram!=='string')continue;
      const p=decode(old.diagram);
      if(p&&compile(p).ok&&!copies.some(c=>c.diagram===old.diagram&&c.source===undefined))
        copies.push({diagram:old.diagram,view:old.view,time:old.time});
    }
    return {version:1,revision:revision+1,copies,listed:!record||record.listed===true};
  });
}

export async function clearCopies(code:string,revision:number){
  await access(code,record=>{
    if(record?.revision!==revision)throw new Error('Stale session');
    return undefined;
  });
  if(await access(code))throw new Error('Cleanup not confirmed');
}
