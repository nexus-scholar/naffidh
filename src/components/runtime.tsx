import {useLayoutEffect,useRef,useState} from 'preact/hooks';
import type {Execution} from '../editors/runner.ts';
import {ui} from '../i18n/locale.ts';
import {Memory,MemoryDialog,Monitor,TraceDialog} from './execution-panels.tsx';

type View='memory'|'screen';
const sizes=['closed','normal','large'] as const;
type Size=typeof sizes[number];

function AllCells({run}:{run:Execution}){
  const count=run.program.variables.length+(run.program.constants?.length??0);
  return count<3?null:<button class="all-cells" aria-haspopup="dialog"
    title={ui.allCells} aria-label={`${ui.allCells} (${count})`}
    onClick={()=>run.actions.inspect('memory')}>{ui.all} ({count})</button>;
}

function SheetHandle({size,resize}:{size:Size;resize:(size:Size)=>void}){
  const start=useRef(0),moved=useRef(false);
  const action=size==='closed'?ui.openPanel:size==='normal'?ui.expandPanel:ui.collapsePanel;
  function move(by:number){resize(sizes[Math.max(0,Math.min(2,sizes.indexOf(size)+by))]);}
  return <button id="sheet-handle" aria-expanded={size!=='closed'} aria-label={action}
    title={action} aria-controls="cells monitor"
    onPointerDown={e=>{
      start.current=e.clientY;moved.current=false;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerUp={e=>{
      const dy=e.clientY-start.current;
      if(Math.abs(dy)<18)return;
      moved.current=true;move(-Math.sign(dy));
    }}
    onKeyDown={e=>{
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();move(e.key==='ArrowUp'?1:-1);
      }
    }}
    onClick={e=>{
      if(!moved.current||!e.detail)resize(sizes[(sizes.indexOf(size)+1)%3]);
      moved.current=false;
    }}><span/></button>;
}

export function Runtime({run,phone}:{run:Execution;phone:boolean}){
  const {prompt,actions,cursor,terminal,inspection}=run;
  const input=useRef<HTMLInputElement>(null),step=useRef<HTMLButtonElement>(null);
  const slider=useRef<HTMLInputElement>(null);
  const [size,resize]=useState<Size>('normal');
  const [pinned,pin]=useState(false);
  const [choice,choose]=useState<{at:number;view:View}>();
  const automatic=run.history.at(-1)?.output!=null?'screen':'memory';
  const view=choice&&(pinned||choice.at===cursor)?choice.view:automatic;
  const pinLabel=pinned?ui.followRun:ui.pinPanel;
  const end=terminal==='END'||run.fault;
  const trace=()=>actions.inspect('trace');
  useLayoutEffect(()=>{
    const viewport=window.visualViewport;
    if(!phone||!viewport)return;
    const root=document.getElementById('workspace')!;
    function sizeForKeyboard(){
      if(viewport?.scale===1&&document.activeElement===input.current&&viewport.height<innerHeight-80)
        root.style.setProperty('--keyboard-height',`${viewport.height}px`);
      else root.style.removeProperty('--keyboard-height');
    }
    viewport.addEventListener('resize',sizeForKeyboard);
    root.addEventListener('focusin',sizeForKeyboard);
    root.addEventListener('focusout',sizeForKeyboard);
    return ()=>{
      viewport.removeEventListener('resize',sizeForKeyboard);
      root.removeEventListener('focusin',sizeForKeyboard);
      root.removeEventListener('focusout',sizeForKeyboard);
      root.style.removeProperty('--keyboard-height');
    };
  },[phone]);
  function pick(view:View){
    choose({at:cursor,view});
    if(size==='closed')resize('normal');
  }
  useLayoutEffect(()=>{
    if(inspection)return;
    if(prompt)input.current?.focus();
    if(!pinned&&choice&&choice.at!==cursor)choose(undefined);
  },[run]);
  function advance(control?:'step'|'play',raw=input.current?.value??''){
    const fromInput=document.activeElement===input.current;
    actions.advance(raw,control);
    if(!input.current||!step.current||!slider.current)return;
    if(input.current.closest('[hidden]')&&(fromInput||step.current.disabled)){
      const next=step.current.disabled?(phone?document.getElementById('back'):slider.current):step.current;
      next?.focus({preventScroll:true});
    }
  }
  return <div id="runtime" data-sheet={size} data-viewing={view} data-steps={run.history.length}
    class={prompt?'awaiting':''}>
    <div id="detail">{run.warning&&run.message}</div>
    <div id="inputs" hidden={!prompt}>
      <label dir="ltr"><span>{prompt&&`READ(${prompt.target})`}</span>
        <input key={run.generation} ref={input} dir="auto" autoComplete="off" placeholder={prompt?.hint}
          aria-describedby="status" aria-invalid={run.invalid||undefined}
          maxLength={prompt?.type==='STRING'?512:256}
          onInput={actions.editInput}
          onKeyDown={e=>{
            if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!e.repeat)advance();}
          }}/>
      </label>
      <div class="keys" dir="ltr" hidden={prompt?.type!=='BOOLEAN'}>
        {['TRUE','FALSE'].map(v=><button key={v} onClick={()=>advance(undefined,v)}>{v}</button>)}
      </div>
    </div>
    <input id="cursor" ref={slider} type="range" min={0} max={run.max} value={cursor} dir="ltr"
      aria-label={ui.cursor} aria-valuetext={terminal??ui.stepAt(cursor)}
      onInput={e=>actions.seek(e.currentTarget.valueAsNumber)}/>
    <div class="row">
      <button id="play" disabled={end} onClick={()=>advance('play')}>{run.playing?ui.pause:ui.play}</button>
      <button id="step" ref={step} disabled={end} onClick={()=>advance('step')}>{ui.step}</button>
      <button id="back" disabled={!cursor} onClick={()=>actions.seek(cursor-1)}>{ui.back}</button>
      <button id="restart" title={ui.restart} aria-label={ui.restart} onClick={actions.restart}>↻</button>
    </div>
    <div id="sheet-tools">
      <SheetHandle size={size} resize={resize}/>
      <div id="sheet-tabs">
        <button id="tab-memory" aria-controls="cells" aria-pressed={view==='memory'&&size!=='closed'}
          onClick={()=>pick('memory')}>{ui.memory}</button>
        <button id="tab-screen" class={run.output.length?'has-output':''} aria-controls="monitor"
          aria-pressed={view==='screen'&&size!=='closed'} onClick={()=>pick('screen')}>{ui.screen}</button>
        <button id="tab-trace" aria-label={ui.trace} aria-haspopup="dialog" onClick={trace}>{ui.traceTab}</button>
        <button id="pin-panel" aria-label={pinLabel} title={pinLabel} aria-pressed={pinned}
          onClick={()=>{pin(!pinned);pick(pinned?automatic:view);}}>
          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m14 3 7 7-3 1-4 4-1 5-9-9 5-1 4-4zM8.5 15.5 3 21"/>
          </svg>
        </button>
      </div>
      <AllCells run={run}/>
    </div>
    <h2>{ui.memory}<AllCells run={run}/></h2>
    <Memory run={run}/>
    <Monitor run={run}/>
    <div id="no-write" role="status" hidden={terminal!=='END'||!!run.output.length}>{ui.noWrite}</div>
    <button id="trace-open" aria-haspopup="dialog" onClick={trace}>{ui.trace}</button>
    {inspection==='trace'&&<TraceDialog run={run}/>}
    {inspection==='memory'&&<MemoryDialog run={run}/>}
  </div>;
}
