import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile, createMachine, decode, encode, frame, parseSource, resolveFlow, run} from '../src/engine.ts';

test('standalone API: text and a reopened flowchart produce identical step histories', () => {
  const parsed = parseSource(`ALGORITHM Countdown
    VAR X: INTEGER;
    BEGIN
      READ(X);
      WHILE X > 0 DO
        WRITE(X);
        X := X - 1;
      ENDWHILE;
    END`);
  assert(parsed.ok);
  const original = compile(parsed.project);
  assert(original.ok);
  const saved = decode(encode(parsed.project));
  assert(saved);
  const reopened = compile(resolveFlow(saved));
  assert(reopened.ok);
  const machine = createMachine(reopened.program);
  assert.equal(machine.getState().status, 'waiting');
  machine.provideInput(3);
  const state = machine.runUntilPause();
  assert.equal(state.status, 'done');
  assert.deepEqual(state.steps, run(original.program, [3]).steps);
  assert.deepEqual(frame(reopened.program, state, state.steps.length).output, [3, 2, 1]);
  assert.deepEqual(frame(reopened.program, state, 3).output, [3]);
});
