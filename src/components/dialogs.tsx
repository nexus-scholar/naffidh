import {useRef,useState} from 'preact/hooks';
import {ui,locale,exampleTitle} from '../i18n/locale.ts';
import {double} from '../algorithms/double.ts';
import {library} from '../algorithms/library.ts';
import {identifier,fromProgram,declarations} from '../editors/workspace.ts';
import type {Command,Controls,ControlActions,DialogRequest} from '../editors/controls.ts';
import type {ViewState} from '../editors/view-state.ts';
import {declarationLabel,instructions} from './tools.tsx';
import {DialogFrame} from './dialog-frame.tsx';
import {InstructionDialog} from './instruction-dialog.tsx';
import {SymbolDialog} from './symbol-dialog.tsx';
import {SessionDialog} from './session-dialog.tsx';
import {ProjectsDialog} from './projects-dialog.tsx';

type Props={state:ViewState;controls:Controls;actions:ControlActions};
type Form<T extends DialogRequest['type']>=Extract<DialogRequest,{type:T}>&{close:()=>void};

function ProjectDialog({create,name,submit,close}:Form<'project'>){
  const input=useRef<HTMLInputElement>(null);
  const [value,setValue]=useState(name);
  const [error,setError]=useState('');
  function confirm(){
    if(!identifier(value.trim())){
      setError(ui.invalidName);
      input.current?.focus();
      return;
    }
    submit(value.trim());
    close();
  }
  return <DialogFrame title={create?ui.newAlgorithm:ui.algorithmName} onConfirm={confirm} error={error} close={close}>
    <label>{ui.algorithmName}<input ref={input} data-initial="true" dir="ltr" autoComplete="off" spellcheck={false}
      maxLength={32} value={value} onInput={e=>{setValue(e.currentTarget.value);setError('');}}/></label>
  </DialogFrame>;
}

function ExamplesDialog({open,close}:Form<'examples'>){
  const list=useRef<HTMLSelectElement>(null);
  const examples=[{title:ui.double,program:double},...library.map(e=>({title:exampleTitle(e),program:e.program}))];
  return <DialogFrame title={ui.library} close={close} onConfirm={()=>{
    open(fromProgram(examples[list.current!.selectedIndex].program));
    close();
  }}>
    <select ref={list} aria-label={ui.example}>{examples.map((example,i)=>
      <option key={i}>{example.title}</option>)}</select>
  </DialogFrame>;
}

function MoreDialog({state,controls,actions}:Props){
  const {project,canRedo}=controls;
  const list=declarations(project);
  function option(id:Command,label:string){
    return <button data-tool={id} disabled={id==='redo'&&!canRedo} onClick={()=>{
      actions.dismiss();actions.onCommand(id);
    }}>{label}</button>;
  }
  return <DialogFrame title={ui.tools} notation="more" close={actions.dismiss}>
    {option('session',ui.projects)}{option('save',ui.saveCopy)}
    {controls.execution&&<button data-tool="trace" onClick={()=>{
      actions.dismiss();controls.execution?.actions.inspect('trace');
    }}>{ui.trace}</button>}
    {state.mode!=='run'&&<>
      {option('language',locale==='ar'?'English':'الْعَرَبِيَّةُ')}
      {option('open',ui.open)}{option('new',ui.newProject)}{option('examples',ui.examples)}
      {option('declare',ui.variable)}{option('constant',ui.constant)}{option('redo',ui.redoTool)}
      {project.names.map((name,i)=><button key={name} data-tool="variable" onClick={()=>{
        actions.dismiss();actions.onVariable(name,list[i].literal!==undefined);
      }}><bdi dir="ltr">{name} · {declarationLabel(list[i])}</bdi></button>)}
    </>}
  </DialogFrame>;
}

export function Dialogs(props:Props){
  const {controls:{dialog},actions:{dismiss:close},state:{phone}}=props;
  if(!dialog)return null;
  switch(dialog.type){
    case 'project':return <ProjectDialog {...dialog} close={close}/>;
    case 'examples':return <ExamplesDialog {...dialog} close={close}/>;
    case 'symbol':return <SymbolDialog {...dialog} close={close}/>;
    case 'instruction':return <InstructionDialog request={dialog} phone={phone} close={close}/>;
    case 'more':return <MoreDialog {...props}/>;
    case 'session':return <SessionDialog panel={dialog.panel}/>;
    case 'projects':return <ProjectsDialog panel={dialog.panel} home={props.state.mode==='home'}
      goHome={()=>props.actions.onCommand('home')}/>;
    case 'insert':return <DialogFrame title={phone?ui.insertHere:ui.addInstruction} notation="+" close={close}>
      {instructions.map(([kind,notation])=><button key={kind} data-insert={kind}
        onClick={()=>dialog.choose(kind)}>{ui[kind]}<bdi dir="ltr">{notation}</bdi></button>)}
    </DialogFrame>;
  }
}
