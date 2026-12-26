import type { Memory, Program, Run, Value } from '../core/model.ts';

/** Project a completed prefix of the trace without inspecting future events. */
export function frame(program: Program, run: Pick<Run,'steps'>, k: number): {
  activeId: string | null;
  memory: Memory;
  visibleRows: number;
  output: readonly Value[];
} {
  if (!Number.isInteger(k)) throw new RangeError('Cursor must be an integer');
  const visibleRows = Math.min(run.steps.length, Math.max(0, k));
  const step = run.steps[visibleRows - 1];
  const memory: Memory = step ? step.after
    : Object.freeze(Object.fromEntries([
      ...(program.constants??[]).map(c=>[c.name.toUpperCase(),c.literal.value]),
      ...program.variables.map(variable => [variable.name.toUpperCase(), null])
    ]));
  const output: Value[] = [];
  for (let i = 0; i < visibleRows; i++) {
    const event = run.steps[i];
    if (event.output !== null) output.push(event.output);
  }
  return { activeId: step?.nodeId ?? null, memory, visibleRows, output };
}
