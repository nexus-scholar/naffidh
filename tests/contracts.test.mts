import assert from 'node:assert/strict';
import { test } from 'node:test';
import { double } from '../src/algorithms/double.ts';
import { library } from '../src/algorithms/library.ts';
import { run } from '../src/core/run.ts';
import { print } from '../src/language/print.ts';
import { frame } from '../src/playback/frame.ts';
import { parseExpression } from '../src/language/parse-expression.ts';

test('source ranges and execution reject the same ambiguous node identities', () => {
  for (const id of [' ',double.body[0].id]) {
    const program = {...double,body:[double.body[0],{...double.body[1],id}]};
    assert.throws(() => print(program), /INVALID_ID/);
    assert.deepEqual(run(program,[1]), {status:'error',nodeId:id,code:'INVALID_ID',steps:[]});
  }
});

test('every example agrees across printer, expression parser, trace and rewind', () => {
  for (const example of library) {
    const { program, inputs, expected } = example;
    const trace = run(program, inputs);
    assert.equal(trace.status,'done');
    const code = print(program);
    const names = program.variables.map(v => v.name);
    for (const [i, statement] of program.body.entries()) {
      const state = frame(program,trace,i+1);
      assert.equal(state.activeId,statement.id);
      const range = code.ranges.get(statement.id)!;
      const line = code.text.slice(range.start,range.end);
      if (statement.kind === 'assign') {
        const expression = line.split(' ← ')[1].slice(0,-1);
        assert.deepEqual(parseExpression(expression,names),{ok:true,expression:statement.expression});
      }
      assert.deepEqual(state.output,statement.kind === 'write' ? [expected] : []);
      assert.deepEqual(frame(program,trace,i).memory,trace.steps[i].before);
    }
  }
});

test('trace and initial frame snapshots resist accidental mutation', () => {
  const result = run(double,[4]);
  assert(Object.isFrozen(result.steps));
  assert(Object.isFrozen(result.steps[0]));
  assert(Object.isFrozen(frame(double,result,0).memory));
  assert.equal(result.steps[1].after,result.steps[2].before);
  assert.equal(result.steps[2].after,result.steps[2].before);
});
