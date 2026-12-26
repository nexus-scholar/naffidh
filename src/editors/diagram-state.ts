import {statements} from '../core/identity.ts';
import type {Step} from '../core/model.ts';
import {instruction} from '../language/print.ts';
import {arm,outline,type Block} from './structure.ts';
import type {compile} from './workspace.ts';

function draftLabel(block:Block){
  const value=block.expression||'?';
  switch(block.kind){
    case 'for':return `FOR ${block.target} ← ${value} TO ${block.upper||'?'} DO`;
    case 'while':return `WHILE ${value} DO`;
    case 'read':return `READ(${block.target})`;
    case 'assign':return `${block.target} ← ${value}`;
    case 'write':return `WRITE(${value})`;
    case 'if':return value;
  }
}

/** Indices belong to this particular edit. Stable block ids identify nodes
 * across edits, and are also the ids used by the interpreter. */
export function diagramModel(blocks:readonly Block[],result:ReturnType<typeof compile>,generation:number){
  const {children,ends}=outline(blocks)!;
  const flat=result.ok?[...statements(result.program.body)]:undefined;
  const labels=blocks.map((block,i)=>flat&&block.kind!=='if'?instruction(flat[i]):draftLabel(block));
  const indices=new Map(blocks.map((block,i)=>[block.id,i]));
  // Empty arms still have a +. An empty ELSE starts *after* the entire THEN
  // subtree, even when both arms share the same insertion index.
  const lastGap=new Map<string,number>([['',blocks.length]]);
  for(const [i,block] of blocks.entries()){
    if(block.kind==='if'){
      const then=arm(block.id,'then'),otherwise=arm(block.id,'else');
      lastGap.set(then,children.get(otherwise)![0]??ends[i]);
      lastGap.set(otherwise,ends[i]);
    }else if(block.kind==='for'||block.kind==='while'){
      lastGap.set(arm(block.id,'body'),ends[i]);
    }
  }
  return {blocks,indices,children,ends,lastGap,labels,generation,issue:result.ok?undefined:result};
}
export type DiagramModel=ReturnType<typeof diagramModel>;

export function selectionTools(model:DiagramModel,id:string){
  const index=model.indices.get(id);
  if(index===undefined)return;
  const {blocks,children,ends}=model;
  const block=blocks[index],scope=block.scope??'';
  const siblings=children.get(scope)!,at=siblings.indexOf(index);
  const end=ends[index];
  return {
    index,block,scope,end,group:end>index+1,canCopy:blocks.length+end-index<=256,
    up:at>0?siblings[at-1]:undefined,
    down:at+1<siblings.length?ends[siblings[at+1]]:undefined,
    error:model.issue?.index===index?model.issue.message:undefined,
  };
}

export type Route='then'|'else'|'init'|'repeat'|'increment'|'exit';
export type Routes=ReadonlyMap<string,Route>;
export type Playback={activeId:string|null;routes:Routes;terminal?:'START'|'END';fault?:boolean};

/** Project only the supplied prefix of the runner's history. Entering a
 * loop iteration hides decisions left behind by earlier iterations. */
export function diagramPlayback(blocks:readonly Block[]){
  const ancestors=new Map<string,string[]>();
  for(const block of blocks){
    const owner=block.scope?.split(':')[0];
    ancestors.set(block.id,owner?[...ancestors.get(owner)!,owner]:[]);
  }
  const hasRoutes=blocks.some(b=>b.kind==='if'||b.kind==='for'||b.kind==='while');
  let previous:Routes=new Map();
  return (history:readonly Step[]):Routes=>{
    if(!hasRoutes)return previous;
    const latest=new Map<string,Route>(),entered=new Set<string>();
    for(let j=history.length-1;j>=0;j--){
      const step=history[j];
      if(!step.phase&&!step.branch)continue;
      if(ancestors.get(step.nodeId)?.some(parent=>entered.has(parent)))continue;
      if(step.phase==='init'||step.phase==='test'&&step.value)entered.add(step.nodeId);
      if(latest.has(step.nodeId))continue;
      if(step.branch)latest.set(step.nodeId,step.branch==='then'?'then':'else');
      if(step.phase)latest.set(step.nodeId,step.phase==='test'?(step.value?'repeat':'exit'):step.phase);
    }
    if(previous.size!==latest.size||[...latest].some(([id,value])=>previous.get(id)!==value))previous=latest;
    return previous;
  };
}
