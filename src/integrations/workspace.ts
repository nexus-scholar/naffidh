import {ui,locale} from '../i18n/locale.ts';
import {compile,decode,encode,history,type Project} from '../editors/workspace.ts';
import {relocate,duplicate,type Block} from '../editors/structure.ts';
import {diagramModel,diagramPlayback} from '../editors/diagram-state.ts';
import {runner} from '../editors/runner.ts';
import {resolveFlow} from '../editors/inference.ts';
import {sourceListing,sourceDraft,type SourceDraft} from '../editors/source-state.ts';
import {sessions} from './session.ts';
import type {Command,Controls,DiagramActions,SourceActions} from '../editors/controls.ts';
import type {View,ViewAction,ViewState} from '../editors/view-state.ts';

export interface DesktopFiles{
  open():Promise<string|null>;
  save(name:string,data:string):Promise<boolean>;
}
interface WorkspaceDisplay{
  readonly current:ViewState;
  readonly controls:Controls;
  dispatch(action:ViewAction):void;
  update(patch:Partial<Controls>):void;
  onLanguage():void;
}

export function startWorkspace(root:HTMLElement,display:WorkspaceDisplay,files?:DesktopFiles){
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
  const btn=(id:string)=>get<HTMLButtonElement>(id);
  const tree=get('tree');
  const source=get('source');
  let edits=history({name:'',names:[],blocks:[]});
  const project=()=>edits.current;
  let saved=encode(project());
  let generation=0;
  const indexOf=(id?:string|null)=>id?display.controls.diagram?.indices.get(id)??-1:-1;
  const selected=()=>indexOf(display.controls.selectedId);
  let drag:Block['kind']|number|undefined;
  const phone=()=>display.current.phone;
  const home=()=>display.current.mode==='home';
  const running=()=>display.current.mode==='run';
  const editingSource=()=>display.current.mode==='source';
  const changed=(draft?:SourceDraft)=>!!draft&&draft.text!==draft.original;
  function hasChanges(draft?:SourceDraft):boolean{
    const local=session.confirmed(),diagram=encode(project());
    if(local?.diagram===diagram&&local.source===draft?.text)return false;
    if(local?.diagram===diagram&&local.source===undefined&&!changed(draft))return false;
    return changed(draft)||saved!==diagram;
  }
  const dirty=()=>hasChanges(display.controls.draft);
  let leaving=false;
  const session=sessions({
    home,
    present:panel=>display.update({dialog:panel?{type:'session',panel}:undefined}),
    presentProjects:panel=>display.update({dialog:panel?{type:'projects',panel}:undefined}),
    canReplace:confirmReplace,notify,
    report:(sessionLabel,storageWarning,shared)=>display.update({sessionLabel,storageWarning,shared,dirty:dirty()}),
    snapshot:()=>{
      const {draft}=display.controls;
      return {diagram:encode(project()),view:display.current.view,time:Date.now(),
        ...(draft?{source:draft.text,preview:encode(draft.preview)}:{})};
    },
    restore:d=>{
      replace(decode(d.diagram)!,d.view,'restored');
      if(d.source!==undefined)beginCode(d.source,decode(d.preview!)!);
    },
    editing:editingSource,
    verify:data=>{
      if(editingSource()||data!==encode(project()))return false;
      saved=data;display.update({dirty:false,notice:''});
      btn('check-copy').hidden=true;return true;
    },
    exportCopy:saveCopy,
    finish:()=>{leaving=true;location.reload();},
  });
  session.init();
  let noticeTimer:number;
  function notify(text:string){
    display.update({notice:text});
    clearTimeout(noticeTimer);
    noticeTimer=window.setTimeout(()=>display.update({notice:''}),4500);
  }
  function status(message:string,warning=false){
    get('status').textContent=message;
    get('status').classList.toggle('warning',warning);
  }
  function clearRunner(){
    display.controls.execution?.actions.dispose();
    display.update({execution:undefined,playback:undefined});
  }
  function replace(p:Project,view:View='diagram',origin:'new'|'example'|'restored'|'file'='file'){
    if(origin!=='restored')session.fresh();
    btn('check-copy').hidden=true;
    display.update({notice:''});
    clearRunner();generation++;
    p=resolveFlow(p);edits=history(p);saved=origin==='new'||origin==='restored'?'':encode(p);
    display.dispatch({type:'open',view});
    draw(-1);
    if(origin==='new'||origin==='file')session.checkpoint();
  }
  function confirmReplace(){
    if(!dirty()||window.confirm(ui.discardProject))return true;
    notify(ui.kept);
    return false;
  }
  function projectName(create:boolean){
    display.update({dialog:{type:'project',create,name:create?'MyAlgorithm':project().name,submit:name=>{
      if(create){if(confirmReplace())replace({name,names:[],blocks:[]},'diagram','new');}
      else commit({...project(),name});
    }}});
  }
  function showExamples(){
    display.update({dialog:{type:'examples',open:p=>{if(confirmReplace())replace(p,'diagram','example');}}});
  }
  async function chooseFile(){
    if(!files)return get<HTMLInputElement>('file').click();
    try{
      const raw=await files.open();
      if(raw!==null)openProject(raw);
    }catch{window.alert(ui.openFailed);}
  }
  async function readFile(f:File){
    const raw=f.size<=500000?await f.text().catch(()=>''):'';
    openProject(raw);
  }
  function openProject(raw:string){
    const p=decode(raw);
    if(!p){window.alert(ui.openFailed);return;}
    if((!changed(display.controls.draft)&&raw===encode(project()))||confirmReplace())replace(p);
  }
  btn('check-copy').onclick=()=>session.show(true);
  async function saveCopy(){
    const data=encode(project());
    if(files){
      try{
        if(!await files.save(project().name,data))return '';
        session.verifyCopy(data);
        notify(ui.saved);
        return ui.saved;
      }catch{notify(ui.saveFailed);return ui.saveFailed;}
    }
    const link=document.createElement('a');
    link.download=project().name+'.flow';
    link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    btn('check-copy').hidden=!display.controls.shared&&!display.controls.storageWarning;
    notify(ui.downloadRequested);
    return ui.verifyDownload;
  }
  window.addEventListener('beforeunload',e=>{if(!leaving&&dirty()){e.preventDefault();e.returnValue=true;}});
  function commit(p:Project,index=selected()){
    edits.commit(resolveFlow(p));draw(index);
    session.checkpoint();
  }
  function editVariable(old='',constant=false){
    display.update({dialog:{type:'symbol',project:project(),old,constant,commit}});
  }
  function insertAt(index:number,scope:string){
    display.update({dialog:{type:'insert',choose:kind=>edit(kind,index,undefined,scope)}});
  }
  function edit(kind:Block['kind'],index:number,existing?:Block,scope=existing?.scope??''){
    if(!existing&&project().blocks.length>=256){
      display.update({dialog:undefined});status(ui.blockLimit,true);return;
    }
    // The printed source is regenerated after a commit. Restore focus to
    // the matching instruction in the view that opened the dialog.
    const fromSource=source.contains(document.activeElement);
    display.update({dialog:{
      type:'instruction',kind,index,existing,scope,project:project(),commit:next=>commit(next,index),
      restoreFocus:existing?()=>{
        const {view}=display.current;
        const host=view==='source'||(view==='split'&&fromSource)?source:tree;
        host.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus();
      }:undefined,
    }});
  }
  function move(from:number,gap:number,scope:string){
    const next=relocate(project().blocks,from,gap,scope);
    if(next)commit({...project(),blocks:next.blocks},next.index);
    else status(ui.moveInside,true);
  }
  const diagram:DiagramActions={
    select,insertAt,move,
    edit(index){
      const block=project().blocks[index];
      if(block&&display.current.mode==='edit')edit(block.kind,index,block);
    },
    copy(index){
      const p=project(),end=display.controls.diagram?.ends[index];
      if(end===undefined||p.blocks.length+end-index>256)return;
      commit({...p,blocks:duplicate(p.blocks,index)},end);
    },
    remove(index){
      const p=project(),end=display.controls.diagram?.ends[index];
      if(end===undefined)return;
      commit({...p,blocks:p.blocks.filter((_,i)=>i<index||i>=end)},-1);
    },
    drag(item){drag=item;},
    dragging:()=>drag!==undefined,
    drop(index,scope){
      const item=drag;drag=undefined;
      if(display.current.mode!=='edit')return;
      if(typeof item==='number')move(item,index,scope);
      else if(item)edit(item,index,undefined,scope);
    },
  };
  function reveal(i:number){
    root.querySelectorAll<HTMLElement>(`[data-index="${i}"]`).forEach(n=>n.scrollIntoView({block:'nearest',inline:'nearest'}));
  }
  function select(i:number){
    if(display.current.mode!=='edit')return;
    const selectedId=project().blocks[i]?.id;
    display.update({selectedId,...(selectedId&&!phone()?{folded:false}:{})});
    revealCurrent();
  }
  function draw(index=selected(),draft?:SourceDraft,result=compile(draft?.preview??project(),locale)){
    drag=undefined;
    const p=draft?.preview??project();
    const selectedId=display.current.mode==='edit'?p.blocks[index]?.id:undefined;
    display.update({project:p,draft,dirty:hasChanges(draft),
      listing:result.ok&&!draft?sourceListing(result.program):undefined,canUndo:edits.canUndo,canRedo:edits.canRedo,
      diagram:diagramModel(p.blocks,result,generation),selectedId,playback:undefined});
    get('count').textContent=ui.counts(p.blocks.length, p.names.length);
    if(draft)status(draft.issue?ui.previewHint:ui.applyHint,!!draft.issue);
    else if(result.ok)status(p.blocks.length?ui.selectHint:p.names.length?ui.firstHint:ui.startHint);
    else status(ui.instructionError(result.index+1,result.message),true);
    revealCurrent();
  }
  function revealCurrent(){
    if(running()&&display.controls.playback?.terminal){
      for(const host of [tree,source]){
        host.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      return;
    }
    const index=running()?indexOf(display.controls.playback?.activeId):selected();
    if(index<0)return;
    reveal(index);
    if(display.current.mode==='edit')get('selection').scrollIntoView({block:'nearest'});
  }
  function setView(view:View){
    display.dispatch({type:'view',view});
    revealCurrent();
  }
  function layout(){
    if(!home())revealCurrent();
  }
  function beginCode(recovered?:string,lastValid=project()){
    const original=display.controls.listing?.text;
    if(original===undefined||display.current.mode!=='edit')return;
    const draft=sourceDraft(project(),original,recovered??original,lastValid,locale);
    display.dispatch({type:'mode',mode:'source'});
    draw(-1,draft);
  }
  function finishCode(apply:boolean){
    const {draft}=display.controls;
    if(!draft||apply&&draft.issue)return;
    if(!apply&&changed(draft)&&!confirm(ui.discardSource))return;
    if(apply&&changed(draft))edits.commit(draft.preview);
    display.dispatch({type:'mode',mode:'edit'});
    draw(-1);btn('edit-code').focus();
    session.checkpoint();
  }
  const sourceActions:SourceActions={
    begin:()=>beginCode(),finish:finishCode,
    change(text){
      const previous=display.controls.draft;
      if(!previous||text===previous.text)return;
      const draft=sourceDraft(project(),previous.original,text,previous.preview,locale);
      if(draft.issue){
        display.update({draft,dirty:hasChanges(draft)});
        status(ui.previewHint,true);
      }else draw(-1,draft);
      session.checkpoint(true);
    },
  };
  function execute(){
    if(running()){
      const {playback}=display.controls;
      const failed=playback?.fault?indexOf(playback.activeId):-1;
      clearRunner();
      display.dispatch({type:'mode',mode:'edit'});
      draw(failed);return;
    }
    const p=project(),result=compile(p,locale);
    if(!result.ok){setView('diagram');select(result.index);status(ui.instructionError(result.index+1, result.message),true);return;}
    if(!p.blocks.length){status(ui.empty,true);return;}
    display.dispatch({type:'mode',mode:'run'});draw(-1,undefined,result);
    root.querySelector('aside')!.scrollTop=0;
    const routesFor=diagramPlayback(p.blocks);
    runner(result.program,execution=>{
      const {activeId,history,terminal,fault}=execution;
      const routes=routesFor(history),last=display.controls.playback;
      const playback=last?.activeId===activeId&&last.routes===routes&&last.terminal===terminal&&last.fault===fault
        ?last:{activeId,routes,terminal,fault};
      status(execution.message,execution.warning);
      display.update({playback,execution});
      if(!execution.inspection)revealCurrent();
    });
  }
  // Header, keyboard shortcuts and the phone menu use the same commands.
  function command(id:Command){
    if(id==='more'||id==='session'||id==='examples'||id==='new'||id==='open')display.controls.execution?.actions.pause();
    if(id==='session')return void session.projects();
    if(id==='shared')return session.toggle();
    if(id==='home'){
      if(confirmReplace()){leaving=true;location.reload();}
      return;
    }
    if(editingSource())return;
    switch(id){
      case 'new':return projectName(true);
      case 'open':return void chooseFile();
      case 'examples':return showExamples();
      case 'language':if(!running())display.onLanguage();return;
    }
    if(home())return;
    switch(id){
      case 'save':return void saveCopy();
      case 'more':return display.update({dialog:{type:'more'}});
      case 'execute':return execute();
    }
    if(running())return;
    switch(id){
      case 'name':return projectName(false);
      case 'declare':return editVariable();
      case 'constant':return editVariable('',true);
      case 'append-step':return insertAt(project().blocks.length,'');
      case 'undo':case 'redo':
        if(!(id==='undo'?edits.canUndo:edits.canRedo))return;
        edits[id]();draw(-1);session.checkpoint();
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||root.querySelector('dialog[open]'))return;
    if(editingSource()){
      if(e.key==='Escape'){e.preventDefault();finishCode(false);}
      if(e.ctrlKey||e.metaKey){
        if(e.key==='Enter'){e.preventDefault();finishCode(true);}
        if(e.key.toLowerCase()==='s'){e.preventDefault();finishCode(true);if(!editingSource())command('save');}
      }
      return;
    }
    if(!running()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&e.target instanceof HTMLElement&&
      e.target.matches('#tree [data-index], #source [data-index]')){
      const i=Number(e.target.dataset.index);
      const next=({ArrowDown:i+1,ArrowUp:i-1,Home:0,End:project().blocks.length-1} as Record<string,number>)[e.key];
      if(next!==undefined){
        e.preventDefault();
        const container=tree.contains(e.target)?tree:source;
        const node=container.querySelector<HTMLElement>(`[data-index="${next}"]`);
        if(node){select(next);node.focus({preventScroll:true});}
        return;
      }
    }
    if(e.key==='Escape'&&running()){e.preventDefault();command('execute');return;}
    if(!running()&&e.key==='F2'&&!home()){
      const i=e.target instanceof HTMLElement&&e.target.dataset.index!==undefined?Number(e.target.dataset.index):selected();
      const b=project().blocks[i];
      if(b){e.preventDefault();select(i);edit(b.kind,i,b);}
      return;
    }
    if(home()||!(e.ctrlKey||e.metaKey)||e.target instanceof HTMLInputElement)return;
    const shortcuts:Record<string,Command>={s:'save',y:'redo',z:e.shiftKey?'redo':'undo'};
    const id=shortcuts[e.key.toLowerCase()];
    if(id){e.preventDefault();command(id);}
  });
  return {
    dirty,setView,layout,command,readFile,openProject,
    back(){
      if(home())return false;
      // Going home keeps autosaved source drafts. The normal Home command
      // asks for confirmation if local storage has not secured the changes.
      command(running()?'execute':'home');
      return true;
    },
    insert(kind:Block['kind']){edit(kind,project().blocks.length);},
    diagram,source:sourceActions,
    editVariable,
    refreshLanguage(){
      if(!home())draw();
      layout();
    },
  };
}
