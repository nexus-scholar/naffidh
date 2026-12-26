import {locale,ui} from '../i18n/locale.ts';
import {double} from '../algorithms/double.ts';
import {instruction} from '../language/print.ts';
import {EditorTools} from './tools.tsx';
import {Navigation,PhoneBar} from './navigation.tsx';
import {SidebarDivider} from './sidebar.tsx';
import {Dialogs} from './dialogs.tsx';
import {DiagramCanvas} from './diagram-canvas.tsx';
import {SelectionTools} from './diagram.tsx';
import {SourceView} from './source-view.tsx';
import {CodeEditor} from './code-editor.tsx';
import {Runtime} from './runtime.tsx';
import type {ViewState} from '../editors/view-state.ts';
import type {Controls,ControlActions} from '../editors/controls.ts';

type ShellProps={state:ViewState;controls:Controls;actions:ControlActions};

// Preact owns pane visibility and interaction locks. Controller-owned slots
// stay mounted so view changes preserve selection, draft text and execution.
export function Shell(props:ShellProps){
  const {state,controls,actions}=props;
  return <>
  <ProjectHeader {...props}/>
  <div id="storage-warning" role="alert" hidden={!controls.storageWarning}>{controls.storageWarning&&ui.unavailable}</div>
  <Home hidden={state.mode!=='home'} controls={controls} onCommand={actions.onCommand}/>
  <Editor {...props}/>
  <Dialogs {...props}/>
  </>;
}

function SaveState({controls}:{controls:Controls}){
  const label=controls.shared?ui.sharedShort:controls.sessionLabel==='session'?'':ui[controls.sessionLabel];
  return <span class="save-state" role="status" hidden={!label}>{label}</span>;
}

function ProjectHeader({state,controls,actions:{onCommand,onFile}}:ShellProps){
  const locked=state.mode==='source';
  return <header>
    <div class="logo">
      <svg aria-hidden="true" width="36" height="36" viewBox="0 0 128 128" fill="#fffdf7">
        <path d="M29 60v9c0 17 12 27 29 27h12c17 0 29-10 29-27V44" fill="none" stroke="#fffdf7" stroke-width="12"/>
        <circle cx="29" cy="58" r="12"/>
        <rect x="87" y="31" width="24" height="24" rx="6"/>
        <rect x="52" y="33" width="24" height="24" rx="4" transform="rotate(45 64 45)" fill="#f3d495"/>
      </svg>
      {locale==='ar'?'نَفِّذْ':'Naffidh'}
    </div>
    <div id="project-actions" role="group" aria-label={ui.tools} inert={locked}>
      <button id="new" onClick={()=>onCommand('new')}>{ui.newProject}</button>
      <button id="open" onClick={()=>onCommand('open')}>{ui.open}</button>
      <button id="examples" onClick={()=>onCommand('examples')}>{ui.examples}</button>
      <input id="file" type="file" accept=".flow,application/json" hidden onChange={event=>{
        const input=event.currentTarget,file=input.files?.[0];
        input.value='';
        if(file)onFile(file);
      }}/>
      <button id="save" hidden={state.mode==='home'} onClick={()=>onCommand('save')}>{ui.saveCopy}</button>
    </div>
    <button id="session" data-state={controls.sessionLabel} aria-haspopup="dialog"
      onClick={()=>onCommand('session')}>{ui.projects}</button>
    {state.mode!=='home'&&(!state.phone||locked)&&<SaveState controls={controls}/>}
    <button id="language" onClick={()=>onCommand('language')} inert={locked} disabled={state.mode==='run'} lang={locale==='ar'?'en':'ar'} dir="auto">
      {locale==='ar'?'English':'الْعَرَبِيَّةُ'}
    </button>
    <span id="notice" role="status" hidden={!controls.notice}>{controls.notice}</span>
  </header>;
}

function Home({hidden,controls,onCommand}:{hidden:boolean;controls:Controls;onCommand:ControlActions['onCommand']}){
  const {shared,storageWarning}=controls;
  return <div id="home" hidden={hidden}>
    <div>
      <strong><span class="home-name">{locale==='ar'?'نَفِّذْ':'Naffidh'} · </span>{ui.editor}</strong>
      <h1>{ui.headline}</h1>
      <p>{ui.intro}</p>
      <div class="home-actions">
        <button data-link="new" class="primary" onClick={()=>onCommand('new')}>{ui.create}</button>
        <button data-link="projects" hidden={shared} onClick={()=>onCommand('session')}>{ui.projects}</button>
        <button data-link="open" onClick={()=>onCommand('open')}>{ui.openFile}</button>
        <button data-link="examples" onClick={()=>onCommand('examples')}>{ui.library}</button>
      </div>
      <div class="device-choice">
        <label><input type="checkbox" id="shared-device" checked={shared} aria-describedby="device-info"
          onChange={e=>{e.currentTarget.checked=shared;onCommand('shared');}}/>{ui.sharedDevice}</label>
        <small id="device-info">{shared?ui.sharedHint:storageWarning?ui.sharedShort:ui.projectsHint}</small>
      </div>
    </div>
    <div class="hero"><ol id="sample" dir="ltr" aria-label={ui.sample}>
      {double.body.map(s=><li key={s.id}>{instruction(s)}</li>)}
    </ol></div>
  </div>;
}

function Editor({state,controls,actions}:ShellProps){
  const {view,mode,phone}=state;
  const running=mode==='run',locked=mode==='source';
  const {project,dirty,canUndo,canRedo,folded}=controls;
  const {onCommand,onView,onToggle,onInsert,onDrag,onVariable}=actions;
  const navigation={state,name:project.name,dirty:dirty&&controls.sessionLabel!=='sessionPending',canUndo,canRedo,folded,onCommand,onView,onToggle};
  return <div id="editor" hidden={mode==='home'}>
    <Navigation {...navigation}/>
    <div id="panes" class={view==='split'?'split':''} data-folded={folded&&mode==='edit'&&!phone?'':undefined}>
      <aside id="sidebar" hidden={locked}>
        <div id="tools" hidden={running}>
          <EditorTools project={project} onInsert={onInsert} onDrag={onDrag} onVariable={onVariable}/>
          <SelectionTools model={controls.diagram} selectedId={mode==='edit'?controls.selectedId:undefined}
            actions={actions.diagram} phone={phone}/>
        </div>
        {controls.execution?<Runtime run={controls.execution} phone={phone}/>:<div id="runtime" hidden/>}
      </aside>
      <SidebarDivider state={state} folded={folded}/>
      <DiagramCanvas state={state} controls={controls} actions={actions.diagram}/>
      <SourceView state={state} controls={controls} actions={actions}/>
      <CodeEditor draft={locked?controls.draft:undefined} actions={actions.source}/>
    </div>
    <footer><button id="check-copy" hidden aria-haspopup="dialog">{ui.verify}</button>
      {phone&&!locked&&<SaveState controls={controls}/>}
      <span id="status" role="status"></span><span id="count"></span></footer>
    <PhoneBar {...navigation}/>
  </div>;
}
