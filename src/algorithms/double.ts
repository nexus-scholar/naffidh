import type { Program } from '../core/model.ts';

export const double: Program = {
  name: 'Double',
  variables: [{ name: 'X', type: 'INTEGER' }, { name: 'Y', type: 'INTEGER' }],
  body: [
    { id: 'read-x', kind: 'read', target: 'X' },
    { id: 'double-x', kind: 'assign', target: 'Y', expression: {
      kind: 'binary', op: '*', left: { kind: 'name', name: 'X' }, right: { kind: 'integer', value: 2 },
    } },
    { id: 'write-y', kind: 'write', expression: { kind: 'name', name: 'Y' } },
  ],
};
