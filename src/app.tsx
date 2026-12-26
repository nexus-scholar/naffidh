import {render} from 'preact';
import {Shell} from './components/shell.tsx';
import {initLocale,switchLanguage} from './i18n/locale.ts';
import {startWorkspace,type DesktopFiles} from './integrations/workspace.ts';
import {initialViewState,transition,type ViewAction} from './editors/view-state.ts';
import type {Controls,ControlActions} from './editors/controls.ts';

export function mount(files?:DesktopFiles){
  const root=document.querySelector<HTMLElement>('#workspace')!;
  initLocale();
  const small=matchMedia('(max-width:600px), (max-width:940px) and (max-height:500px)');
  let state=initialViewState(small.matches);
  let controls:Controls={
    project:{name:'',names:[],blocks:[]},dirty:false,canUndo:false,canRedo:false,
    folded:false,notice:'',sessionLabel:'session',storageWarning:false,shared:false,
  };
  const actions:ControlActions={
    onCommand:command=>editor.command(command),
    onView:view=>editor.setView(view),
    onToggle:()=>update({folded:!controls.folded}),
    onFile:file=>editor.readFile(file),
    onInsert:kind=>editor.insert(kind),
    onDrag:kind=>editor.diagram.drag(kind),
    source:{
      begin:()=>editor.source.begin(),
      change:text=>editor.source.change(text),
      finish:apply=>editor.source.finish(apply),
    },
    diagram:{
      select:index=>editor.diagram.select(index),
      edit:index=>editor.diagram.edit(index),
      insertAt:(index,scope)=>editor.diagram.insertAt(index,scope),
      move:(index,gap,scope)=>editor.diagram.move(index,gap,scope),
      copy:index=>editor.diagram.copy(index),
      remove:index=>editor.diagram.remove(index),
      drag:item=>editor.diagram.drag(item),
      dragging:()=>editor.diagram.dragging(),
      drop:(index,scope)=>editor.diagram.drop(index,scope),
    },
    onVariable:(name,constant)=>editor.editVariable(name,constant),
    dismiss(){
      const {dialog}=controls;
      update({dialog:undefined});
      if(dialog?.type==='instruction')dialog.restoreFocus?.();
    },
  };
  // Commit the shell synchronously before the controller focuses an input or
  // measures the diagram. Keep all editor hosts mounted across view changes.
  function present(){
    root.classList.toggle('phone',state.phone);
    render(<Shell state={state} controls={controls} actions={actions}/>,root);
  }
  function update(patch:Partial<Controls>){
    const keys=Object.keys(patch) as (keyof Controls)[];
    if(keys.every(key=>patch[key]===controls[key]))return;
    controls={...controls,...patch};
    present();
  }
  function dispatch(action:ViewAction){
    const next=transition(state,action);
    if(next===state)return;
    state=next;
    present();
  }
  function onLanguage(){
    switchLanguage();
    controls={...controls,notice:''};
    present();
    editor.refreshLanguage();
  }
  present();
  const editor=startWorkspace(root,{
    get current(){return state;},
    get controls(){return controls;},
    dispatch,update,onLanguage,
  },files);
  small.addEventListener('change',()=>{
    // These two controls switch parents at the phone breakpoint. Keep a
    // keyboard user's place when Preact mounts their replacements.
    const focused=document.activeElement?.id;
    dispatch({type:'phone',phone:small.matches});
    editor.layout();
    if(focused==='undo'||focused==='execute'){
      root.querySelector<HTMLButtonElement>('#'+focused)?.focus({preventScroll:true});
    }
  });
  return editor;
}
