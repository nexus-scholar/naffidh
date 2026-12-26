import {useLayoutEffect,useMemo,useRef} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';
import {literalType} from '../core/values.ts';
import {statements} from '../core/identity.ts';
import {instruction} from '../language/print.ts';
import {display,type Execution} from '../editors/runner.ts';
import {useModal} from './dialog-frame.tsx';

type Props={run:Execution};
function declarations({program}:Execution){
  return [...(program.constants??[]),...program.variables];
}

// Only scroll the rack, so the chart and controls stay in place. A resize
// includes returning from the screen tab and rotating a phone.
export function Memory({run,expanded=false}:Props&{expanded?:boolean}){
  const rack=useRef<HTMLDivElement>(null);
  const cells=declarations(run),last=run.history.at(-1);
  const active=last&&!run.fault&&!run.prompt;
  const compact=!expanded&&cells.length>=3;
  useLayoutEffect(()=>{
    const el=rack.current!;
    function reveal(){
      const cell=el.querySelector<HTMLElement>('.changed');
      if(!cell||!el.clientHeight)return;
      const y=cell.offsetTop;
      if(y<el.scrollTop||y+cell.offsetHeight>el.scrollTop+el.clientHeight)
        el.scrollTop=Math.max(0,y-8);
    }
    reveal();
    const observer=new ResizeObserver(reveal);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[last,active]);
  return <div id={expanded?'memory-list':'cells'} ref={rack} class={compact?'compact-cells':''}
    role={cells.length?'list':undefined} aria-label={ui.memory} tabIndex={cells.length?0:undefined}>
    {!cells.length&&<small>{ui.emptyMemory}</small>}
    {cells.map(cell=>{
      const key=cell.name.toUpperCase(),constant='literal' in cell;
      const type=constant?literalType(cell.literal):cell.type;
      const value=run.memory[key];
      const changed=active&&last.before[key]!==value;
      return <div key={key} role="listitem" class={'cell'+(changed?' changed':'')+(constant?' constant':'')}
        title={changed?`${ui.changed}: \u2066${display(last.before[key])} → ${display(value)}\u2069`:ui[type]}>
        <div class="cell-label"><bdi dir="ltr">{cell.name}</bdi>
          <small dir="ltr">{constant?'CONST ':''}{type}</small></div>
        <div class="cell-value">
          {changed&&<span class="change-marker" role="img" aria-label={ui.changed}>★</span>}
          <bdi dir="auto" aria-label={value===null?ui.unset:undefined}>{display(value)}</bdi>
        </div>
      </div>;
    })}
  </div>;
}

export function Monitor({run}:Props){
  const screen=useRef<HTMLOutputElement>(null);
  const lines=run.output.map(display).join('\n');
  useLayoutEffect(()=>{
    const el=screen.current!;
    const follow=()=>{el.scrollTop=el.scrollHeight;};
    follow();
    const observer=new ResizeObserver(follow);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[lines]);
  const writing=!run.fault&&!run.prompt&&run.history.at(-1)?.output!=null;
  return <section id="monitor" class={!run.output.length?'blank':writing?'writing':''}>
    <h2>{ui.outputScreen}</h2>
    <output ref={screen} tabIndex={0} id="results" aria-label={ui.outputScreen} dir="ltr">{lines}</output>
  </section>;
}

export function MemoryDialog({run}:Props){
  const ref=useModal(),close=()=>run.actions.inspect();
  const last=run.history.at(-1);
  const changed=last&&!run.prompt&&!run.fault&&Object.keys(last.after).some(k=>last.before[k]!==last.after[k]);
  return <dialog ref={ref} id="memory-dialog" aria-labelledby="memory-title"
    onCancel={e=>{e.preventDefault();close();}}>
    <div class="dialog-title">
      <h2 id="memory-title">{ui.memory} · <bdi dir="ltr">{run.program.name}</bdi></h2>
      <button id="memory-close" onClick={close}>{ui.close} ×</button>
    </div>
    <Memory run={run} expanded/>
    <div class="memory-foot"><span>{ui.stepAt(run.history.length)}</span>
      {changed&&<span>★ {ui.changed}</span>}</div>
  </dialog>;
}

/** Build rows only while the table is open, from committed events only. */
export function TraceDialog({run}:Props){
  const ref=useModal(),scroll=useRef<HTMLDivElement>(null);
  const close=()=>run.actions.inspect();
  useLayoutEffect(()=>{scroll.current!.scrollTop=scroll.current!.scrollHeight;},[]);
  const rows=useMemo(()=>{
    const columns=declarations(run);
    const labels=new Map(Array.from(statements(run.program.body),s=>[s.id,instruction(s)]));
    return <table aria-label={ui.trace} dir="ltr">
      <thead><tr>{[ui.step,ui.instruction,...columns.map(c=>c.name),ui.output].map((title,i)=>
        <th key={i} scope="col" dir="auto">{title}</th>)}</tr></thead>
      <tbody>{run.history.map((step,i)=>
        <tr key={i}>
          <td><button aria-label={ui.stepAt(i+1)} onClick={()=>run.actions.seek(i+1)}>{i+1}</button></td>
          <td>{labels.get(step.nodeId)}
            {step.phase&&<> · <bdi>{ui[step.phase]} {step.iteration}</bdi></>}
            {(step.branch||step.phase)&&` → ${display(step.value)}`}</td>
          {columns.map(c=>{
            const k=c.name.toUpperCase(),value=step.after[k],changed=value!==step.before[k];
            return <td key={k} dir="auto" class={changed?'delta':undefined}
              title={changed?`${display(step.before[k])} → ${display(value)}`:undefined}>{display(value)}</td>;
          })}
          <td dir="auto">{display(step.output)}</td>
        </tr>)}</tbody>
    </table>;
  },[run]);
  return <dialog ref={ref} id="trace-dialog" aria-labelledby="trace-title"
    onCancel={e=>{e.preventDefault();close();}}>
    <div class="dialog-title">
      <h2 id="trace-title">{ui.trace} · <bdi dir="ltr">{run.program.name}</bdi></h2>
      <button id="trace-close" onClick={close}>{ui.close} ×</button>
    </div>
    <div id="trace-scroll" ref={scroll} tabIndex={0}>
      {rows}{!run.history.length&&<p dir="auto">{ui.traceEmpty}</p>}
    </div>
    {!!run.history.length&&<div id="trace-note"><span>{ui.traceJump}</span><span>{ui.traceChanges}</span></div>}
  </dialog>;
}
