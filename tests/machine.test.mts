import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMachine} from '../src/core/machine.ts';
import {run} from '../src/core/run.ts';
import type {Program} from '../src/core/model.ts';

const program:Program={
  name:'Interactive',variables:[{name:'X',type:'INTEGER'}],
  body:[
    {id:'prompt',kind:'write',expression:{kind:'integer',value:10}},
    {id:'first',kind:'read',target:'X'},
    {id:'echo',kind:'write',expression:{kind:'name',name:'X'}},
    {id:'second',kind:'read',target:'X'},
    {id:'last',kind:'write',expression:{kind:'name',name:'X'}},
  ],
};

test('READ suspends without consuming a step and resumes the same execution',()=>{
  const m=createMachine(program);
  assert.equal(m.getState().status,'ready');
  assert.throws(()=>m.provideInput(9));
  const first=m.step();
  assert.equal(first.status,'waiting');
  assert.equal(first.target,'X');
  assert.equal(first.nodeId,'first');
  assert.equal(first.memory.X,null);
  assert.deepEqual(m.step(),first);
  const read=m.provideInput(0);
  assert.equal(read.steps.length,2);
  assert.equal(read.memory.X,0);
  const second=m.runUntilPause();
  assert.equal(second.status,'waiting');
  assert.equal(second.nodeId,'second');
  assert.equal(second.steps[2].output,0);
  assert.equal(second.steps[0],first.steps[0]);
  assert.equal(first.steps.length,1);
  assert(Object.isFrozen(first.steps));
  assert.equal(m.provideInput(-2).memory.X,-2);
  const done=m.step();
  assert.equal(done.status,'done');
  assert.deepEqual(done.steps.map(s=>s.output),[10,null,0,null,-2]);
  assert.deepEqual(m.step(),done);
  assert.deepEqual(run(program,[0,-2]),{status:'done',steps:done.steps});
});

test('machines are independent and faults preserve the committed prefix',()=>{
  const a=createMachine(program),b=createMachine(program);
  const prior=a.runUntilPause([5]);
  assert.equal(prior.memory.X,5);
  assert.equal(b.getState().steps.length,0);
  const failed=a.provideInput(1.5);
  assert.equal(failed.status,'error');
  assert.equal(failed.code,'INVALID_INTEGER');
  assert.equal(failed.memory,prior.memory);
  assert.deepEqual(failed.steps,prior.steps);
  assert.deepEqual(a.runUntilPause([7]),failed);
});

test('exact budget finishes; event 1001 never requests input',()=>{
  const body=Array.from({length:1000},(_,i)=>({...program.body[0],id:String(i)}));
  assert.equal(run({...program,body},[]).status,'done');
  const limited=createMachine({...program,body:[...body,program.body[1]]}).runUntilPause();
  assert.equal(limited.status,'limited');
  assert.equal(limited.nodeId,'first');
  assert.equal(limited.steps.length,1000);
});
