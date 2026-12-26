import {ui} from '../i18n/locale.ts';
import {declarations,type Declaration,type Project} from '../editors/workspace.ts';
import type {ControlActions} from '../editors/controls.ts';

export const instructions=[
  ['read','READ'],['assign','←'],['write','WRITE'],
  ['if','IF'],['for','FOR'],['while','WHILE']
] as const;

export function declarationLabel(d:Declaration):string{
  return `${d.literal!==undefined?'CONST · ':d.auto?'AUTO · ':''}${d.type}`;
}

type ToolsProps=Pick<ControlActions,'onInsert'|'onDrag'|'onVariable'>&{project:Project};
export function EditorTools({project,onInsert,onDrag,onVariable}:ToolsProps){
  const list=declarations(project);
  return <div id="tool-list">
    <h2 id="palette-title">{ui.instructions}</h2>
    <p class="placement">{ui.place} <bdi>+</bdi> {ui.placeEnd}</p>
    <div id="palette" role="group" aria-labelledby="palette-title">
      {instructions.map(([kind,notation])=>
        <button key={kind} data-kind={kind} draggable
          onClick={()=>onInsert(kind)}
          onDragStart={event=>{
            event.dataTransfer?.setData('text/plain',kind);
            onDrag(kind);
          }}
          onDragEnd={()=>onDrag(undefined)}>
          <span>{ui[kind]}</span> <bdi dir="ltr">{notation}</bdi>
        </button>)}
    </div>
    <h2>{ui.names}</h2>
    <div class="symbols-panel">
      <div class="add-names">
        <button id="declare" onClick={()=>onVariable('',false)}>{ui.variable}</button>
        <button id="constant" onClick={()=>onVariable('',true)}>{ui.constant}</button>
      </div>
      <div id="vars">{project.names.map((name,i)=>{
        const d=list[i],constant=d.literal!==undefined;
        return <button key={name} dir="ltr" onClick={()=>onVariable(name,constant)}>
          <bdi>{name}</bdi><small>{declarationLabel(d)}</small>
        </button>;
      })}</div>
    </div>
  </div>;
}
