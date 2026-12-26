import { test } from 'node:test';
import assert from 'node:assert/strict';
import { double } from '../src/algorithms/double.ts';
import { run } from '../src/core/run.ts';

test('Double: one event per operation; only WRITE emits', () => {
  const result = run(double, [4]);
  assert.equal(result.status, 'done');
  assert.deepEqual(result.steps.map(s => [s.nodeId, s.after, s.output]), [
    ['read-x', { X: 4, Y: null }, null],
    ['double-x', { X: 4, Y: 8 }, null],
    ['write-y', { X: 4, Y: 8 }, 8],
  ]);
  assert.deepEqual(result.steps[0].before, { X: null, Y: null });
  assert.deepEqual(result.steps[2].before, result.steps[2].after);
  assert.equal(run(double, [-3]).steps[2].output, -6);
  assert.equal(run(double, [0]).steps[2].output, 0);
  assert.deepEqual(run(double, [4]), result);
});

test('waiting and failed steps never commit', () => {
  assert.deepEqual(run(double, []), { status: 'waiting', steps: [], nodeId: 'read-x', code: 'INPUT_REQUIRED' });
  assert.equal(run(double, [1.5]).status, 'error');
  const overflow = run(double, [Number.MAX_SAFE_INTEGER]);
  assert.equal(overflow.status, 'error');
  assert.equal(overflow.steps.length, 1);
  assert.equal(overflow.nodeId, 'double-x');
  assert.deepEqual(run({ ...double, body: double.body.slice(1) }, []),
    { status: 'error', code: 'UNINITIALIZED', nodeId: 'double-x', steps: [] });
});

test('self assignment reads old value; references ignore case', () => {
  const result = run({ ...double, body: [double.body[0], {
    id: 'decrement', kind: 'assign', target: 'x', expression: {
      kind: 'binary', op: '-', left: { kind: 'name', name: 'x' }, right: { kind: 'integer', value: 1 },
    },
  }] }, [4]);
  assert.equal(result.steps[1].before.X, 4);
  assert.equal(result.steps[1].after.X, 3);
});

test('invalid identifiers, declarations, duplicate ids and execution cap', () => {
  for (const name of ['READ', 'x', '4X']) {
    assert.equal(run({ ...double, variables: [...double.variables, { name, type: 'INTEGER' }] }, [4]).status, 'error');
  }
  assert.equal(run({ ...double, variables: [] }, [4]).status, 'error');
  assert.equal(run({ ...double, body: [...double.body, double.body[0]] }, [4]).status, 'error');
  const body = Array.from({ length: 1001 }, (_, i) => ({ ...double.body[0], id: String(i) }));
  const result = run({ ...double, body }, Array(1001).fill(0));
  assert.equal(result.status, 'limited');
  assert.equal(result.steps.length, 1000);
});
