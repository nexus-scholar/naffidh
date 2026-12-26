import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, decode, encode, rename, type Project } from '../src/editors/workspace.ts';
import { run } from '../src/core/run.ts';

/** Two READs, assignments interleaved with two WRITEs, as in the Shop check. */
const shop: Project = {
  name: 'Shop',
  names: ['Q', 'P', 'TOTAL', 'CHANGE'],
  blocks: [
    { id: 'b1', kind: 'read', target: 'Q', expression: '' },
    { id: 'b2', kind: 'read', target: 'P', expression: '' },
    { id: 'b3', kind: 'assign', target: 'TOTAL', expression: 'Q * P' },
    { id: 'b4', kind: 'write', target: '', expression: 'TOTAL' },
    { id: 'b5', kind: 'assign', target: 'CHANGE', expression: '500 - TOTAL' },
    { id: 'b6', kind: 'write', target: '', expression: 'CHANGE' },
  ],
};

function outputs(project: Project, inputs: number[]): number[] | null {
  const compiled = compile(project);
  if (!compiled.ok) return null;
  const result = run(compiled.program, inputs);
  if (result.status !== 'done') return null;
  return result.steps.flatMap(step => {
    const value = step.output;
    if (value === null) return [];
    if (typeof value !== 'number') throw new Error(`Expected a numeric output, received ${String(value)}`);
    return [value];
  });
}

