(function () {
  'use strict';

  const program = {
    name: 'Double',
    variables: ['X', 'Y'].map(name => ({ name, type: 'INTEGER' })),
    body: [
      { id: 'input', kind: 'read', target: 'X' },
      {
        id: 'double',
        kind: 'assign',
        target: 'Y',
        expression: {
          kind: 'binary',
          op: '*',
          left: { kind: 'name', name: 'X' },
          right: { kind: 'integer', value: 2 }
        }
      },
      { id: 'output', kind: 'write', expression: { kind: 'name', name: 'Y' } }
    ]
  };
  const programWithoutWrite = { ...program, body: program.body.slice(0, -1) };

  function run(selectedProgram, input) {
    const execution = FlowAlgo.run(selectedProgram, [input]);
    if (execution.status !== 'done') {
      throw new Error(`Doubling experiment failed: ${execution.code}`);
    }
    return execution;
  }

  function snapshot(selectedProgram, execution, phase) {
    const { memory, output } = FlowAlgo.frame(selectedProgram, execution, phase);
    return { phase, x: memory.X, y: memory.Y, display: output[0] ?? null };
  }

  window.DoubleExperiment = {
    trace(input) {
      const execution = run(program, input);
      return Array.from({ length: execution.steps.length + 1 }, (_, phase) =>
        snapshot(program, execution, phase)
      );
    },
    withoutWrite(input) {
      const execution = run(programWithoutWrite, input);
      return snapshot(programWithoutWrite, execution, execution.steps.length);
    }
  };
})();
