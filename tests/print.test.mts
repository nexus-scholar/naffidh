import test from 'node:test';
import assert from 'node:assert/strict';
import { double } from '../src/algorithms/double.ts';
import { print } from '../src/language/print.ts';
import type { Expression, Program } from '../src/core/model.ts';

test('prints the Double fixture with stable statement ranges', () => {
  const result = print(double);
  assert.equal(result.text, [
    'ALGORITHM Double',
    'VAR',
    '  X, Y: INTEGER;',
    'BEGIN',
    '  READ(X);',
    '  Y ← X * 2;',
    '  WRITE(Y);',
    'END',
  ].join('\n'));
  assert.equal(result.text.endsWith('\n'), false);
  assert.deepEqual([...result.ranges.keys()], ['read-x', 'double-x', 'write-y']);
  const spans = [...result.ranges.values()];
  assert.equal(new Set(spans.map(({ start, end }) => `${start}:${end}`)).size, spans.length);
  for (const [id, range] of result.ranges) {
    assert.equal(result.text.slice(range.start, range.end).endsWith(';'), true, id);
    assert.equal(result.text.slice(range.start, range.end).startsWith('  '), false, id);
  }
  assert.equal(result.text.slice(result.ranges.get('double-x')!.start, result.ranges.get('double-x')!.end), 'Y ← X * 2;');
});

const name = (value: string): Expression => ({ kind: 'name', name: value });
const integer = (value: number): Expression => ({ kind: 'integer', value });
test('a literal output needs no VAR header', () => {
  const { text, ranges } = print({ name: 'Zero', variables: [],
    body: [{ id: 'zero', kind: 'write', expression: integer(0) }] });
  assert.equal(text, 'ALGORITHM Zero\nBEGIN\n  WRITE(0);\nEND');
  const range = ranges.get('zero')!;
  assert.equal(text.slice(range.start, range.end), 'WRITE(0);');
});
const binary = (op: '+' | '-' | '*', left: Expression, right: Expression): Expression =>
  ({ kind: 'binary', op, left, right });

test('preserves lower-precedence and same-precedence right subtrees', () => {
  const program: Program = {
    name: 'Tree',
    variables: [{ name: 'X', type: 'INTEGER' }],
    body: [
      { id: 'subtract', kind: 'assign', target: 'X', expression: binary('-', name('X'), binary('-', name('Y'), integer(1))) },
      { id: 'multiply', kind: 'assign', target: 'X', expression: binary('*', binary('+', name('X'), integer(1)), integer(2)) },
    ],
  };
  const text = print(program).text;
  assert.ok(text.includes('X ← X - (Y - 1);'));
  assert.ok(text.includes('X ← (X + 1) * 2;'));
});

test('groups consecutive declarations by type only', () => {
  const program: Program = {
    name: 'Groups',
    variables: [
      { name: 'A', type: 'INTEGER' }, { name: 'B', type: 'INTEGER' },
      { name: 'C', type: 'INTEGER' },
    ],
    body: [],
  };
  assert.match(print(program).text, /A, B, C: INTEGER;/);
});
