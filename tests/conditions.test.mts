import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMachine} from '../src/core/machine.ts';
import {run} from '../src/core/run.ts';
import type {Program,Statement,Expression} from '../src/core/model.ts';
import {print} from '../src/language/print.ts';
import {compile,encode,decode,fromProgram} from '../src/editors/workspace.ts';
import {outline,duplicate,relocate} from '../src/editors/structure.ts';
import {resolveFlow} from '../src/editors/inference.ts';

const n=(value:number):Expression=>({kind:'integer',value});
const x:Expression={kind:'name',name:'X'};
const read:Statement={kind:'read',id:'r',target:'X'};
const yes:Statement={kind:'assign',id:'a',target:'Y',expression:n(1)};
const no:Statement={...yes,id:'b',expression:n(0)};
const write:Statement={kind:'write',id:'w',expression:{kind:'name',name:'Y'}};
const decision:Statement={kind:'if',id:'d',condition:{kind:'binary',op:'>',left:x,right:n(0)},thenBody:[yes],elseBody:[no]};
const program=(...body:Statement[]):Program=>({name:'Sign',variables:[{name:'X',type:'INTEGER'},{name:'Y',type:'INTEGER'}],body});

test('one Boolean event selects an arm and merges without an extra event',()=>{
  for(const input of [-1,0,1]){
    const result=run(program(read,decision,write),[input]);
    assert.equal(result.status,'done');
    assert.deepEqual(result.steps.map(s=>s.nodeId),['r','d',input>0?'a':'b','w']);
    const step=result.steps[1];
    assert.equal(step.branch,input>0?'then':'else');
    assert.equal(step.value,input>0);
    assert.equal(step.before,step.after);
    assert.deepEqual(result.steps.map(s=>s.output),[null,null,null,Number(input>0)]);
  }
});
test('nested READ suspends only on the selected path and resumes both continuations',()=>{
  const inner:Statement={...decision,id:'inner',thenBody:[{...read,id:'q',target:'Y'}],elseBody:undefined};
  const p=program(read,{...decision,thenBody:[inner,{...write,id:'inside'}]},write);
  const m=createMachine(p);
  const waiting=m.runUntilPause([2]);
  assert.equal(waiting.status,'waiting');
  assert.deepEqual(waiting.steps.map(s=>s.nodeId),['r','d','inner']);
  assert.equal(m.provideInput(9).status,'ready');
  const done=m.runUntilPause();
  assert.deepEqual(done.steps.map(s=>s.output),[null,null,null,null,9,9]);
  assert.equal(done.steps[2],waiting.steps[2]);
  assert.deepEqual(run(p,[0]).steps.map(s=>s.nodeId),['r','d','b','w']);
  const printed=print(p);
  assert.match(printed.text,/THEN\n    IF X > 0 THEN\n      READ\(Y\);\n    ENDIF;/);
  for(const [id,expected] of [['q','READ(Y);'],['inner','IF X > 0 THEN']]){
    const range=printed.ranges.get(id)!;
    assert.equal(printed.text.slice(range.start,range.end),expected);
  }
});
test('unselected faults stay dormant; structural and type errors are rejected before input',()=>{
  const skip={...decision,thenBody:[write],elseBody:undefined};
  const result=run(program(read,skip,{...write,id:'end',expression:x}),[0]);
  assert.equal(result.status,'done');assert.equal(result.steps[1].branch,'skip');
  const fault=run(program(read,skip),[1]);
  assert(fault.status==='error');assert.equal(fault.code,'UNINITIALIZED');assert.equal(fault.steps.length,2);
  for(const [bad,code] of [
    [{...decision,condition:n(1)},'TYPE_MISMATCH'],
    [{...decision,elseBody:[yes]},'INVALID_ID'],
    [{...decision,elseBody:[{...no,target:'Z'}]},'UNDECLARED'],
  ] as const){
    const state=run(program(read,bad),[]);
    assert(state.status==='error');assert.equal(state.code,code);assert.equal(state.steps.length,0);
  }
  assert.throws(()=>print(program(decision,yes)),/INVALID_ID/);
});
test('nested decisions share the global step budget',()=>{
  const body=Array.from({length:999},(_,i):Statement=>({...write,id:`w${i}`,expression:n(i)}));
  const p=program({...decision,condition:{kind:'boolean',value:true},thenBody:body},read);
  const result=run(p,[]);
  assert(result.status==='limited');assert.equal(result.nodeId,'r');assert.equal(result.steps.length,1000);
});
test('structured drafts reject orphan scopes, preserve subtrees and constrain Boolean inputs',()=>{
  const p=fromProgram(program(read,decision,write));
  assert.deepEqual(decode(encode(p)),p);
  const blocks=duplicate(p.blocks,1);
  assert.equal(blocks.length,8);assert(outline(blocks));
  assert.equal(blocks[5].scope,blocks[4].id+':then');
  assert.equal(relocate(blocks,1,2,'b2:then'),null);
  assert.equal(relocate(blocks,1,8,'')!.blocks.at(-1)?.scope,'b2:else');
  const broken={...p,blocks:p.blocks.filter(b=>b.kind!=='if')};
  assert.equal(decode(encode(broken)),null);assert(!compile(broken).ok);
  p.blocks[1].expression='X';
  assert(!compile(p).ok);
  const inferred=resolveFlow({...p,declarations:[{type:'INTEGER',auto:true},{type:'INTEGER'}]});
  assert.equal(inferred.declarations![0].type,'BOOLEAN');assert(compile(inferred).ok);
});
