import {locale,ui} from '../i18n/locale.ts';
import {clearCopies,loadCopies,probeStorage,writeCopy,type Draft} from './recovery.ts';
import {decode} from '../editors/workspace.ts';
import type {ProjectsPanel,SessionLabel,SessionPanel} from '../editors/controls.ts';
import {onSharedDevice,projects,setShared,sharedDevice} from './projects.ts';

export function sessions(actions:{
  snapshot:()=>Draft; restore:(draft:Draft)=>void; verify:(data:string)=>boolean;
  exportCopy:()=>Promise<string>; finish:()=>void; editing:()=>boolean; home:()=>boolean;
  report:(label:SessionLabel,warning:boolean,shared:boolean)=>void;
  presentProjects:(panel?:ProjectsPanel)=>void;
  canReplace:()=>boolean;notify:(text:string)=>void;
  present:(panel?:SessionPanel)=>void;
}){
  let shared=sharedDevice(),ending=false,failed=false;
  let pending=Promise.resolve(),timer:number|undefined,sequence=0;
  let active:{key:string;revision:number;confirmed?:Draft}|undefined;
  let panel:SessionPanel|undefined,verified='',fileRequest=0;
  const library=projects({
    present:actions.presentProjects,active:()=>active?.key??'',shared:()=>shared,
    settle,advanced:show,canReplace:actions.canReplace,resume,
  });
  function report(label:SessionLabel){
    actions.report(label,failed,shared);
  }
  function changeShared(next:boolean){
    library.close();
    if(panel)close();
    shared=next;
    clearTimeout(timer);timer=undefined;
    active=undefined;failed=false;
    report('session');
    if(!shared)void probeStorage().catch(()=>{if(!shared&&!active)warn();});
  }
  function toggle(){
    if(!actions.home())return;
    const next=!shared;
    if(!setShared(next)){
      actions.notify(ui.preferenceFailed);
      if(!next)return;
    }
    changeShared(next);
  }
  onSharedDevice(()=>{if(!shared)changeShared(true);});
  function update(changes:Partial<SessionPanel>){
    if(!panel)return;
    panel={...panel,...changes};
    actions.present(panel);
  }
  function warn(){
    failed=true;report('sessionWarning');
    update({error:ui.unavailable,info:description()});
  }
  function description(){
    if(shared)return ui.sharedHint;
    if(actions.home())return ui.restoreHint;
    if(failed)return ui.unavailable;
    if(!active)return ui.projectsHint;
    return ui.recordCode+(active.confirmed?ui.latest+new Date(active.confirmed.time).toLocaleTimeString(locale):ui.saving);
  }
  function fresh(){
    if(timer!==undefined)flush();
    verified='';fileRequest++;
    active=undefined;
    report(failed?'sessionWarning':'session');
  }
  function resume(key:string,revision:number,draft:Draft){
    fresh();
    failed=false;
    actions.restore(draft);
    // Decoding normalizes field order. Compare future edits with the loaded
    // project, while keeping the original timestamp and storage revision.
    active={key,revision,confirmed:{...actions.snapshot(),time:draft.time}};
    report('sessionSaved');
  }
  function settle(){
    if(timer!==undefined)flush();
    return pending;
  }
  function flush(){
    clearTimeout(timer);timer=undefined;
    if(!active||ending||shared)return;
    const target=active;
    const draft=actions.snapshot(),ticket=++sequence;
    report('sessionPending');
    pending=pending.then(async()=>{
      // Keep queued writes attached to their original project, even if the
      // student has already opened another one.
      if(shared)return;
      if(sharedDevice()){changeShared(true);return;}
      await writeCopy(target.key,target.revision,draft);
      target.revision++;target.confirmed=draft;
      if(target!==active)return;
      failed=false;
      report(ticket===sequence&&timer===undefined?'sessionSaved':'sessionPending');
      update({info:description()});
    }).catch(()=>{if(target===active)warn();});
  }
  function checkpoint(typing=false){
    if(shared||ending)return;
    if(!active){
      const key=Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>String(n%1000000).padStart(6,'0')).join('');
      active={key,revision:0};
    }
    if(typing){
      clearTimeout(timer);
      report('sessionPending');
      timer=window.setTimeout(flush,450);
    }else flush();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer!==undefined)flush();});
  window.addEventListener('pagehide',()=>{if(timer!==undefined)flush();});
  function show(focusVerify=false){
    if(timer!==undefined)flush();
    const editing=actions.editing();
    panel={
      home:actions.home(),editing,ending,focusVerify,shared,sessionKey:active?.key??'',info:description(),
      verification:editing?ui.editing:verified&&verified===actions.snapshot().diagram?ui.verified:'',
      error:failed?ui.unavailable:'',code:'',copies:[],lookup,exportCopy,verifyFile,end,close,
      changeCode:code=>update({code,copies:[],restore:undefined,error:''}),
    };
    actions.present(panel);
  }
  function close(){
    if(ending)return;
    fileRequest++;panel=undefined;actions.present();
  }
  async function lookup(){
    if(!panel||shared)return;
    const code=panel.code.trim();
    update({error:'',copies:[],restore:undefined});
    // A new lookup, edit or dismissal invalidates this exact request.
    const request=panel;
    try{
      const record=/^\d{12}$/.test(code)?await loadCopies(code):undefined;
      if(panel!==request)return;
      if(!record?.copies.length){update({error:ui.noCopies});return;}
      const copies=record.copies.map((d,i)=>`${i+1} · ${new Date(d.time).toLocaleString(locale)}${d.source!==undefined?ui.draft:''}`);
      update({copies,error:record.damaged?ui.damaged:'',restore:async index=>{
        if(panel?.copies!==copies||active||shared)return;
        try{
          const current=await loadCopies(code);
          if(panel?.copies!==copies||active||shared)return;
          if(!current||current.revision!==record.revision||!current.copies[index]){
            update({copies:[],restore:undefined,error:ui.stale});return;
          }
          const draft=current.copies[index];
          close();
          resume(code,current.revision,draft);
        }catch{warn();}
      }});
    }catch{warn();}
  }
  async function exportCopy(){
    const active=++fileRequest;
    const message=await actions.exportCopy();
    if(message&&fileRequest===active)update({verification:message});
  }
  function verifyCopy(data:string){
    verified=decode(data)&&actions.verify(data)?data:'';
    update({verification:verified?ui.verified:ui.different});
  }
  async function verifyFile(file:File){
    const active=++fileRequest;
    const data=file.size<=500000?await file.text().catch(()=>''):'';
    if(!panel||fileRequest!==active||ending)return;
    verifyCopy(data);
  }
  async function end(){
    if(ending)return;
    const matched=verified&&actions.snapshot().diagram===verified&&!actions.editing();
    if(!matched&&!confirm(ui.discardSession))return;
    if(!confirm(ui.endConfirm))return;
    if(timer!==undefined)flush();
    ending=true;update({ending});
    try{
      await pending;
      if(active?.revision)await clearCopies(active.key,active.revision);
      actions.finish();
    }catch{
      ending=false;update({ending,error:ui.clearFailed});
    }
  }
  return {init:()=>changeShared(shared),checkpoint,verifyCopy,fresh,toggle,show,projects:library.show,
    confirmed:()=>active?.confirmed};
}
