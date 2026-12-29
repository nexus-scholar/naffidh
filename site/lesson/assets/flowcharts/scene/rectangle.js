// Both hypotheses run the same program except for the last output source.
window.runPanel = function runPanel(a, b, repeatArea, step = 6) {
  const name = name => ({ kind: 'name', name });
  const binary = (left, op, right) => ({ kind: 'binary', left, op, right });
  const sum = binary(name('A'), '+', name('B'));
  const program = {
    name: 'Panel',
    variables: ['A', 'B', 'S', 'P'].map(name => ({ name, type: 'REAL' })),
    body: [
      { id: 'a', kind: 'read', target: 'A' },
      { id: 'b', kind: 'read', target: 'B' },
      { id: 'area', kind: 'assign', target: 'S', expression: binary(name('A'), '*', name('B')) },
      { id: 'perimeter', kind: 'assign', target: 'P', expression: binary({ kind: 'integer', value: 2 }, '*', sum) },
      { id: 'first', kind: 'write', expression: name('S') },
      { id: 'second', kind: 'write', expression: name(repeatArea ? 'S' : 'P') }
    ]
  };
  const trace = FlowAlgo.run(program, [a, b]);
  if (trace.status !== 'done') throw new Error(trace.code);
  return FlowAlgo.frame(program, trace, step);
};
