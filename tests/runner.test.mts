import {test} from 'node:test';
import assert from 'node:assert/strict';
import {double} from '../src/algorithms/double.ts';
import {runner,type Execution} from '../src/editors/runner.ts';

test('Trace selection and replay expose only the selected prefix, including zero',()=>{
  let view!:Execution;
  runner(double,next=>{view=next;});
  const {advance,seek,inspect,restart}=view.actions;
  assert.equal(view.terminal,'START');
  assert.equal(view.prompt?.target,'X');
  advance('0');advance('');advance('');
  assert.equal(view.terminal,'END');
  assert.deepEqual(view.output,[0]);
  inspect('trace');
  seek(1);
  assert.equal(view.inspection,undefined);
  assert.deepEqual(view.memory,{X:0,Y:null});
  assert.deepEqual(view.output,[]);
  assert.equal(view.history.length,1);
  advance('99');advance('');
  assert.deepEqual(view.output,[0]);
  restart();
  assert.equal(view.max,0);
  assert.equal(view.memory.X,null);
});

test('Inspecting a pending READ cancels autoplay, preserves retries and accepts a new input',()=>{
  let view!:Execution;
  runner(double,next=>{view=next;});
  const {advance,inspect,editInput}=view.actions;
  advance('','play');
  inspect('trace');inspect();
  advance('bad');
  assert(view.invalid);
  editInput();
  assert(!view.invalid);
  advance('7');
  assert(!view.playing);
  assert.equal(view.memory.X,7);
  assert.equal(view.history.length,1);
});

test('Opening a panel cancels the scheduled tick; a fault never adds a trace row',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let view!:Execution;
  runner(double,next=>{view=next;});
  const {advance,inspect,seek}=view.actions;
  advance(String(Number.MAX_SAFE_INTEGER),'play');
  assert(view.playing);
  inspect('trace');
  t.mock.timers.tick(1100);
  assert.equal(view.cursor,1);
  assert(!view.playing);
  inspect();
  advance('');
  assert(view.fault);
  assert.equal(view.activeId,'double-x');
  assert.equal(view.history.length,1);
  seek(1);
  assert(!view.fault);
  assert.equal(view.activeId,'read-x');
  assert.equal(view.memory.Y,null);
});
