// Naffidh programs for the measurements, worked example and exit ticket.
(() => {
  'use strict';

  const variable = name => ({ kind: 'name', name });
  const integer = value => ({ kind: 'integer', value });
  const binary = (left, op, right) => ({ kind: 'binary', left, op, right });

  // Each example reads its inputs, stores a result, then displays one variable.
  function execute(name, inputs, result, expression, display = result) {
    const names = Object.keys(inputs);
    const type = ['Speed', 'Mean'].includes(name) ? 'REAL' : 'INTEGER';
    const program = {
      name,
      variables: [...names, result].map(name => ({ name, type })),
      body: [
        ...names.map(target => ({ id: `read-${target}`, kind: 'read', target })),
        { id: 'calculate', kind: 'assign', target: result, expression },
        { id: 'display', kind: 'write', expression: variable(display) }
      ]
    };
    const trace = FlowAlgo.run(program, Object.values(inputs));
    if (trace.status !== 'done') throw new Error(`${name}: ${trace.code}`);

    return Array.from({ length: trace.steps.length + 1 }, (_, index) => {
      const frame = FlowAlgo.frame(program, trace, index);
      const output = frame.output[0] ?? null;
      return { memory: frame.memory, output: output === null ? null : Number(output) };
    });
  }

  window.LessonRun = {
    mean(A, B) {
      const sum = binary(variable('A'), '+', variable('B'));
      return execute('Mean', { A, B }, 'C', binary(sum, '/', integer(2))).at(-1).output;
    },
    speed(D, T) {
      if (T <= 0) throw new RangeError('Elapsed time must be positive');
      return execute('Speed', { D, T }, 'V', binary(variable('D'), '/', variable('T')));
    },
    mass(M, tare = 40) {
      return execute('Mass', { M }, 'R', binary(variable('M'), '-', integer(tare))).at(-1);
    },
    double(X, faulty = false) {
      const expression = binary(variable('X'), '*', integer(2));
      return execute('Double', { X }, 'Y', expression, faulty ? 'X' : 'Y').at(-1);
    }
  };
})();
