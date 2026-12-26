import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpression } from '../src/language/parse-expression.ts';
import { print } from '../src/language/print.ts';
import type { Expression } from '../src/core/model.ts';

const integer = (value: number): Expression => ({ kind: 'integer', value });
const name = (value: string): Expression => ({ kind: 'name', name: value });
const binary = (op: '+' | '-' | '*', left: Expression, right: Expression): Expression =>
  ({ kind: 'binary', op, left, right });
const parse = (text: string) => parseExpression(text, ['x', 'Y']);

test('precedence, left associativity, grouping and canonical names', () => {
  for (const [text, expression] of [
    ['x*2', binary('*', name('X'), integer(2))],
    ['2+3*4', binary('+', integer(2), binary('*', integer(3), integer(4)))],
    ['(2+3)*4', binary('*', binary('+', integer(2), integer(3)), integer(4))],
    ['9-4-1', binary('-', binary('-', integer(9), integer(4)), integer(1))],
  ] as const) assert.deepEqual(parse(text), { ok: true, expression });
});

test('diagnostics identify the offending source range', () => {
  for (const [text, code, start, end] of [
    ['', 'EXPECTED_VALUE', 0, 0],
    ['  ', 'EXPECTED_VALUE', 2, 2],
    ['(1+2', 'EXPECTED_CLOSE', 4, 4],
    ['1 + )', 'EXPECTED_VALUE', 4, 5],
    ['1 2', 'UNEXPECTED_TOKEN', 2, 3],
    ['1/2', 'UNEXPECTED_TOKEN', 1, 2],
    ['-X', 'EXPECTED_VALUE', 0, 1],
    ['foo', 'UNKNOWN_NAME', 0, 3],
    ['9007199254740992', 'INVALID_INTEGER', 0, 16],
  ] as const) assert.deepEqual(parse(text), { ok: false, code, start, end });
  assert.deepEqual(parse('9007199254740991'), { ok: true, expression: integer(Number.MAX_SAFE_INTEGER) });
});

test('length, parenthesis and tree limits have inclusive boundaries', () => {
  assert.equal(parse(' '.repeat(255) + '1').ok, true);
  assert.equal(parse(' '.repeat(256) + '1').ok, false);
  assert.equal(parse('('.repeat(32) + '1' + ')'.repeat(32)).ok, true);
  assert.equal(parse('('.repeat(33) + '1' + ')'.repeat(33)).ok, false);
  assert.equal(parse(Array(32).fill('1').join('+')).ok, true);
  const tooDeep = parse(Array(33).fill('1').join('+'));
  assert.equal(tooDeep.ok, false);
  if (!tooDeep.ok) assert.equal(tooDeep.code, 'LIMIT');
});

test('print and parse preserve grouping', () => {
  const expressions = [
    integer(-1),
    binary('-', name('X'), integer(-3)),
    binary('-', name('X'), binary('-', name('Y'), integer(1))),
    binary('*', binary('+', name('X'), integer(1)), integer(2)),
    binary('+', integer(1), binary('+', integer(2), integer(3))),
    binary('*', name('X'), binary('*', name('Y'), integer(3))),
  ];
  for (const expression of expressions) {
    const result = print({ name: 'Test', variables: [], body: [
      { id: 'a', kind: 'assign', target: 'X', expression },
    ] });
    const range = result.ranges.get('a')!;
    const printed = result.text.slice(range.start, range.end);
    assert.deepEqual(parse(printed.slice('X ← '.length, -1)), { ok: true, expression });
  }
});
