import test from 'node:test';
import assert from 'node:assert/strict';
import { library } from '../src/algorithms/library.ts';
import { run } from '../src/core/run.ts';
import { print } from '../src/language/print.ts';

test('the original example library has six geometry and six daily sequences', () => {
  assert.equal(library.length, 12);
  assert.equal(library.filter(item => item.category === 'geometry').length, 6);
  assert.equal(library.filter(item => item.category === 'daily').length, 6);
  assert.equal(new Set(library.map(item => item.id)).size, 12);
});

test('every sequence prints, executes, and matches its independent sample', () => {
  for (const item of library) {
    const output = run(item.program, item.inputs);
    assert.equal(output.status, 'done', item.id);
    assert.equal(output.steps.at(-1)?.output, item.expected, item.id);
    const source = print(item.program);
    assert.match(source.text, /Y ←/u, item.id);
    assert.match(source.text, /WRITE\(Y\);/u, item.id);
    assert.equal(source.ranges.size, item.program.body.length, item.id);
    assert.ok(item.inputs.every(value => Number.isSafeInteger(value) && value > 0), item.id);
    assert.equal(item.labels.length, item.inputs.length, item.id);
    const readNames = item.program.body.filter(s => s.kind === 'read').map(s => s.target);
    assert.deepEqual(readNames,item.program.variables.slice(0,item.inputs.length).map(v => v.name));
    if (item.partOfWhole) assert(item.inputs.length === 2 && item.inputs[1] <= item.inputs[0]);
  }
});
