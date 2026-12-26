import {ui} from '../i18n/locale.ts';
import type {ProjectsPanel} from '../editors/controls.ts';
import {clearCopies,listProjects,loadCopies,type Draft} from './recovery.ts';

// The switch belongs to this installation, not to the exported file.
const preference='flow-algo-studio.shared:'+location.pathname;
export function sharedDevice(){
  try{return localStorage.getItem(preference)==='yes';}
  catch{return true;}
}
export function setShared(shared:boolean){
  try{
    localStorage.setItem(preference,shared?'yes':'no');
    return sharedDevice()===shared;
  }catch{return false;}
}
export function onSharedDevice(change:()=>void){
  window.addEventListener('storage',event=>{
    if((event.key===preference||event.key===null)&&sharedDevice())change();
  });
}

export function projects(actions:{
  present:(panel?:ProjectsPanel)=>void;active:()=>string;shared:()=>boolean;
  settle:()=>Promise<void>;advanced:()=>void;canReplace:()=>boolean;
  resume:(key:string,revision:number,draft:Draft)=>void;
}){
  let panel:ProjectsPanel|undefined;
  function update(patch:Partial<ProjectsPanel>){
    if(!panel)return;
    panel={...panel,...patch};
    actions.present(panel);
  }
  function close(){
    if(!panel)return;
    panel=undefined;actions.present();
  }
  async function show(){
    const shared=actions.shared();
    panel={shared,active:actions.active(),items:[],busy:!shared,error:'',open,remove,close,
      advanced(){close();actions.advanced();}};
    actions.present(panel);
    if(shared)return;
    const request=panel;
    try{
      await actions.settle();
      if(panel!==request)return;
      const items=await listProjects();
      if(panel===request)update({items,busy:false});
    }catch{if(panel===request)update({busy:false,error:ui.unavailable});}
  }
  function find(id:string){
    if(!panel||panel.busy||actions.shared()||id===actions.active())return;
    return panel.items.find(item=>item.id===id);
  }
  async function open(id:string){
    const item=find(id);
    if(!item)return;
    update({busy:true,error:''});
    const request=panel;
    try{
      const record=await loadCopies(id);
      if(panel!==request||actions.shared())return;
      if(!record?.listed||record.revision!==item.revision||!record.copies.length){
        update({busy:false,error:ui.stale});return;
      }
      if(!actions.canReplace()){update({busy:false});return;}
      close();actions.resume(id,record.revision,record.copies[0]);
    }catch{if(panel===request)update({busy:false,error:ui.unavailable});}
  }
  async function remove(id:string){
    const item=find(id);
    if(!item||!confirm(ui.confirmDelete(item.name)))return;
    update({busy:true,error:''});
    const request=panel;
    try{
      await clearCopies(id,item.revision);
      if(panel===request)update({items:request!.items.filter(row=>row.id!==id),busy:false});
    }catch{if(panel===request)update({busy:false,error:ui.clearFailed});}
  }
  return {show,close};
}
