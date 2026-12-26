import {useState} from 'preact/hooks';
import {locale,ui} from '../i18n/locale.ts';
import {arm,loop} from '../editors/structure.ts';
import {selectionTools,type DiagramModel,type Playback} from '../editors/diagram-state.ts';
import type {DiagramActions} from '../editors/controls.ts';

type Chart={
  model:DiagramModel;actions:DiagramActions;running:boolean;
  selectedId?:string;playback?:Playback;
};
type Position={chart:Chart;index:number};

function Terminal({label,active}:{label:'START'|'END';active:boolean}){
  return <div class={active?'terminal current':'terminal'} aria-current={active?'step':undefined}>{label}</div>;
}

function InsertionGap({chart:{actions,running,model},index,scope}:Position&{scope:string}){
  const [over,setOver]=useState(false);
  if(running)return <div class="gap"/>;
  const first=!model.blocks.length;
  return <div class={over?'gap over':'gap'}
    onDragOver={event=>{
      if(!actions.dragging())return;
      event.preventDefault();
      if(!over)setOver(true);
    }}
    onDragLeave={event=>{
      if(!(event.relatedTarget instanceof Node&&event.currentTarget.contains(event.relatedTarget)))setOver(false);
    }}
    onDrop={event=>{
      event.preventDefault();
      setOver(false);
      actions.drop(index,scope);
    }}>
    <button type="button" class={first?'first-step':undefined} dir={first?(locale==='ar'?'rtl':'ltr'):undefined}
      aria-label={first?undefined:ui.insertAt(index+1)} onClick={()=>actions.insertAt(index,scope)}>
      {first?ui.firstStep:'+'}
    </button>
  </div>;
}

function InstructionNode({chart,index}:Position){
  const {model,actions,running,selectedId,playback}=chart;
  const {id,kind}=model.blocks[index];
  const selected=!running&&id===selectedId;
  const current=running&&!playback?.terminal&&id===playback?.activeId;
  const completed=running&&playback?.terminal==='END'&&id===playback.activeId;
  const problem=running?current&&playback?.fault:model.issue?.index===index;
  const shape=kind==='if'||kind==='while'?'decision':kind==='for'?'counted':
    kind==='read'||kind==='write'?'io':'';
  const classes=['node',shape,selected&&'selected',current&&'current',completed&&'completed',problem&&'problem'].filter(Boolean).join(' ');
  return <button type="button" class={classes} data-index={index} data-block={id}
    aria-current={current?'step':undefined} aria-pressed={running?undefined:selected}
    aria-invalid={problem||undefined} disabled={running} draggable={!running}
    onClick={()=>actions.select(index)} onDblClick={()=>actions.edit(index)}
    onDragStart={event=>{
      actions.drag(index);
      event.dataTransfer?.setData('text/plain',String(index));
    }}
    onDragEnd={()=>actions.drag(undefined)}>
    <span>{model.labels[index]}</span>
  </button>;
}

function Branches({chart,index}:Position){
  const {id}=chart.model.blocks[index];
  return <div class="fork" data-owner={id}>
    {(['then','else'] as const).map(side=>{
      const scope=arm(id,side);
      return <div key={side} class={chart.playback?.routes.get(id)===side?'lane taken':'lane'} data-scope={scope}>
        <strong>{side==='then'?ui.yes:ui.no}</strong>
        <Sequence chart={chart} scope={scope}/>
      </div>;
    })}
  </div>;
}

function LoopNode({chart,index}:Position){
  const {id}=chart.model.blocks[index],scope=arm(id,'body');
  return <div class="loop" data-loop={id} data-phase={chart.playback?.routes.get(id)??''}>
    <div class="loop-header"><InstructionNode chart={chart} index={index}/><strong>{ui.exit}</strong></div>
    <div class="loop-body" data-scope={scope}><strong>{ui.repeat}</strong><Sequence chart={chart} scope={scope}/></div>
  </div>;
}

// Keep the original sibling layout: the SVG layer measures gaps and lanes
// directly, and the last gap in a branch stretches to the join.
function BlockGroup({chart,index}:Position){
  const block=chart.model.blocks[index];
  return <>
    <InsertionGap chart={chart} index={index} scope={block.scope??''}/>
    {loop(block)?<LoopNode chart={chart} index={index}/>:<InstructionNode chart={chart} index={index}/>}
    {block.kind==='if'&&<Branches chart={chart} index={index}/>}
  </>;
}

function Sequence({chart,scope}:{chart:Chart;scope:string}){
  const {blocks,children,lastGap}=chart.model;
  return <>
    {children.get(scope)!.map(index=><BlockGroup key={blocks[index].id} chart={chart} index={index}/>)}
    <InsertionGap chart={chart} index={lastGap.get(scope)!} scope={scope}/>
  </>;
}

export function Flowchart(chart:Chart){
  return <>
    <Terminal label="START" active={chart.running&&chart.playback?.terminal==='START'}/>
    <Sequence chart={chart} scope=""/>
    <Terminal label="END" active={chart.running&&chart.playback?.terminal==='END'}/>
  </>;
}

export function SelectionTools({model,selectedId,actions,phone}:{
  model?:DiagramModel;selectedId?:string;actions:DiagramActions;phone:boolean;
}){
  const tools=model&&selectedId?selectionTools(model,selectedId):undefined;
  if(!tools)return <div id="selection"/>;
  const {index,block,scope,up,down,group,canCopy,error}=tools;
  return <div id="selection">
    <h2>{ui[block.kind]} · {index+1}
      {phone&&<button type="button" aria-label={ui.closeTools} onClick={()=>actions.select(-1)}>×</button>}
    </h2>
    {error&&<div id="detail">{error}</div>}
    <div class="row">
      <button type="button" onClick={()=>actions.edit(index)}>{ui.edit}</button>
      <button type="button" title={ui.up} aria-label={ui.up} disabled={up===undefined}
        onClick={()=>up!==undefined&&actions.move(index,up,scope)}>↑</button>
      <button type="button" title={ui.down} aria-label={ui.down} disabled={down===undefined}
        onClick={()=>down!==undefined&&actions.move(index,down,scope)}>↓</button>
      <button type="button" disabled={!canCopy} onClick={()=>actions.copy(index)}>{ui.copy}</button>
      <button type="button" onClick={()=>actions.remove(index)}>{group?ui.deleteGroup:ui.remove}</button>
    </div>
    <small>{ui.shortcuts}</small>
  </div>;
}
