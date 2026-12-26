import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {Statement,Program,Expression} from '../src/core/model.ts';
import {createMachine} from '../src/core/machine.ts';
import {run} from '../src/core/run.ts';
import {frame} from '../src/playback/frame.ts';
import {compile,decode,encode,fromProgram,rename,references} from '../src/editors/workspace.ts';
import {print} from '../src/language/print.ts';

const n=(value:number):Expression=>({kind:'integer',value});
const ref=(name:string):Expression=>({kind:'name',name});
const program=(...body:Statement[]):Program=>({name:'Count',variables:['I','J','X','N'].map(name=>({name,type:'INTEGER'})),body});
const write:Statement={id:'w',kind:'write',expression:ref('I')};
const count:Statement={kind:'for',counter:'I',lower:n(1),upper:n(2),body:[write],id:'f'};
const start:Statement={kind:'assign',target:'X',id:'a',expression:n(1)};
const read:Statement={kind:'read',id:'r',target:'N'};
const inc:Statement={...start,id:'inc',expression:{kind:'binary',op:'+',left:ref('X'),right:n(1)}};
const repeat:Statement={id:'loop',kind:'while',condition:{kind:'binary',op:'<=',left:ref('X'),right:ref('N')},body:[inc]};
test('WHILE includes final false test and uses current memory',()=>{
  for(const limit of [0,1,2,20]){
    const result=run(program(read,start,repeat),[limit]);
    assert.equal(result.status,'done');
    const tests=result.steps.filter(s=>s.nodeId==='loop');
    assert.deepEqual(tests.map(s=>s.value),[...Array(limit).fill(true),false]);
    assert.equal(tests.at(-1)?.after.X,limit+1);
    assert(tests.every(t=>t.after===t.before));
  }
});
test('FOR zero, one and several passes have distinct phases and stable source IDs',()=>{
  for(const limit of [0,1,4]){
    const p=program({...count,upper:n(limit)});
    const result=run(p,[]);
    assert.equal(result.status,'done');
    assert.deepEqual(result.steps.map(s=>s.phase??s.kind),['init',...Array(limit).fill(['test','write','increment']).flat(),'test']);
    assert.equal(result.steps.at(-1)?.value,false);
    assert.equal(result.steps.at(-1)?.after.I,limit+1);
    assert.deepEqual(frame(p,result,result.steps.length).output,Array.from({length:limit},(_,i)=>i+1));
    assert.deepEqual(frame(p,result,1).output,[]);
  }
});
test('bounds captured before counter mutation; failed bound and overflow never commit',()=>{
  const p=program({...start,target:'I',expression:n(3)},{...count,upper:ref('I')});
  assert.equal(run(p,[]).steps.at(-1)?.after.I,4);
  const changing=program(read,{...count,upper:ref('N'),body:[{...start,target:'N'},write]});
  assert.equal(run(changing,[5]).steps.at(-1)?.after.I,6);
  const failed=run(program({...count,upper:ref('N')}),[]);
  assert(failed.status==='error');assert.equal(failed.steps.length,0);
  const max=n(Number.MAX_SAFE_INTEGER);
  const overflow=run(program({...count,lower:max,upper:max}),[]);
  assert(overflow.status==='error');assert.equal(overflow.code,'INVALID_INTEGER');
  assert.equal(overflow.steps.length,3);assert.equal(overflow.steps.at(-1)?.after.I,Number.MAX_SAFE_INTEGER);
});
test('nested FOR/WHILE/IF pause and resume without consuming skipped reads',()=>{
  const inner:Statement={...count,counter:'J',id:'inner',body:[
    {kind:'if',id:'if',condition:{kind:'binary',op:'=',left:ref('I'),right:ref('J')},thenBody:[read]},
  ]};
  const p=program(start,{...count,body:[inner,{...repeat,body:[inc]}]});
  const machine=createMachine(p);
  assert.equal(machine.runUntilPause().status,'waiting');
  const again=machine.runUntilPause([2]);assert.equal(again.status,'waiting');
  assert.equal(again.memory.X,3);assert.equal(again.memory.I,2);
  const done=machine.runUntilPause([4]);assert.equal(done.status,'done');
  assert.equal(done.memory.X,5);assert.equal(done.memory.I,3);assert.equal(done.memory.J,3);
  assert.deepEqual(done.steps,run(p,[2,4]).steps);
  assert.deepEqual(done.steps.filter(s=>s.kind==='if').map(s=>s.value),[true,false,false,true]);
});
test('counter protection includes nested inactive arms and ends at loop exit',()=>{
  for(const bad of [{...read,target:'i'},{...start,target:'I'},{...count,id:'again'}]){
    const p=program({...count,body:[{id:'d',kind:'if',condition:{kind:'boolean',value:false},thenBody:[bad]}]});
    const result=run(p,[]);assert(result.status==='error');assert.equal(result.code,'PROTECTED_COUNTER');
    assert.equal(result.nodeId,bad.id);assert.equal(result.steps.length,0);
  }
  assert.equal(run(program(count,{...start,target:'I'}),[]).status,'done');
  for(const bad of [{...repeat,condition:n(1)},{...count,lower:{kind:'real' as const,value:1.2}}]){
    const result=run(program(bad),[]);assert(result.status==='error');assert.equal(result.code,'TYPE_MISMATCH');
  }
});
test('empty bodies share exact global budget; no input requested at event 1001',()=>{
  const endless=run(program({...repeat,body:[],condition:{kind:'boolean',value:true}}),[]);
  assert.equal(endless.status,'limited');assert.equal(endless.steps.length,1000);
  const exact={...count,upper:n(499),body:[]};
  assert.equal(run(program(exact),[]).status,'done');
  const blocked=run(program(exact,read),[]);assert(blocked.status==='limited');
  assert.equal(blocked.steps.length,1000);assert.equal(blocked.nodeId,'r');
});
test('v4 preserves nested scopes, upper-bound references, ranges and incomplete drafts',()=>{
  const p=fromProgram(program(read,{...count,upper:ref('N'),body:[start,repeat]}));
  assert.deepEqual(decode(encode(p)),p);
  assert.deepEqual(references(p,'N'),[1,2,4]);
  const next=rename(p,'N','Limit')!;
  const result=compile(next);assert(result.ok);
  const printed=print(result.program);
  assert.match(printed.text,/FOR I ← 1 TO Limit DO[\s\S]*WHILE X <= Limit DO[\s\S]*ENDWHILE;\n  ENDFOR;/);
  assert.equal(printed.ranges.size,5);
  next.blocks[1].upper='';assert.deepEqual(decode(encode(next)),next);assert(!compile(next).ok);
  delete next.blocks[1].upper;assert.equal(decode(encode(next)),null);
});
