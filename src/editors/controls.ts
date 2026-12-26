import type {Block} from './structure.ts';
import type {Project} from './workspace.ts';
import type {View} from './view-state.ts';
import type {DiagramModel,Playback} from './diagram-state.ts';
import type {Execution} from './runner.ts';
import type {SourceDraft,SourceListing} from './source-state.ts';

export type Command='new'|'open'|'examples'|'save'|'session'|'language'|'name'|
  'undo'|'redo'|'execute'|'more'|'append-step'|'declare'|'constant'|'shared'|'home';
export type SessionLabel='session'|'sessionPending'|'sessionSaved'|'sessionWarning';

export type ProjectEntry={
  id:string;name:string;time:number;draft:boolean;damaged:boolean;revision:number;
};
export type ProjectsPanel={
  items:readonly ProjectEntry[];busy:boolean;error:string;shared:boolean;active:string;
  open:(id:string)=>void;remove:(id:string)=>void;close:()=>void;advanced:()=>void;
};
export type SessionPanel={
  home:boolean;editing:boolean;ending:boolean;focusVerify:boolean;shared:boolean;
  sessionKey:string;info:string;error:string;verification:string;
  code:string;copies:string[];
  changeCode:(code:string)=>void;lookup:()=>void;restore?:(index:number)=>void;
  exportCopy:()=>void;verifyFile:(file:File)=>void;
  end:()=>void;close:()=>void;
};

export type InstructionRequest={
  type:'instruction';kind:Block['kind'];index:number;existing?:Block;scope:string;
  project:Project;commit:(project:Project)=>void;restoreFocus?:()=>void;
};
export type DialogRequest=
  | {type:'project';create:boolean;name:string;submit:(name:string)=>void}
  | {type:'examples';open:(project:Project)=>void}
  | {type:'insert';choose:(kind:Block['kind'])=>void}
  | {type:'more'}
  | {type:'projects';panel:ProjectsPanel}
  | {type:'symbol';project:Project;old:string;constant:boolean;commit:(project:Project)=>void}
  | InstructionRequest
  | {type:'session';panel:SessionPanel};

// The controller publishes the existing project reference. History and draft
// contents remain in the workspace; no second editable copy lives in Preact.
export type Controls=Readonly<{
  project:Project;
  diagram?:DiagramModel;
  listing?:SourceListing;
  draft?:SourceDraft;
  selectedId?:string;
  playback?:Playback;
  execution?:Execution;
  dirty:boolean;
  canUndo:boolean;
  canRedo:boolean;
  folded:boolean;
  notice:string;
  sessionLabel:SessionLabel;
  storageWarning:boolean;
  shared:boolean;
  dialog?:DialogRequest;
}>;

export type DiagramActions={
  select:(index:number)=>void;
  edit:(index:number)=>void;
  insertAt:(index:number,scope:string)=>void;
  move:(index:number,gap:number,scope:string)=>void;
  copy:(index:number)=>void;
  remove:(index:number)=>void;
  drag:(item:Block['kind']|number|undefined)=>void;
  dragging:()=>boolean;
  drop:(index:number,scope:string)=>void;
};

export type SourceActions={
  begin:()=>void;
  change:(text:string)=>void;
  finish:(apply:boolean)=>void;
};

export type ControlActions={
  diagram:DiagramActions;
  source:SourceActions;
  onCommand:(command:Command)=>void;
  onView:(view:View)=>void;
  onToggle:()=>void;
  onFile:(file:File)=>void;
  onInsert:(kind:Block['kind'])=>void;
  onDrag:(kind:Block['kind']|undefined)=>void;
  onVariable:(name:string,constant:boolean)=>void;
  dismiss:()=>void;
};
