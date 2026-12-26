import { test } from 'node:test';
import assert from 'node:assert/strict';
import { double } from '../src/algorithms/double.ts';
import { run } from '../src/core/run.ts';
import { frame } from '../src/playback/frame.ts';

test('seeking projects only committed steps and is repeatable', () => {
  const result = run(double, [4]);
  assert.deepEqual(frame(double, result, 0), {
    activeId: null, memory: { X: null, Y: null }, visibleRows: 0, output: [],
  });
  const end = { activeId: 'write-y', memory: { X: 4, Y: 8 }, visibleRows: 3, output: [8] };
  assert.deepEqual(frame(double, result, 3), end);
  assert.deepEqual(frame(double, result, 1), {
    activeId: 'read-x', memory: { X: 4, Y: null }, visibleRows: 1, output: [],
  });
  assert.deepEqual(frame(double, result, 3), end);
  assert.deepEqual(frame(double, result, -2), frame(double, result, 0));
  assert.deepEqual(frame(double, result, 99), end);
  for (const k of [0.5, NaN, Infinity, -Infinity]) assert.throws(() => frame(double, result, k));
});

test('waiting and failed traces expose only completed events', () => {
  const waiting = run(double, []);
  assert.deepEqual(frame(double, waiting, 3), {
    activeId: null, memory: { X: null, Y: null }, visibleRows: 0, output: [],
  });
  const failed = run(double, [Number.MAX_SAFE_INTEGER]);
  assert.deepEqual(frame(double, failed, 3), {
    activeId: 'read-x', memory: { X: Number.MAX_SAFE_INTEGER, Y: null }, visibleRows: 1, output: [],
  });
});

test('unset declarations use uppercase keys and zero is emitted', () => {
  const program = { ...double, variables: [{ name: 'x', type: 'INTEGER' as const }, { name: 'y', type: 'INTEGER' as const }] };
  const result = run(program, [0]);
  assert.deepEqual(frame(program, result, 0).memory, { X: null, Y: null });
  assert.deepEqual(frame(program, result, 3).output, [0]);
  assert.deepEqual(frame(program, run(program, [-3]), 0).memory, { X: null, Y: null });
});
