import {useMemo} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';
import type {Controls,ControlActions} from '../editors/controls.ts';
import type {ViewState} from '../editors/view-state.ts';

type Props={state:ViewState;controls:Controls;actions:ControlActions};

export function SourceView({state,controls,actions}:Props){
  const {diagram,listing,selectedId,playback}=controls;
  const running=state.mode==='run';
  const hidden=state.view==='diagram'||state.mode==='source';
  const issue=diagram?.issue;
  const rows=useMemo(()=>listing?.lines.map(({line,id,terminal},number)=>{
    if(id===undefined){
      const current=running&&terminal!==undefined&&terminal===playback?.terminal;
      return <div key={`line-${number}`} class={current?'current':undefined}
        aria-current={current?'step':undefined}>{line}</div>;
    }
    const index=diagram!.indices.get(id)!;
    const selected=!running&&selectedId===id;
    const current=running&&!playback?.terminal&&playback?.activeId===id;
    const problem=current&&playback?.fault;
    return <button key={id} type="button" data-index={index} disabled={running}
      class={current?(problem?'current problem':'current'):selected?'selected':undefined}
      aria-pressed={running?undefined:selected} aria-current={current?'step':undefined}
      aria-invalid={problem||undefined} onClick={()=>actions.diagram.select(index)}>{line}</button>;
  }),[listing,diagram,selectedId,playback,running,actions]);
  return <div id="source" dir="ltr" hidden={hidden}>
    {issue?<div class="source-error" dir="auto">
      {ui.instructionError(issue.index+1,issue.message)}
      {issue.index>=0&&<button type="button" onClick={()=>actions.diagram.edit(issue.index)}>{ui.editInstruction}</button>}
    </div>:<>
      {!running&&listing&&<button type="button" id="edit-code" onClick={actions.source.begin}>{ui.editSource}</button>}
      {rows}
    </>}
  </div>;
}
