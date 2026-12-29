// Only the teacher sees syntax for branching and repetition in this lesson.
window.PanelRun = (() => {
  const number = value => ({ kind: 'integer', value });
  const variable = { kind: 'name', name: 'N' };
  const operation = (op, value) => ({ kind: 'binary', op, left: variable, right: number(value) });

  function execute(body, inputs = []) {
    const program = { name: 'Test', variables: [{ name: 'N', type: 'REAL' }], body };
    const trace = FlowAlgo.run(program, inputs);
    if (trace.status !== 'done') throw new Error(trace.code);
    return trace.steps.map((_, i) => FlowAlgo.frame(program, trace, i + 1));
  }

  function decision(value, operator, limit) {
    const write = value => ({
      id: `write${value}`, kind: 'write', expression: number(value)
    });
    const states = execute([
      { id: 'read', kind: 'read', target: 'N' },
      { id: 'test', kind: 'if', condition: operation(operator, limit),
        thenBody: [write(1)], elseBody: [write(0)] }
    ], [value]);
    return Number(states.at(-1).output[0]) === 1;
  }

  function returningArrow() {
    const states = execute([
      { id: 'init', kind: 'assign', target: 'N', expression: number(2) },
      { id: 'check', kind: 'while', condition: operation('<', 6), body: [
        { id: 'display', kind: 'write', expression: variable },
        { id: 'increase', kind: 'assign', target: 'N', expression: operation('+', 2) }
      ] }
    ]);
    return states;
  }

  return { decision, returningArrow };
})();