test('Shop: two READs, interleaved assignments and two WRITEs', () => {
  const compiled = compile(shop);
  assert.equal(compiled.ok, true);
  if (!compiled.ok) return;
  assert.equal(compiled.program.name, 'Shop');
  assert.deepEqual(compiled.program.variables.map(variable => variable.name), shop.names);
  assert.deepEqual(compiled.program.body.map(statement => statement.id),
    ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
  assert.deepEqual(compiled.program.body.map(statement => statement.kind),
    ['read', 'read', 'assign', 'write', 'assign', 'write']);
  for (const statement of compiled.program.body) {
    assert.equal(Object.hasOwn(statement, 'target'), statement.kind !== 'write', statement.id);
  }
  assert.deepEqual(outputs(shop, [3, 40]), [120, 380]);
  assert.deepEqual(outputs(shop, [5, 100]), [500, 0]);
});

test('Shop export reopens as the same project with the same output', () => {
  const parsed = JSON.parse(encode(shop)) as { format: string; version: number };
  assert.equal(parsed.format, 'flow-algo');
  assert.equal(parsed.version, 1);
  const reopened = decode(encode(shop));
  assert.ok(reopened);
  assert.deepEqual(reopened, shop);
  assert.deepEqual(outputs(reopened, [3, 40]), [120, 380]);
});

const draft: Project = {
  name: 'Draft',
  names: ['X', 'Y'],
  blocks: [
    { id: 'b1', kind: 'read', target: 'X', expression: '' },
    { id: 'b2', kind: 'assign', target: 'Y', expression: '' },
    { id: 'b3', kind: 'write', target: '', expression: 'Y' },
  ],
};

test('an empty expression draft saves and reopens but cannot compile', () => {
  const reopened = decode(encode(draft));
  assert.ok(reopened);
  assert.deepEqual(reopened, draft);
  assert.equal(reopened.blocks[1].expression, '');
  const compiled = compile(draft);
  assert.equal(compiled.ok, false);
  if (compiled.ok) return;
  assert.equal(compiled.index, 1);
  assert.equal(typeof compiled.message, 'string');
  assert.ok(compiled.message.length > 0);
});

test('an empty write expression blocks compilation at its own block', () => {
  const unfinished: Project = {
    ...draft,
    blocks: [
      draft.blocks[0],
      { id: 'b2', kind: 'assign', target: 'Y', expression: 'X' },
      { id: 'b3', kind: 'write', target: '', expression: '' },
    ],
  };
  const compiled = compile(unfinished);
  assert.equal(compiled.ok, false);
  if (compiled.ok) return;
  assert.equal(compiled.index, 2);
});

test('malformed imports are rejected', () => {
  const raw = (project: unknown, format = 'flow-algo', version = 1): string =>
    JSON.stringify({ format, version, project });
  const valid = {
    name: 'Shop',
    names: ['Q', 'P'],
    blocks: [
      { id: 'b1', kind: 'read', target: 'Q', expression: '' },
      { id: 'b2', kind: 'write', target: '', expression: 'Q' },
    ],
  };
  assert.deepEqual(decode(raw(valid)), { name: 'Shop', names: ['Q', 'P'], blocks: valid.blocks });

  const cases: [string, string][] = [
    ['not JSON', 'not json'],
    ['null payload', 'null'],
    ['wrong format', raw(valid, 'flow-algo-draft')],
    ['wrong version', raw(valid, 'flow-algo', 2)],
    ['missing project', JSON.stringify({ format: 'flow-algo', version: 1 })],
    ['invalid project name', raw({ ...valid, name: '4X' })],
    ['reserved project name', raw({ ...valid, name: 'READ' })],
    ['duplicate names', raw({ ...valid, names: ['Q', 'q'] })],
    ['reserved name', raw({ ...valid, names: ['READ'] })],
    ['names not an array', raw({ ...valid, names: 'Q' })],
    ['too many names', raw({ ...valid, names: Array.from({ length: 65 }, (_, index) => `N${index}`) })],
    ['blocks not an array', raw({ ...valid, blocks: 'b1' })],
    ['too many blocks', raw({ ...valid, blocks: Array.from({ length: 257 }, (_, index) =>
      ({ id: `b${index + 1}`, kind: 'read', target: 'Q', expression: '' })) })],
    ['source-style id', raw({ ...valid, blocks: [{ id: 'read-q', kind: 'read', target: 'Q', expression: '' }] })],
    ['duplicate block id', raw({ ...valid, blocks: [
      { id: 'b1', kind: 'read', target: 'Q', expression: '' },
      { id: 'b1', kind: 'write', target: '', expression: 'Q' },
    ] })],
    ['unknown kind', raw({ ...valid, blocks: [{ id: 'b1', kind: 'jump', target: 'Q', expression: '' }] })],
    ['read with expression', raw({ ...valid, blocks: [{ id: 'b1', kind: 'read', target: 'Q', expression: 'Q' }] })],
    ['write with target', raw({ ...valid, blocks: [{ id: 'b1', kind: 'write', target: 'Q', expression: 'Q' }] })],
    ['assign to undeclared name', raw({ ...valid, blocks: [{ id: 'b1', kind: 'assign', target: 'Z', expression: '1' }] })],
    ['missing expression', raw({ ...valid, blocks: [{ id: 'b1', kind: 'read', target: 'Q' }] })],
    ['missing write target', raw({ ...valid, blocks: [{ id: 'b1', kind: 'write', expression: 'Q' }] })],
    ['control character', raw({ ...valid, blocks: [{ id: 'b1', kind: 'assign', target: 'Q',
      expression: `Q${String.fromCharCode(0)}` }] })],
    ['bidirectional override', raw({ ...valid, blocks: [{ id: 'b1', kind: 'assign', target: 'Q',
      expression: `${String.fromCharCode(0x202e)}Q` }] })],
    ['overlong expression', raw({ ...valid, blocks: [{ id: 'b1', kind: 'assign', target: 'Q', expression: 'Q'.repeat(257) }] })],
    ['oversized payload', 'x'.repeat(500001)],
  ];
  for (const [label, payload] of cases) assert.equal(decode(payload), null, label);
});

test('rename replaces whole identifiers and keeps similar names', () => {
  const project: Project = {
    name: 'Shop',
    names: ['TOTAL', 'TOT'],
    blocks: [
      { id: 'b1', kind: 'read', target: 'TOTAL', expression: '' },
      { id: 'b2', kind: 'assign', target: 'TOT', expression: 'TOTAL + TOT' },
      { id: 'b3', kind: 'write', target: '', expression: 'TOT * 2' },
    ],
  };
  const snapshot = JSON.stringify(project);

  const renamed = rename(project, 'tot', 'SUM');
  assert.ok(renamed);
  assert.deepEqual(renamed.names, ['TOTAL', 'SUM']);
  assert.equal(renamed.blocks[0].target, 'TOTAL');
  assert.equal(renamed.blocks[1].target, 'SUM');
  assert.equal(renamed.blocks[1].expression, 'TOTAL + SUM');
  assert.equal(renamed.blocks[2].expression, 'SUM * 2');
  assert.equal(compile(renamed).ok, true);

  const wider = rename(project, 'TOTAL', 'AMOUNT');
  assert.ok(wider);
  assert.deepEqual(wider.names, ['AMOUNT', 'TOT']);
  assert.equal(wider.blocks[1].expression, 'AMOUNT + TOT');
  assert.equal(wider.blocks[2].expression, 'TOT * 2');

  assert.equal(JSON.stringify(project), snapshot, 'rename stays pure');
  assert.equal(rename(project, 'MISSING', 'SUM'), null);
  assert.equal(rename(project, 'TOTAL', 'tot'), null);
  assert.equal(rename(project, 'TOTAL', 'READ'), null);
  assert.equal(rename(project, 'TOTAL', '4T'), null);
});

test('duplicate and reserved names stop compilation and import', () => {
  const base: Project = {
    name: 'Draft',
    names: ['X'],
    blocks: [{ id: 'b1', kind: 'read', target: 'X', expression: '' }],
  };
  const duplicates: Project = { ...base, names: ['X', 'x'] };
  const reserved: Project = { ...base, names: ['READ'] };
  const reservedTitle: Project = { ...base, name: 'ALGORITHM' };
  for (const project of [duplicates, reserved, reservedTitle]) {
    const compiled = compile(project);
    assert.equal(compiled.ok, false);
    if (compiled.ok) continue;
    assert.equal(compiled.index, -1);
    assert.ok(compiled.message.length > 0);
    assert.equal(decode(encode(project)), null);
  }
  const undeclared: Project = { ...base, blocks: [{ id: 'b1', kind: 'assign', target: 'Y', expression: '1' }] };
  const compiled = compile(undeclared);
  assert.equal(compiled.ok, false);
  if (!compiled.ok) assert.equal(compiled.index, 0);
});
