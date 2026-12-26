import {ui} from '../i18n/locale.ts';
import type {ViewState} from '../editors/view-state.ts';
import type {ControlActions,Controls} from '../editors/controls.ts';

type NavigationProps=Pick<Controls,'dirty'|'canUndo'|'canRedo'|'folded'>&
  Pick<ControlActions,'onToggle'|'onView'|'onCommand'>&{state:ViewState;name:string};

function Undo({state,canUndo,onCommand}:NavigationProps){
  return <button id="undo" title={ui.undo} aria-label={ui.undoLabel} data-label={ui.undoLabel}
    disabled={state.mode==='run'||!canUndo} onClick={()=>onCommand('undo')}>↶</button>;
}

function Execute({state,onCommand}:NavigationProps){
  if(state.phone&&state.mode==='run')return <button id="execute" aria-label={ui.backToEdit}
    title={ui.backToEdit} onClick={()=>onCommand('execute')}>
    <svg id="leave-run" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12H4m7-7-7 7 7 7"/>
    </svg>
  </button>;
  return <button id="execute" class="primary" onClick={()=>onCommand('execute')}>
    {state.mode==='run'?ui.backToEdit:ui.run}
  </button>;
}

export function Navigation(props:NavigationProps){
  const {state,name,dirty,canRedo,folded,onToggle,onView,onCommand}=props;
  const {view,mode,phone}=state;
  const running=mode==='run',locked=mode==='source';
  return <nav inert={locked}>
    <button id="toggle-tools" hidden={phone||mode!=='edit'} aria-controls="sidebar" aria-expanded={!folded}
      title={folded?ui.showTools:ui.hideTools} onClick={onToggle}>{ui.toolPanel}</button>
    {phone&&running&&<Execute {...props}/>}
    <button id="name" hidden={phone&&running} dir="ltr" title={name} disabled={running} onClick={()=>onCommand('name')}>{name}{dirty?' •':''}</button>
    {!phone&&<Undo {...props}/>}
    <button id="redo" title={ui.redo} aria-label={ui.redoLabel} data-label={ui.redoLabel}
      disabled={running||!canRedo} onClick={()=>onCommand('redo')}>↷</button>
    <div id="views">
      {(['diagram','split','source'] as const).map(choice=>
        <button key={choice} data-view={choice} aria-pressed={view===choice} onClick={()=>onView(choice)}>{ui[choice]}</button>)}
    </div>
    {!phone&&<Execute {...props}/>}
    <button id="more" aria-haspopup="dialog" aria-label={ui.tools} title={ui.tools} onClick={()=>onCommand('more')}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {[5,12,19].map(x=><circle key={x} cx={x} cy="12" r="2"/>)}
      </svg>
    </button>
  </nav>;
}

export function PhoneBar(props:NavigationProps){
  const {state,onCommand}=props;
  const {phone,mode}=state;
  const running=mode==='run',locked=mode==='source';
  return <div id="phone-bar" hidden={!phone||running} inert={locked}>
    {phone&&<Undo {...props}/>}
    <button id="append-step" hidden={running} title={ui.appendStep} aria-haspopup="dialog" onClick={()=>onCommand('append-step')}>
      <span aria-hidden="true">+</span>{ui.add}
    </button>
    {phone&&!running&&<Execute {...props}/>}
  </div>;
}
